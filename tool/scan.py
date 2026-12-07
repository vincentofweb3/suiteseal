from __future__ import annotations

import argparse
import hashlib
import queue
import json
import re
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

import suiteseal
from suiteseal import Network, QueryError, TestRun, ToolError

SCAN_FORMAT = "suiteseal-scan/1"
RESULTS = ("pass", "fail", "no_tests", "error", "timeout")
STABLE_RESULTS = frozenset({"pass", "fail", "no_tests"})
DEFAULT_PREFIXES = ("gno.land/p/", "gno.land/r/")
DEFAULT_TIMEOUT_SECONDS = 180
DEFAULT_BUDGET_SECONDS = 100 * 60
DETAIL_LIMIT = 600
DETAIL_LINES = 14
FAILED_NAMES_LIMIT = 20
HISTORY_LIMIT = 180
PATHS_QUERY = "vm/qpaths?limit=10000"
ANSI_PATTERN = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")
SHARD_PATTERN = re.compile(r"^(\d+)/(\d+)$")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def list_paths(remote: str, prefix: str) -> list[str]:
    raw = suiteseal.abci_query(remote, PATHS_QUERY, prefix)
    paths = {line.strip() for line in raw.splitlines() if line.strip()}
    return sorted(path for path in paths if suiteseal.is_pkgpath(path) and path.startswith(prefix))


def shard_of(pkgpath: str, count: int) -> int:
    return int.from_bytes(hashlib.sha256(pkgpath.encode("utf-8")).digest()[:8], "big") % count


def parse_shard(text: str) -> tuple[int, int]:
    match = SHARD_PATTERN.match(text.strip())
    if not match:
        raise ToolError(f"--shard must look like 0/8, got {text!r}")
    index, count = int(match.group(1)), int(match.group(2))
    if count < 1 or index >= count:
        raise ToolError(f"--shard {text}: the index must be below the count")
    return index, count


def classify(run: TestRun) -> str:
    if run.stage == "timeout":
        return "timeout"
    if run.stage == "dependencies":
        return "error"
    if run.green:
        return "pass"
    if run.exit_code == 0 and not run.failed:
        return "no_tests"
    return "fail"


def clean_detail(output: str, scratch: str = "") -> str:
    text = ANSI_PATTERN.sub("", output)
    if scratch:
        text = text.replace(scratch + "/", "").replace(scratch, ".")
    home = str(Path.home())
    if home and home != "/":
        text = text.replace(home, "~")
    lines = [line.rstrip() for line in text.splitlines() if line.strip() and not line.startswith("--- GAS")]
    tail = "\n".join(lines[-DETAIL_LINES:])
    return tail[-DETAIL_LIMIT:]


def scan_package(network: Network, pkgpath: str, gno: str, timeout: float, gnohome: Path | None = None) -> dict[str, Any]:
    started = time.monotonic()
    entry: dict[str, Any] = {"pkg_path": pkgpath, "scanned_at": now_iso()}
    try:
        files = suiteseal.fetch_package(network.remote, pkgpath)
    except QueryError as error:
        entry.update(result="error", stage="fetch", seconds=round(time.monotonic() - started, 1), detail=clean_detail(str(error)))
        return entry
    tests = [name for name in files if suiteseal.is_test_file(name)]
    entry.update(
        source_hash=suiteseal.source_hash(files),
        files=len(files),
        test_files=len(tests),
        bytes=sum(len(body) for body in files.values()),
    )
    if not tests:
        entry.update(result="no_tests", passed=0, seconds=round(time.monotonic() - started, 1))
        return entry
    with tempfile.TemporaryDirectory(prefix="suiteseal-scan-") as scratch:
        suiteseal.write_package(files, Path(scratch))
        run = suiteseal.run_gno_tests(Path(scratch), gno, network, pkgpath, timeout=timeout, gnohome=gnohome)
        result = classify(run)
        entry.update(result=result, passed=len(run.passed), seconds=round(time.monotonic() - started, 1), stage=run.stage)
        if run.failed:
            entry["failed"] = run.failed[:FAILED_NAMES_LIMIT]
        if result != "pass":
            entry["detail"] = clean_detail(run.output, scratch)
    return entry


def load_json(path: str | None) -> dict[str, Any] | None:
    if not path:
        return None
    target = Path(path)
    if not target.is_file() or target.stat().st_size == 0:
        return None
    try:
        document = json.loads(target.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise ToolError(f"{path} is not valid JSON: {error}") from error
    if not isinstance(document, dict) or document.get("format") != SCAN_FORMAT:
        return None
    return document


def previous_index(previous: dict[str, Any] | None, chain_id: str, toolchain: str) -> dict[str, dict[str, Any]]:
    if not previous or previous.get("chain_id") != chain_id or previous.get("toolchain") != toolchain:
        return {}
    return {entry["pkg_path"]: entry for entry in previous.get("packages", []) if isinstance(entry, dict) and "pkg_path" in entry}


def progress_line(position: int, total: int, entry: dict[str, Any], reused: bool) -> str:
    result = entry.get("result", "?")
    extra = f"{entry.get('passed', 0)} passed" if result in {"pass", "fail"} else entry.get("stage", "")
    origin = "reused" if reused else f"{entry.get('seconds', 0)}s"
    return f"[{position}/{total}] {result:<8} {entry['pkg_path']}  {extra}  {origin}"


def command_run(args: argparse.Namespace) -> int:
    network = Network(args.remote or suiteseal.default_remote(), args.chain_id or suiteseal.default_chain_id(), "")
    gno = suiteseal.find_gno(args.gno)
    toolchain = suiteseal.toolchain_label(gno)
    index, count = parse_shard(args.shard)
    prefixes = tuple(args.prefix or DEFAULT_PREFIXES)
    if args.only:
        listed = sorted({path for path in args.only if suiteseal.is_pkgpath(path)})
    else:
        listed = sorted({path for prefix in prefixes for path in list_paths(network.remote, prefix)})
    mine = [path for path in listed if shard_of(path, count) == index]
    if args.limit:
        mine = mine[: args.limit]
    known = {} if args.full else previous_index(load_json(args.previous), network.chain_id, toolchain)

    started_at = now_iso()
    started = time.monotonic()
    entries: list[dict[str, Any]] = []
    unfinished: list[str] = []
    reused_count = 0
    pending: list[tuple[int, str]] = []
    for position, pkgpath in enumerate(mine, start=1):
        previous = known.get(pkgpath)
        if previous and previous.get("result") in STABLE_RESULTS:
            entries.append(previous)
            reused_count += 1
            if args.progress:
                print(progress_line(position, len(mine), previous, True), file=sys.stderr, flush=True)
        else:
            pending.append((position, pkgpath))

    homes: queue.Queue[Path] = queue.Queue()
    for worker in range(max(1, args.jobs)):
        home = suiteseal.cache_home() / f"worker-{worker}"
        home.mkdir(parents=True, exist_ok=True)
        homes.put(home)

    def work(position: int, pkgpath: str) -> dict[str, Any] | None:
        if time.monotonic() - started > args.budget:
            unfinished.append(pkgpath)
            return None
        home = homes.get()
        try:
            entry = scan_package(network, pkgpath, gno, args.timeout, home)
        finally:
            homes.put(home)
        if args.progress:
            print(progress_line(position, len(mine), entry, False), file=sys.stderr, flush=True)
        return entry

    with ThreadPoolExecutor(max_workers=max(1, args.jobs)) as pool:
        for entry in pool.map(lambda item: work(*item), pending):
            if entry is not None:
                entries.append(entry)
    entries.sort(key=lambda entry: entry["pkg_path"])
    unfinished.sort()

    document = {
        "format": SCAN_FORMAT,
        "kind": "shard",
        "shard": f"{index}/{count}",
        "chain_id": network.chain_id,
        "remote": network.remote,
        "toolchain": toolchain,
        "prefixes": [] if args.only else list(prefixes),
        "started_at": started_at,
        "finished_at": now_iso(),
        "listed": len(mine),
        "reused": reused_count,
        "unfinished": unfinished,
        "packages": entries,
    }
    Path(args.out).write_text(json.dumps(document, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    counts = summarize(entries)
    print(
        f"shard {index}/{count}: {len(mine)} packages, {reused_count} reused, {len(unfinished)} unfinished · "
        + " · ".join(f"{name} {counts[name]}" for name in RESULTS),
        file=sys.stderr,
    )
    return 0


def summarize(entries: list[dict[str, Any]]) -> dict[str, int]:
    counts = {name: 0 for name in RESULTS}
    for entry in entries:
        result = entry.get("result")
        if result in counts:
            counts[result] += 1
    counts["total"] = len(entries)
    counts["tests_passed"] = sum(int(entry.get("passed", 0) or 0) for entry in entries)
    return counts


def merge_documents(shards: list[dict[str, Any]], previous: dict[str, Any] | None) -> dict[str, Any]:
    if not shards:
        raise ToolError("no shard documents to merge")
    chain_ids = {shard["chain_id"] for shard in shards}
    toolchains = {shard["toolchain"] for shard in shards}
    if len(chain_ids) != 1 or len(toolchains) != 1:
        raise ToolError(f"shards disagree: chain ids {sorted(chain_ids)}, toolchains {sorted(toolchains)}")
    chain_id = chain_ids.pop()
    toolchain = toolchains.pop()
    prefixes = sorted({prefix for shard in shards for prefix in shard.get("prefixes", [])})
    carried = previous_index(previous, chain_id, toolchain)
    counts = {parse_shard(shard["shard"])[1] for shard in shards}
    if len(counts) != 1:
        raise ToolError(f"shards come from different splits: {sorted(counts)}")
    count = counts.pop()
    present = {parse_shard(shard["shard"])[0] for shard in shards}

    merged: dict[str, dict[str, Any]] = {}
    for path, entry in carried.items():
        scanned = any(path.startswith(prefix) for prefix in prefixes) and shard_of(path, count) in present
        if not scanned:
            merged[path] = entry
    for shard in shards:
        for path in shard.get("unfinished", []):
            if path in carried:
                merged[path] = carried[path]
        for entry in shard.get("packages", []):
            merged[entry["pkg_path"]] = entry

    packages = [merged[path] for path in sorted(merged)]
    pending = sum(1 for shard in shards for path in shard.get("unfinished", []) if path not in merged)
    summary = summarize(packages)
    summary["pending"] = pending
    return {
        "format": SCAN_FORMAT,
        "kind": "scan",
        "chain_id": chain_id,
        "remote": shards[0]["remote"],
        "toolchain": toolchain,
        "prefixes": prefixes or (previous or {}).get("prefixes", []),
        "started_at": min(shard["started_at"] for shard in shards),
        "finished_at": max(shard["finished_at"] for shard in shards),
        "shards": len(shards),
        "summary": summary,
        "packages": packages,
    }


def append_history(history: list[dict[str, Any]], document: dict[str, Any]) -> list[dict[str, Any]]:
    record = {
        "finished_at": document["finished_at"],
        "chain_id": document["chain_id"],
        "toolchain": document["toolchain"],
        "summary": document["summary"],
    }
    return (history + [record])[-HISTORY_LIMIT:]


def command_merge(args: argparse.Namespace) -> int:
    shards = []
    for path in args.shards:
        document = load_json(path)
        if document is None or document.get("kind") != "shard":
            raise ToolError(f"{path} is not a SuiteSeal scan shard")
        shards.append(document)
    merged = merge_documents(shards, load_json(args.previous))
    Path(args.out).write_text(json.dumps(merged, separators=(",", ":"), sort_keys=True) + "\n", encoding="utf-8")
    if args.history_out:
        history: list[dict[str, Any]] = []
        if args.history and Path(args.history).is_file() and Path(args.history).stat().st_size:
            loaded = json.loads(Path(args.history).read_text(encoding="utf-8"))
            if isinstance(loaded, list):
                history = loaded
        Path(args.history_out).write_text(json.dumps(append_history(history, merged), separators=(",", ":")) + "\n", encoding="utf-8")
    summary = merged["summary"]
    print(
        f"merged {merged['shards']} shards: {summary['total']} packages · "
        + " · ".join(f"{name} {summary[name]}" for name in RESULTS)
        + f" · pending {summary['pending']} · {summary['tests_passed']} tests passed"
    )
    return 0


def command_list(args: argparse.Namespace) -> int:
    remote = args.remote or suiteseal.default_remote()
    for prefix in args.prefix or DEFAULT_PREFIXES:
        paths = list_paths(remote, prefix)
        if args.count:
            print(f"{prefix} {len(paths)}")
        else:
            print("\n".join(paths))
    return 0


def selftest_checks() -> list[str]:
    failures: list[str] = []

    def expect(condition: bool, message: str) -> None:
        if not condition:
            failures.append(message)

    shards = [shard_of(f"gno.land/p/demo/pkg{number}", 8) for number in range(400)]
    expect(all(0 <= value < 8 for value in shards), "shard index out of range")
    expect(len(set(shards)) == 8, "sharding does not use every shard")
    expect(shard_of("gno.land/p/nt/avl/v0", 8) == shard_of("gno.land/p/nt/avl/v0", 8), "sharding is not stable")
    expect(parse_shard("3/8") == (3, 8), "parse_shard 3/8")
    for bad in ("8/8", "x/2", "1/0"):
        try:
            parse_shard(bad)
            failures.append(f"parse_shard accepted {bad}")
        except ToolError:
            pass

    expect(classify(TestRun(passed=["TestA"])) == "pass", "classify pass")
    expect(classify(TestRun(passed=["TestA"], failed=["TestB"], exit_code=1)) == "fail", "classify fail")
    expect(classify(TestRun(exit_code=1, output="build error")) == "fail", "classify build failure")
    expect(classify(TestRun(exit_code=0)) == "no_tests", "classify empty run")
    expect(classify(TestRun(exit_code=124, stage="timeout")) == "timeout", "classify timeout")
    expect(classify(TestRun(exit_code=1, stage="dependencies")) == "error", "classify dependency error")

    detail = clean_detail("\x1b[31m--- FAIL: TestX\x1b[0m\n--- GAS: 12\n/tmp/scan-1/x_test.gno:3: boom\n", "/tmp/scan-1")
    expect("\x1b" not in detail and "--- GAS" not in detail and "/tmp/scan-1" not in detail, f"clean_detail: {detail!r}")
    expect(len(clean_detail("x" * 5000)) <= DETAIL_LIMIT, "clean_detail limit")

    def shard(index: str, entries: list[dict[str, Any]], unfinished: list[str] | None = None) -> dict[str, Any]:
        return {
            "format": SCAN_FORMAT, "kind": "shard", "shard": index, "chain_id": "onyx-1", "remote": "r",
            "toolchain": "gno v1.8.0", "prefixes": ["gno.land/p/"], "started_at": "2026-12-07T00:00:00+00:00",
            "finished_at": "2026-12-07T01:00:00+00:00", "listed": len(entries), "reused": 0,
            "unfinished": unfinished or [], "packages": entries,
        }

    previous = {
        "format": SCAN_FORMAT, "kind": "scan", "chain_id": "onyx-1", "toolchain": "gno v1.8.0",
        "packages": [
            {"pkg_path": "gno.land/p/a/x", "result": "pass", "passed": 3},
            {"pkg_path": "gno.land/p/a/gone", "result": "pass", "passed": 1},
            {"pkg_path": "gno.land/p/a/slow", "result": "pass", "passed": 2},
            {"pkg_path": "gno.land/r/a/realm", "result": "fail", "passed": 0},
        ],
    }
    merged = merge_documents(
        [
            shard("0/2", [{"pkg_path": "gno.land/p/a/x", "result": "pass", "passed": 3}], ["gno.land/p/a/slow", "gno.land/p/a/new"]),
            shard("1/2", [{"pkg_path": "gno.land/p/b/y", "result": "fail", "passed": 1, "failed": ["TestY"]}]),
        ],
        previous,
    )
    paths = [entry["pkg_path"] for entry in merged["packages"]]
    expect(paths == ["gno.land/p/a/slow", "gno.land/p/a/x", "gno.land/p/b/y", "gno.land/r/a/realm"], f"merge paths: {paths}")
    lost = shard_of("gno.land/p/a/gone", 2)
    partial = merge_documents([shard(f"{1 - lost}/2", [])], previous)
    kept = [entry["pkg_path"] for entry in partial["packages"]]
    expect("gno.land/p/a/gone" in kept, f"a missing shard must carry its packages forward: {kept}")
    expect(merged["summary"]["pending"] == 1, f"merge pending: {merged['summary']}")
    expect(merged["summary"]["pass"] == 2 and merged["summary"]["fail"] == 2, f"merge summary: {merged['summary']}")
    expect(merged["summary"]["tests_passed"] == 6, f"merge tests passed: {merged['summary']}")
    try:
        merge_documents([shard("0/2", []), {**shard("1/2", []), "toolchain": "gno v9"}], None)
        failures.append("merge accepted shards from two toolchains")
    except ToolError:
        pass
    history = append_history([{"finished_at": str(number)} for number in range(HISTORY_LIMIT)], merged)
    expect(len(history) == HISTORY_LIMIT and history[-1]["finished_at"] == merged["finished_at"], "history trimming")
    return failures


def command_selftest(_args: argparse.Namespace) -> int:
    failures = selftest_checks()
    for failure in failures:
        print(f"FAIL {failure}")
    print("scan selftest: PASS" if not failures else f"scan selftest: FAIL ({len(failures)})")
    return 0 if not failures else 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="scan", description="Re-run the tests of every package on a Gno.land network.")
    commands = parser.add_subparsers(dest="command", required=True)

    run = commands.add_parser("run", help="scan one shard of the packages under the given prefixes")
    run.add_argument("--prefix", action="append", help="path prefix to list (repeatable; default gno.land/p/ and gno.land/r/)")
    run.add_argument("--only", action="append", help="scan exactly this package path (repeatable)")
    run.add_argument("--shard", default="0/1", help="this runner's share, as index/count (default 0/1)")
    run.add_argument("--limit", type=int, default=0, help="stop after this many packages in the shard")
    run.add_argument("--timeout", type=float, default=DEFAULT_TIMEOUT_SECONDS, help="seconds per package")
    run.add_argument("--budget", type=float, default=DEFAULT_BUDGET_SECONDS, help="seconds before the shard stops starting packages")
    run.add_argument("--previous", help="an earlier merged scan; its stable results are reused")
    run.add_argument("--full", action="store_true", help="ignore --previous and re-run everything")
    run.add_argument("--jobs", type=int, default=1, help="packages tested in parallel, each with its own gno cache")
    run.add_argument("--gno", help="path to the gno binary")
    run.add_argument("--remote")
    run.add_argument("--chain-id")
    run.add_argument("--progress", action="store_true", help="print one line per package to stderr")
    run.add_argument("--out", required=True)
    run.set_defaults(handler=command_run)

    merge = commands.add_parser("merge", help="merge shard results into one scan document")
    merge.add_argument("shards", nargs="+")
    merge.add_argument("--previous", help="the earlier merged scan, to carry results forward")
    merge.add_argument("--history", help="the earlier history file")
    merge.add_argument("--history-out", help="write the history with this scan appended")
    merge.add_argument("--out", required=True)
    merge.set_defaults(handler=command_merge)

    listing = commands.add_parser("list", help="list the package paths under the given prefixes")
    listing.add_argument("--prefix", action="append")
    listing.add_argument("--count", action="store_true")
    listing.add_argument("--remote")
    listing.set_defaults(handler=command_list)

    selftest = commands.add_parser("selftest", help="run offline self checks")
    selftest.set_defaults(handler=command_selftest)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.handler(args)
    except (ToolError, QueryError) as error:
        print(f"scan: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())

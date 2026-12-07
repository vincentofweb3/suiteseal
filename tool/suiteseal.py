from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SOURCE_FORMAT = "suiteseal-src/1"
DEFAULT_REMOTE = "https://rpc.onyx.testnets.gno.land:443"
DEFAULT_CHAIN_ID = "onyx-1"
FALLBACK_REGISTRY = "gno.land/r/nym-suiteseal001/suiteseal/v0"
PROJECT_ROOT = Path(__file__).resolve().parent.parent
GNOMOD_PATH = PROJECT_ROOT / "realm" / "gnomod.toml"
LOCAL_GNO = PROJECT_ROOT / "tools" / "bin" / "gno"
LOCAL_GNOROOT = PROJECT_ROOT / "tools" / "gnoroot"
RULE_WIDTH = 76
QUERY_TIMEOUT_SECONDS = 30
TEST_TIMEOUT_SECONDS = 1800
DEFAULT_GAS_WANTED = "100000000"
DEFAULT_GAS_FEE = "100000ugnot"
PKGPATH_PATTERN = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)+/[pr](/[a-z0-9_-]+)+$")
HASH_PATTERN = re.compile(r"^[0-9a-f]{64}$")
TEST_LINE_PATTERN = re.compile(r"^--- (PASS|FAIL): (\S+)")
STATUS_LABELS = {
    "confirmed": "✅ confirmed",
    "sealed": "🔏 sealed",
    "disputed": "⚠️  disputed",
    "withdrawn": "↩️  withdrawn",
    "unsealed": "⬜ unsealed",
}


class QueryError(Exception):
    pass


class ToolError(Exception):
    pass


@dataclass(frozen=True)
class Style:
    enabled: bool

    def wrap(self, text: str, code: str) -> str:
        return f"\033[{code}m{text}\033[0m" if self.enabled else text

    def bold(self, text: str) -> str:
        return self.wrap(text, "1")

    def dim(self, text: str) -> str:
        return self.wrap(text, "2")

    def good(self, text: str) -> str:
        return self.wrap(text, "1;32")

    def bad(self, text: str) -> str:
        return self.wrap(text, "1;31")

    def warn(self, text: str) -> str:
        return self.wrap(text, "1;33")

    def accent(self, text: str) -> str:
        return self.wrap(text, "36")


@dataclass(frozen=True)
class Network:
    remote: str
    chain_id: str
    registry: str

    @property
    def web_base(self) -> str | None:
        return web_base_for(self.remote)


@dataclass
class TestRun:
    passed: list[str] = field(default_factory=list)
    failed: list[str] = field(default_factory=list)
    exit_code: int = 0
    seconds: float = 0.0
    output: str = ""
    stage: str = "test"

    @property
    def green(self) -> bool:
        return self.exit_code == 0 and not self.failed and len(self.passed) > 0


@dataclass(frozen=True)
class Action:
    kind: str
    seal_id: int | None
    reason: str
    function: str = ""
    arguments: tuple[tuple[str, str], ...] = ()


def plain_style() -> Style:
    return Style(enabled=False)


def terminal_style() -> Style:
    wants_colour = sys.stdout.isatty() or bool(os.environ.get("FORCE_COLOR"))
    return Style(enabled=wants_colour and "NO_COLOR" not in os.environ)


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def source_listing(files: dict[str, bytes]) -> str:
    return "".join(f"{sha256_hex(files[name])}  {name}\n" for name in sorted(files))


def source_hash(files: dict[str, bytes]) -> str:
    return sha256_hex(source_listing(files).encode("utf-8"))


def is_test_file(name: str) -> bool:
    return name.endswith("_test.gno") or name.endswith("_filetest.gno")


def is_pkgpath(value: str) -> bool:
    return len(value) <= 200 and bool(PKGPATH_PATTERN.match(value))


def read_module(gnomod: Path) -> str | None:
    if not gnomod.is_file():
        return None
    match = re.search(r'^module\s*=\s*"([^"]+)"', gnomod.read_text(encoding="utf-8"), re.MULTILINE)
    return match.group(1) if match else None


def default_registry() -> str:
    from_environment = os.environ.get("SUITESEAL_REALM", "").strip() or os.environ.get("GNO_PKGPATH", "").strip()
    return from_environment or read_module(GNOMOD_PATH) or FALLBACK_REGISTRY


def default_remote() -> str:
    return os.environ.get("GNO_REMOTE", "").strip() or DEFAULT_REMOTE


def default_chain_id() -> str:
    return os.environ.get("GNO_CHAIN_ID", "").strip() or DEFAULT_CHAIN_ID


def web_base_for(remote: str) -> str | None:
    host = urllib.parse.urlparse(remote).hostname or ""
    if not host.startswith("rpc."):
        return None
    return f"https://{host[len('rpc.'):]}"


def web_path(pkgpath: str) -> str:
    slash = pkgpath.find("/")
    return pkgpath[slash:] if slash >= 0 else "/" + pkgpath


def web_link(network: Network, pkgpath: str, argument: str = "") -> str | None:
    base = network.web_base
    if base is None:
        return None
    link = base + web_path(pkgpath)
    return f"{link}:{argument}" if argument else link


def tx_link(network: Network, function: str, arguments: tuple[tuple[str, str], ...]) -> str | None:
    base = network.web_base
    if base is None:
        return None
    query = "".join(f"&{name}={urllib.parse.quote(value, safe='')}" for name, value in arguments)
    return f"{base}{web_path(network.registry)}$help&func={function}{query}"


def gnokey_command(network: Network, function: str, arguments: tuple[tuple[str, str], ...]) -> str:
    gas_wanted = os.environ.get("SUITESEAL_GAS_WANTED", "").strip() or DEFAULT_GAS_WANTED
    gas_fee = os.environ.get("SUITESEAL_GAS_FEE", "").strip() or DEFAULT_GAS_FEE
    parts = ["gnokey", "maketx", "call", "-pkgpath", network.registry, "-func", function]
    for _, value in arguments:
        parts += ["-args", value]
    parts += [
        "-gas-wanted",
        gas_wanted,
        "-gas-fee",
        gas_fee,
        "-broadcast",
        "-chainid",
        network.chain_id,
        "-remote",
        network.remote,
    ]
    return " ".join(shlex.quote(part) for part in parts) + ' "$GNO_KEY_NAME"'


def abci_query_bytes(remote: str, path: str, data: str, timeout: float = QUERY_TIMEOUT_SECONDS) -> bytes:
    body = json.dumps(
        {
            "jsonrpc": "2.0",
            "id": "suiteseal",
            "method": "abci_query",
            "params": {"path": path, "data": base64.b64encode(data.encode("utf-8")).decode("ascii")},
        }
    ).encode("utf-8")
    request = urllib.request.Request(remote, data=body, headers={"Content-Type": "application/json"})
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                envelope = json.load(response)
            return decode_abci_response(envelope)
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            last_error = error
            time.sleep(0.5 * (attempt + 1))
    raise QueryError(f"cannot reach {remote}: {last_error}")


def abci_query(remote: str, path: str, data: str) -> str:
    return abci_query_bytes(remote, path, data).decode("utf-8")


def decode_abci_response(envelope: dict[str, Any]) -> bytes:
    if envelope.get("error"):
        raise QueryError(f"rpc error: {envelope['error']}")
    base = envelope.get("result", {}).get("response", {}).get("ResponseBase", {})
    if base.get("Error"):
        raise QueryError(summarize_abci_log(str(base.get("Log", ""))))
    encoded = base.get("Data")
    return base64.b64decode(encoded) if encoded else b""


def summarize_abci_log(log: str) -> str:
    for line in log.splitlines():
        match = re.match(r"^\s*0\s+\S+\s+-\s+(.+)$", line)
        if match:
            return match.group(1).strip()
    for line in log.splitlines():
        if line.strip() and not line.startswith("--="):
            return line.strip()
    return "query failed"


def is_safe_filename(name: str) -> bool:
    return bool(name) and name not in {".", ".."} and "/" not in name and "\\" not in name and "\x00" not in name


def fetch_package(remote: str, pkgpath: str) -> dict[str, bytes]:
    listing = abci_query(remote, "vm/qfile", pkgpath)
    names = [line.strip() for line in listing.splitlines() if line.strip()]
    if not names:
        raise QueryError(f"{pkgpath} has no files on this network")
    files: dict[str, bytes] = {}
    for name in names:
        if not is_safe_filename(name):
            raise QueryError(f"refusing an unsafe file name from the chain: {name!r}")
        files[name] = abci_query_bytes(remote, "vm/qfile", f"{pkgpath}/{name}")
    return files


def write_package(files: dict[str, bytes], directory: Path) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    for name, body in files.items():
        (directory / name).write_bytes(body)


def read_local_package(directory: Path) -> dict[str, bytes]:
    files = {entry.name: entry.read_bytes() for entry in sorted(directory.iterdir()) if entry.is_file()}
    if not files:
        raise ToolError(f"{directory} has no files")
    return files


def fetch_registry_state(network: Network, pkgpath: str) -> dict[str, Any] | None:
    raw = abci_query(network.remote, "vm/qrender", f"{network.registry}:json/pkg/{pkgpath}").strip()
    if raw in {"", "null"}:
        return None
    try:
        state = json.loads(raw)
    except json.JSONDecodeError as error:
        raise QueryError(f"the registry returned something that is not JSON: {raw[:120]}") from error
    if not isinstance(state, dict) or "status" not in state:
        raise QueryError("the registry returned an unexpected JSON shape")
    return state


def find_gno(explicit: str | None) -> str:
    candidates = [explicit, os.environ.get("GNO_BIN"), str(LOCAL_GNO) if LOCAL_GNO.is_file() else None, shutil.which("gno")]
    for candidate in candidates:
        if candidate and Path(candidate).is_file() and os.access(candidate, os.X_OK):
            return candidate
    raise ToolError("gno is not installed: run ./scripts/install-gno.sh or pass --gno")


def gno_environment(gnohome: Path) -> dict[str, str]:
    environment = dict(os.environ)
    if not environment.get("GNOROOT") and LOCAL_GNOROOT.is_dir():
        environment["GNOROOT"] = str(LOCAL_GNOROOT)
    environment["GNOHOME"] = str(gnohome)
    return environment


def cache_home() -> Path:
    base = os.environ.get("XDG_CACHE_HOME", "").strip()
    return (Path(base) if base else Path.home() / ".cache") / "suiteseal" / "gnohome"


def toolchain_label(gno: str) -> str:
    try:
        output = subprocess.run([gno, "version"], capture_output=True, text=True, timeout=60).stdout
    except (OSError, subprocess.SubprocessError):
        return "gno (unknown version)"
    match = re.search(r"v\d+\.\d+\.\d+[\w.+-]*", output)
    return f"gno {match.group(0)}" if match else "gno (unknown version)"


def parse_test_output(output: str) -> tuple[list[str], list[str]]:
    passed: list[str] = []
    failed: list[str] = []
    for line in output.splitlines():
        match = TEST_LINE_PATTERN.match(line)
        if not match:
            continue
        (passed if match.group(1) == "PASS" else failed).append(match.group(2))
    return passed, failed


def timeout_output(error: subprocess.TimeoutExpired) -> str:
    parts = []
    for stream in (error.stdout, error.stderr):
        if isinstance(stream, bytes):
            parts.append(stream.decode("utf-8", "replace"))
        elif isinstance(stream, str):
            parts.append(stream)
    return "".join(parts)


def run_gno_tests(
    directory: Path,
    gno: str,
    network: Network,
    pkgpath: str,
    timeout: float = TEST_TIMEOUT_SECONDS,
    gnohome: Path | None = None,
) -> TestRun:
    domain = pkgpath.split("/", 1)[0]
    gnohome = gnohome or cache_home()
    gnohome.mkdir(parents=True, exist_ok=True)
    environment = gno_environment(gnohome)
    started = time.monotonic()
    try:
        download = subprocess.run(
            [gno, "mod", "download", "-remote-overrides", f"{domain}={network.remote}"],
            cwd=directory,
            env=environment,
            capture_output=True,
            text=True,
            timeout=timeout,
        )
    except subprocess.TimeoutExpired as error:
        return TestRun(exit_code=124, seconds=time.monotonic() - started, output=timeout_output(error), stage="timeout")
    if download.returncode != 0:
        return TestRun(
            exit_code=download.returncode,
            seconds=time.monotonic() - started,
            output=download.stdout + download.stderr,
            stage="dependencies",
        )
    remaining = max(1.0, timeout - (time.monotonic() - started))
    try:
        test = subprocess.run(
            [gno, "test", "-v", "."],
            cwd=directory,
            env=environment,
            capture_output=True,
            text=True,
            timeout=remaining,
        )
    except subprocess.TimeoutExpired as error:
        return TestRun(exit_code=124, seconds=time.monotonic() - started, output=timeout_output(error), stage="timeout")
    combined = test.stdout + test.stderr
    passed, failed = parse_test_output(combined)
    return TestRun(
        passed=passed,
        failed=failed,
        exit_code=test.returncode,
        seconds=time.monotonic() - started,
        output=combined,
    )


def seal_arguments(pkgpath: str, digest: str, toolchain: str, test_count: int, file_count: int, note: str) -> tuple[tuple[str, str], ...]:
    return (
        ("pkgPath", pkgpath),
        ("sourceHash", digest),
        ("toolchain", toolchain),
        ("testCount", str(test_count)),
        ("fileCount", str(file_count)),
        ("note", note),
    )


def plan_action(
    state: dict[str, Any] | None,
    pkgpath: str,
    digest: str,
    toolchain: str,
    run: TestRun,
    file_count: int,
    wanted_seal: int | None,
    note: str,
) -> Action:
    seals = [seal for seal in (state or {}).get("seals", []) if not seal.get("withdrawn")]
    target = None
    if wanted_seal is not None:
        target = next((seal for seal in (state or {}).get("seals", []) if seal.get("id") == wanted_seal), None)
        if target is None:
            return Action("none", wanted_seal, f"seal #{wanted_seal} does not belong to {pkgpath}")
        if target.get("withdrawn"):
            return Action("none", wanted_seal, f"seal #{wanted_seal} was withdrawn by its sealer")
    elif seals:
        best_id = (state or {}).get("best_seal")
        target = next((seal for seal in seals if seal.get("id") == best_id), seals[0])
        same_source = [seal for seal in seals if seal.get("source_hash") == digest]
        if same_source and target.get("source_hash") != digest:
            target = same_source[0]

    if not run.green:
        if target is not None:
            seal_id = int(target["id"])
            reason = dispute_reason(run)
            return Action("dispute", seal_id, f"the tests did not pass for you, so seal #{seal_id} does not reproduce", "Dispute", (("id", str(seal_id)), ("reason", reason)))
        return Action("none", None, "the tests did not pass, so there is nothing to seal")

    test_count = len(run.passed)
    if target is None:
        return Action("seal", None, "nobody has sealed this source yet", "Seal", seal_arguments(pkgpath, digest, toolchain, test_count, file_count, note))

    seal_id = int(target["id"])
    if target.get("source_hash") != digest:
        reason = f"source hash differs: the chain serves {digest[:12]}…, seal #{seal_id} claims {str(target.get('source_hash'))[:12]}…"
        return Action("dispute", seal_id, reason, "Dispute", (("id", str(seal_id)), ("reason", reason)))
    if int(target.get("test_count", -1)) != test_count:
        reason = f"test count differs: {test_count} passed here, seal #{seal_id} claims {target.get('test_count')}"
        return Action("dispute", seal_id, reason, "Dispute", (("id", str(seal_id)), ("reason", reason)))
    return Action(
        "confirm",
        seal_id,
        f"your source hash and test count match seal #{seal_id}",
        "Confirm",
        (("id", str(seal_id)), ("sourceHash", digest), ("toolchain", toolchain), ("testCount", str(test_count)), ("note", note)),
    )


def dispute_reason(run: TestRun) -> str:
    if run.stage == "dependencies":
        return "dependencies could not be downloaded from the chain"
    if run.stage == "timeout":
        return "gno test timed out"
    if run.failed:
        names = ", ".join(run.failed[:3])
        more = f" and {len(run.failed) - 3} more" if len(run.failed) > 3 else ""
        return f"failing: {names}{more}"[:280]
    return f"gno test exited with code {run.exit_code}"


def header(style: Style, title: str) -> list[str]:
    return [style.bold(f"SuiteSeal · {title}"), style.dim("─" * RULE_WIDTH)]


def row(style: Style, label: str, value: str, width: int = 15) -> str:
    return f"  {style.dim(label.ljust(width))}{value}"


def short_hash(value: str) -> str:
    return value if len(value) <= 16 else f"{value[:10]}…{value[-6:]}"


def format_unix(seconds: int) -> str:
    if seconds <= 0:
        return "unknown time"
    return datetime.fromtimestamp(seconds, tz=timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def status_label(status: str) -> str:
    return STATUS_LABELS.get(status, status)


def describe_registry(state: dict[str, Any] | None, error: str | None) -> str:
    if error and error.startswith("package not found"):
        return "registry realm is not deployed on this network yet"
    if error:
        return f"not reachable ({error})"
    if state is None or not state.get("seals"):
        return status_label("unsealed")
    best = next((seal for seal in state["seals"] if seal.get("id") == state.get("best_seal")), None)
    if best is None:
        return status_label(state.get("status", "unsealed"))
    confirmations = len(best.get("confirmations", []))
    disputes = len(best.get("disputes", []))
    return (
        f"{status_label(state.get('status', 'unsealed'))} · seal #{best['id']} · "
        f"{confirmations} confirmation{'s' if confirmations != 1 else ''} · "
        f"{disputes} dispute{'s' if disputes != 1 else ''}"
    )


def render_files(style: Style, files: dict[str, bytes]) -> list[str]:
    width = max([len("FILE")] + [len(name) for name in files]) + 2
    lines = ["  " + style.dim("FILE".ljust(width) + "BYTES".rjust(9) + "  SHA-256")]
    for name in sorted(files):
        marker = style.accent(" test") if is_test_file(name) else ""
        lines.append("  " + name.ljust(width) + f"{len(files[name]):,}".rjust(9) + "  " + style.dim(short_hash(sha256_hex(files[name]))) + marker)
    return lines


def render_check(
    style: Style,
    network: Network,
    pkgpath: str,
    files: dict[str, bytes],
    digest: str,
    toolchain: str,
    run: TestRun,
    state: dict[str, Any] | None,
    registry_error: str | None,
    action: Action,
) -> str:
    total = sum(len(body) for body in files.values())
    test_files = sum(1 for name in files if is_test_file(name))
    lines = header(style, f"check {pkgpath}")
    lines += [
        row(style, "network", f"{network.chain_id} · {network.remote}"),
        row(style, "source", f"{len(files)} files from the chain · {test_files} test files · {total:,} bytes"),
        row(style, "source hash", style.accent(digest)),
        row(style, "toolchain", toolchain),
    ]
    if run.green:
        lines.append(row(style, "tests", style.good(f"✔ {len(run.passed)} passed") + style.dim(f"  in {run.seconds:.1f}s")))
    elif run.stage == "dependencies":
        lines.append(row(style, "tests", style.bad("✘ could not download dependencies")))
    elif run.stage == "timeout":
        lines.append(row(style, "tests", style.bad("✘ timed out")))
    else:
        summary = f"✘ {len(run.failed)} failed, {len(run.passed)} passed"
        if not run.failed and not run.passed:
            summary = f"✘ no tests ran (exit {run.exit_code})"
        lines.append(row(style, "tests", style.bad(summary) + style.dim(f"  in {run.seconds:.1f}s")))
        for name in run.failed[:10]:
            lines.append(row(style, "", style.bad(f"FAIL {name}")))
    lines.append(row(style, "registry", describe_registry(state, registry_error)))
    lines.append("")
    lines += render_files(style, files)
    lines.append("")
    lines += render_action(style, network, action)
    return "\n".join(lines)


def render_action(style: Style, network: Network, action: Action) -> list[str]:
    titles = {
        "seal": style.good("✔ SEAL") + "  " + action.reason,
        "confirm": style.good(f"✔ CONFIRM seal #{action.seal_id}") + "  " + action.reason,
        "dispute": style.warn(f"⚠ DISPUTE seal #{action.seal_id}") + "  " + action.reason,
        "none": style.dim("nothing to record") + "  " + action.reason,
    }
    lines = [row(style, "next step", titles[action.kind])]
    if not action.function:
        return lines
    link = tx_link(network, action.function, action.arguments)
    if link:
        lines.append(row(style, "in a browser", style.accent(link)))
        lines.append(row(style, "", style.dim("opens the prefilled call on gnoweb; sign it with Adena")))
    lines.append(row(style, "with gnokey", gnokey_command(network, action.function, action.arguments)))
    return lines


def render_status(style: Style, network: Network, pkgpath: str, state: dict[str, Any] | None, live_digest: str | None) -> str:
    lines = header(style, f"status {pkgpath}")
    lines += [
        row(style, "registry", network.registry),
        row(style, "network", f"{network.chain_id} · {network.remote}"),
        row(style, "status", style.bold(status_label((state or {}).get("status", "unsealed")))),
    ]
    if live_digest:
        lines.append(row(style, "chain source", style.accent(live_digest)))
    seals = (state or {}).get("seals", [])
    if not seals:
        lines.append(row(style, "seals", "none yet"))
    for seal in seals:
        confirmations = seal.get("confirmations", [])
        disputes = seal.get("disputes", [])
        marker = ""
        if live_digest:
            marker = style.good("  ✔ matches the chain") if seal.get("source_hash") == live_digest else style.bad("  ✘ does not match the chain")
        lines.append("")
        lines.append(row(style, f"seal #{seal['id']}", style.bold(status_label(seal.get("status", ""))) + marker))
        lines.append(row(style, "  source hash", str(seal.get("source_hash", ""))))
        lines.append(row(style, "  tests", f"{seal.get('test_count')} passed · {seal.get('file_count')} files · {seal.get('toolchain')}"))
        lines.append(row(style, "  sealed by", f"{seal.get('sealer')} · block {seal.get('height')} · {format_unix(int(seal.get('time', 0)))}"))
        for vote in confirmations:
            lines.append(row(style, "  confirmed", f"{vote.get('voter')} · {vote.get('toolchain')} · block {vote.get('height')}"))
        for vote in disputes:
            lines.append(row(style, "  disputed", f"{vote.get('voter')} · {vote.get('note')}"))
    page = web_link(network, network.registry, f"pkg/{pkgpath}")
    if page:
        lines += ["", row(style, "page", style.accent(page))]
    return "\n".join(lines)


def build_network(args: argparse.Namespace) -> Network:
    registry = getattr(args, "registry", None) or default_registry()
    if not is_pkgpath(registry):
        raise ToolError(f"invalid registry realm path: {registry}")
    return Network(remote=args.remote or default_remote(), chain_id=args.chain_id or default_chain_id(), registry=registry)


def require_pkgpath(value: str) -> str:
    if not is_pkgpath(value):
        raise ToolError(f"not a package path: {value!r} (expected something like gno.land/p/nt/avl/v0)")
    return value


def command_fetch(args: argparse.Namespace) -> int:
    style = terminal_style()
    network = build_network(args)
    pkgpath = require_pkgpath(args.pkgpath)
    files = fetch_package(network.remote, pkgpath)
    out = Path(args.out)
    write_package(files, out)
    lines = header(style, f"fetch {pkgpath}")
    lines += [row(style, "written to", str(out)), row(style, "source hash", style.accent(source_hash(files))), ""]
    lines += render_files(style, files)
    print("\n".join(lines))
    return 0


def command_digest(args: argparse.Namespace) -> int:
    if bool(args.pkgpath) == bool(args.path):
        raise ToolError("pass exactly one of --pkgpath or --path")
    if args.pkgpath:
        network = build_network(args)
        files = fetch_package(network.remote, require_pkgpath(args.pkgpath))
    else:
        files = read_local_package(Path(args.path))
    if args.listing:
        sys.stdout.write(source_listing(files))
    print(source_hash(files))
    return 0


def command_check(args: argparse.Namespace) -> int:
    style = terminal_style()
    network = build_network(args)
    pkgpath = require_pkgpath(args.pkgpath)
    gno = find_gno(args.gno)
    toolchain = toolchain_label(gno)
    files = fetch_package(network.remote, pkgpath)
    digest = source_hash(files)

    workspace = Path(args.keep) if args.keep else Path(tempfile.mkdtemp(prefix="suiteseal-"))
    try:
        if args.keep and workspace.exists() and any(workspace.iterdir()):
            raise ToolError(f"{workspace} is not empty")
        write_package(files, workspace)
        run = run_gno_tests(workspace, gno, network, pkgpath)
    finally:
        if not args.keep:
            shutil.rmtree(workspace, ignore_errors=True)

    state: dict[str, Any] | None = None
    registry_error: str | None = None
    try:
        state = fetch_registry_state(network, pkgpath)
    except QueryError as error:
        registry_error = str(error)
    action = plan_action(state, pkgpath, digest, toolchain, run, len(files), args.seal, args.note)

    if args.json:
        print(json.dumps(check_report(network, pkgpath, files, digest, toolchain, run, state, registry_error, action), indent=2))
    else:
        print(render_check(style, network, pkgpath, files, digest, toolchain, run, state, registry_error, action))
        if args.verbose or (not run.green and run.output):
            print("")
            print(style.dim("─" * RULE_WIDTH))
            print(run.output.rstrip()[-6000:])
    return 0 if run.green else 1


def check_report(
    network: Network,
    pkgpath: str,
    files: dict[str, bytes],
    digest: str,
    toolchain: str,
    run: TestRun,
    state: dict[str, Any] | None,
    registry_error: str | None,
    action: Action,
) -> dict[str, Any]:
    return {
        "format": SOURCE_FORMAT,
        "pkg_path": pkgpath,
        "chain_id": network.chain_id,
        "remote": network.remote,
        "registry": network.registry,
        "source_hash": digest,
        "files": [{"name": name, "bytes": len(files[name]), "sha256": sha256_hex(files[name])} for name in sorted(files)],
        "file_count": len(files),
        "toolchain": toolchain,
        "tests": {
            "green": run.green,
            "passed": len(run.passed),
            "failed": run.failed,
            "stage": run.stage,
            "seconds": round(run.seconds, 2),
        },
        "registry_status": (state or {}).get("status", "unsealed") if registry_error is None else None,
        "registry_error": registry_error,
        "action": {
            "kind": action.kind,
            "seal_id": action.seal_id,
            "reason": action.reason,
            "function": action.function,
            "arguments": [value for _, value in action.arguments],
            "link": tx_link(network, action.function, action.arguments) if action.function else None,
        },
    }


def command_status(args: argparse.Namespace) -> int:
    style = terminal_style()
    network = build_network(args)
    pkgpath = require_pkgpath(args.pkgpath)
    try:
        state = fetch_registry_state(network, pkgpath)
        live = source_hash(fetch_package(network.remote, pkgpath)) if args.verify_source else None
    except QueryError as error:
        print("\n".join(header(style, f"status {pkgpath}") + [row(style, "result", style.bad(f"✘ QUERY FAILED  {error}"))]))
        return 2
    print(render_status(style, network, pkgpath, state, live))
    status = (state or {}).get("status", "unsealed")
    if status not in {"sealed", "confirmed"}:
        return 1
    if live is not None:
        best = next((seal for seal in (state or {}).get("seals", []) if seal.get("id") == (state or {}).get("best_seal")), None)
        if best is None or best.get("source_hash") != live:
            return 1
    return 0


def selftest_checks() -> list[str]:
    failures: list[str] = []

    def expect(condition: bool, message: str) -> None:
        if not condition:
            failures.append(message)

    files = {"b.gno": b"package b\n", "a_test.gno": b"package b\n"}
    listing = source_listing(files)
    expect(listing.splitlines()[0].endswith("  a_test.gno"), "source listing must be sorted by name")
    expect(listing == f"{sha256_hex(b'package b' + bytes([10]))}  a_test.gno\n{sha256_hex(b'package b' + bytes([10]))}  b.gno\n", "source listing format changed")
    expect(source_hash(files) == sha256_hex(listing.encode()), "source hash must digest the listing")
    expect(source_hash({"x": b""}) == "f12c9c548b94d5f1ffd46d951f3b28929b80f9476a3834d55cf01f51f3a5d4f4", "pinned vector for one empty file")
    vector = {
        "gnomod.toml": b'module = "gno.land/p/demo/x"' + bytes([10]),
        "x.gno": b"package x" + bytes([10]),
        "x_test.gno": b"package x" + bytes([10, 10]) + b'import "testing"' + bytes([10]),
    }
    expect(source_hash(vector) == "eebe8801058269b041b90f0393443b47b83cdd5e64c0093d21a02c6fb154e416", "pinned vector shared with the web app")
    expect(source_hash(files) == source_hash(dict(reversed(list(files.items())))), "source hash must not depend on dict order")
    expect(is_test_file("x_test.gno") and is_test_file("z_1_filetest.gno") and not is_test_file("x.gno"), "test file detection")

    for good in ("gno.land/p/nt/avl/v0", "gno.land/r/nym-suiteseal001/suiteseal/v0", "gno.land/r/demo/foo_bar"):
        expect(is_pkgpath(good), f"{good} should be a package path")
    for bad in ("gno.land", "gno.land/x/y", "gno.land/p/", "Gno.land/p/x", "gno.land/p/x y", "https://gno.land/p/x"):
        expect(not is_pkgpath(bad), f"{bad} should be rejected")
    for bad_name in ("", "..", "a/b", "x\x00"):
        expect(not is_safe_filename(bad_name), f"{bad_name!r} should be an unsafe file name")

    output = "\n".join(
        [
            "=== RUN   TestA",
            "--- PASS: TestA (0.00s)",
            "    --- PASS: TestA/sub (0.00s)",
            "--- FAIL: TestB (0.01s)",
            "--- PASS: ./z_0_filetest.gno (elapsed: 0.21s, gas: 1)",
            "ok      . 1.0s",
        ]
    )
    passed, failed = parse_test_output(output)
    expect(passed == ["TestA", "./z_0_filetest.gno"], f"parsed passes: {passed}")
    expect(failed == ["TestB"], f"parsed failures: {failed}")

    network = Network(DEFAULT_REMOTE, DEFAULT_CHAIN_ID, "gno.land/r/nym-suiteseal001/suiteseal/v0")
    expect(network.web_base == "https://onyx.testnets.gno.land", "web base from the rpc host")
    link = tx_link(network, "Confirm", (("id", "3"), ("toolchain", "gno v1.8.0")))
    expect(link == "https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0$help&func=Confirm&id=3&toolchain=gno%20v1.8.0", f"tx link: {link}")
    expect(tx_link(Network("http://127.0.0.1:26657", "dev", network.registry), "Seal", ()) is None, "no tx link without a gnoweb host")
    command = gnokey_command(network, "Seal", (("pkgPath", "gno.land/p/x/y"), ("note", "")))
    expect("-args gno.land/p/x/y -args ''" in command and command.endswith('"$GNO_KEY_NAME"'), f"gnokey command: {command}")

    envelope = {"result": {"response": {"ResponseBase": {"Data": base64.b64encode(b"hello").decode()}}}}
    expect(decode_abci_response(envelope) == b"hello", "abci data must decode")
    try:
        decode_abci_response({"result": {"response": {"ResponseBase": {"Error": {"x": 1}, "Log": "msg\n  0  vm.go:1 - package not found\n"}}}})
        failures.append("abci errors must raise")
    except QueryError as error:
        expect(str(error) == "package not found", f"abci error summary: {error}")

    digest = "a" * 64
    green = TestRun(passed=["TestA", "TestB"], exit_code=0)
    red = TestRun(passed=["TestA"], failed=["TestB"], exit_code=1)
    seal = {"id": 4, "source_hash": digest, "test_count": 2, "withdrawn": False, "confirmations": [], "disputes": []}
    state = {"status": "sealed", "best_seal": 4, "seals": [seal]}
    expect(plan_action(None, "gno.land/p/x/y", digest, "gno v1.8.0", green, 3, None, "").kind == "seal", "fresh package should seal")
    confirm = plan_action(state, "gno.land/p/x/y", digest, "gno v1.8.0", green, 3, None, "")
    expect(confirm.kind == "confirm" and confirm.seal_id == 4 and ("testCount", "2") in confirm.arguments, f"matching run should confirm: {confirm}")
    expect(plan_action(state, "gno.land/p/x/y", "b" * 64, "gno v1.8.0", green, 3, None, "").kind == "dispute", "hash mismatch should dispute")
    expect(plan_action(state, "gno.land/p/x/y", digest, "gno v1.8.0", TestRun(passed=["A", "B", "C"]), 3, None, "").kind == "dispute", "count mismatch should dispute")
    expect(plan_action(state, "gno.land/p/x/y", digest, "gno v1.8.0", red, 3, None, "").kind == "dispute", "red run should dispute")
    expect(plan_action(None, "gno.land/p/x/y", digest, "gno v1.8.0", red, 3, None, "").kind == "none", "red run without seal records nothing")
    expect(plan_action(state, "gno.land/p/x/y", digest, "gno v1.8.0", green, 3, 9, "").kind == "none", "unknown seal id records nothing")
    expect(len(dispute_reason(TestRun(failed=[f"Test{i}" for i in range(50)], exit_code=1))) <= 280, "dispute reason must fit the realm limit")

    plain = plain_style()
    rendered = render_check(plain, network, "gno.land/p/x/y", files, source_hash(files), "gno v1.8.0", green, state, None, confirm)
    expect("✔ 2 passed" in rendered and "✔ CONFIRM seal #4" in rendered and "$help&func=Confirm&id=4" in rendered, "check rendering")
    expect("\033[" not in rendered, "plain style must not emit escape codes")
    status = render_status(plain, network, "gno.land/p/x/y", state, digest)
    expect("✔ matches the chain" in status and "seal #4" in status, "status rendering")
    expect(describe_registry(None, None) == "⬜ unsealed", "unsealed registry description")
    expect(read_module(GNOMOD_PATH) is None or is_pkgpath(read_module(GNOMOD_PATH) or ""), "realm module path must be valid")
    return failures


def command_selftest(_args: argparse.Namespace) -> int:
    failures = selftest_checks()
    if failures:
        for failure in failures:
            print(f"FAIL {failure}")
        return 1
    print("selftest: PASS")
    return 0


def add_network_arguments(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--remote", help=f"RPC endpoint (default: $GNO_REMOTE or {DEFAULT_REMOTE})")
    parser.add_argument("--chain-id", help=f"chain id (default: $GNO_CHAIN_ID or {DEFAULT_CHAIN_ID})")
    parser.add_argument("--registry", help="SuiteSeal realm path (default: $SUITESEAL_REALM or realm/gnomod.toml)")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="suiteseal", description="Verified test seals for packages deployed on Gno.land.")
    commands = parser.add_subparsers(dest="command", required=True)

    check = commands.add_parser("check", help="download a package from the chain, run its tests, and plan a seal")
    check.add_argument("--pkgpath", required=True)
    check.add_argument("--seal", type=int, help="confirm or dispute this seal id instead of the best one")
    check.add_argument("--note", default="", help="note to attach to a seal or confirmation")
    check.add_argument("--gno", help="path to the gno binary")
    check.add_argument("--keep", help="download into this empty directory and keep it")
    check.add_argument("--json", action="store_true", help="print a machine-readable report")
    check.add_argument("--verbose", action="store_true", help="print the full gno test output")
    add_network_arguments(check)
    check.set_defaults(handler=command_check)

    status = commands.add_parser("status", help="show what the registry knows about a package")
    status.add_argument("--pkgpath", required=True)
    status.add_argument("--verify-source", action="store_true", help="also digest the source on chain and compare")
    add_network_arguments(status)
    status.set_defaults(handler=command_status)

    fetch = commands.add_parser("fetch", help="download a package's files from the chain")
    fetch.add_argument("--pkgpath", required=True)
    fetch.add_argument("--out", required=True)
    add_network_arguments(fetch)
    fetch.set_defaults(handler=command_fetch)

    digest = commands.add_parser("digest", help="print the source hash of a package on chain or a local directory")
    digest.add_argument("--pkgpath")
    digest.add_argument("--path")
    digest.add_argument("--listing", action="store_true", help="also print the per-file listing that is hashed")
    add_network_arguments(digest)
    digest.set_defaults(handler=command_digest)

    selftest = commands.add_parser("selftest", help="run offline self checks")
    selftest.set_defaults(handler=command_selftest)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.handler(args)
    except (ToolError, QueryError) as error:
        print(f"suiteseal: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())

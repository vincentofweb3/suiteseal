import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
COLUMNS = 720
CHAR = 6
LINE = 12
COLORS = {"p": "#46c28b", "f": "#e2554a", "n": "#4a4a54", "e": "#f0a74b", "t": "#f0a74b"}
FOCUS = "p/nt/avl/v0"


def layout(entries):
    rows, row, used, focus = [], [], 0, None
    for path, result in entries:
        width = len(path) + 2
        if used + width > COLUMNS and row:
            rows.append(row)
            row, used = [], 0
        if path == FOCUS:
            focus = (len(rows), used, len(path))
        row.append((path, result))
        used += width
    if row:
        rows.append(row)
    return rows, focus


def focus_id(prefix):
    return f' id="{prefix}-avl"'


def wall_markup(rows, prefix):
    lines = []
    for row in rows:
        spans = "".join(
            f'<i class="{result}"{focus_id(prefix) if path == FOCUS else ""}>{html.escape(path)}</i>  ' for path, result in row
        )
        lines.append(f"<div>{spans}</div>")
    return "\n".join(lines)


def main():
    entries = json.loads((ROOT / "assets/data/wall.json").read_text())
    facts = json.loads((ROOT / "assets/data/facts.json").read_text())["scan"]
    rows, focus = layout(entries)
    if focus is None:
        raise SystemExit(f"{FOCUS} is not in the scan")
    width, height = COLUMNS * CHAR, len(rows) * LINE
    fit = 1920 / width
    row_index, column, length = focus
    focus_x = (column + length / 2) * CHAR
    focus_y = row_index * LINE + LINE / 2
    geometry = {
        "W": width,
        "H": height,
        "FIT": round(fit, 5),
        "Y0": round((1080 - height * fit) / 2, 2),
        "AX": focus_x,
        "AY": focus_y,
    }
    colors = json.dumps(COLORS)
    for name in ("wall", "scale"):
        template = (ROOT / f"templates/{name}.html").read_text()
        page = (
            template.replace("@@WALL@@", wall_markup(rows, name))
            .replace("@@GEOMETRY@@", json.dumps(geometry))
            .replace("@@COLORS@@", colors)
            .replace("@@TOTAL@@", f"{facts['total']:,}")
            .replace("@@TOTALN@@", str(facts["total"]))
            .replace("@@PASS@@", f"{facts['pass']:,}")
            .replace("@@FAIL@@", f"{facts['fail']:,}")
            .replace("@@FAILN@@", str(facts["fail"]))
            .replace("@@TESTS@@", f"{facts['tests_passed']:,}")
            .replace("@@DATE@@", facts["finished_at"][:10])
        )
        (ROOT / f"compositions/{name}.html").write_text(page)
    print(json.dumps({"rows": len(rows), **geometry}))


main()

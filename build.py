#!/usr/bin/env python3
"""Build a self-contained offline HTML application from editable source files."""
from pathlib import Path
import base64

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
SCRIPTS = ("ifc-engine.js", "selection.js", "trb-engine.js", "spreadsheets.js", "inventory.js", "app.js")


def build():
    template = (SRC / "index.template.html").read_text(encoding="utf-8")
    css = (SRC / "styles.css").read_text(encoding="utf-8")
    logo = "data:image/png;base64," + base64.b64encode((SRC / "logo.png").read_bytes()).decode("ascii")
    scripts = []
    for name in SCRIPTS:
        content = (SRC / name).read_text(encoding="utf-8")
        if "</script" in content.lower():
            raise ValueError(f"Unexpected script terminator in {name}")
        scripts.append("<script>\n" + content + "\n</script>")
    output = template.replace("@@LOGO@@", logo)
    output = output.replace("<!-- APP_STYLES -->", "<style>\n" + css + "\n</style>")
    output = output.replace("<!-- APP_SCRIPTS -->", "\n".join(scripts))
    if "@@LOGO@@" in output or "APP_STYLES" in output or "APP_SCRIPTS" in output:
        raise ValueError("Unresolved template placeholder")
    dest = ROOT / "IFC_Colorizer.html"
    dest.write_text(output, encoding="utf-8")
    print(f"Built {dest.name}: {dest.stat().st_size:,} bytes")


if __name__ == "__main__":
    build()

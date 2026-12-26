"""Writes the size of each download into the page. Fails when a file and its link do not match."""
import pathlib, re, sys

page, folder = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
text = page.read_text(encoding="utf-8")
files = sorted(f for f in folder.iterdir() if f.is_file())
linked = set(re.findall(r'/download/test-build/([^"]+)"', text))
if {f.name for f in files} != linked:
    sys.exit(f"the page links to {sorted(linked)}, but got {[f.name for f in files]}")
for f in files:
    size = f"{f.stat().st_size / 1e6:.1f} MB"
    text, n = re.subn(rf'(/{re.escape(f.name)}">.*?<em>)[^<]*(</em>)', rf"\g<1>{size}\g<2>", text)
    if n != 1:
        sys.exit(f"no size to change for {f.name}")
    print(f.name, size)
page.write_text(text, encoding="utf-8")

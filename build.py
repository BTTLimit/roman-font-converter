# -*- coding: utf-8 -*-
"""把 template.html + roman-core.js + ui.js 内联成单文件 HTML。

用法：python build.py
输出：index.html（GitHub Pages 入口）+ dist/roman-font-converter-vX.Y.Z.html
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def read(name):
    return (ROOT / name).read_bytes().decode("utf-8")


tpl = read("template.html")
core = read("roman-core.js")
ui = read("ui.js")

m = re.search(r"var APP_VERSION = '([0-9]+\.[0-9]+\.[0-9]+)';", ui)
assert m, "APP_VERSION not found in ui.js"
version = m.group(1)

html = tpl.replace("/*__CORE__*/", core).replace("/*__UI__*/", ui)
assert "/*__CORE__*/" not in html and "/*__UI__*/" not in html

data = html.encode("utf-8")
out = ROOT / "dist" / ("roman-font-converter-v%s.html" % version)
out.parent.mkdir(parents=True, exist_ok=True)
out.write_bytes(data)
(ROOT / "index.html").write_bytes(data)
print("wrote %s (%d chars, v%s)" % (out.name, len(html), version))

"""서비스 전체를 HTML 파일 하나로 묶는다 → dist/올팍의_13번째_화단.html

    python3 scripts/build_data.py     # 데이터를 먼저 만든 뒤
    python3 scripts/build_single.py

카톡·메일로 보내서 더블클릭으로 바로 여는 용도. 서버 없이 file:// 로 열려야 하므로
- CSS·데이터를 페이지 안에 넣고
- ES 모듈(import/export)을 작은 모듈 함수로 바꿔 일반 <script> 하나로 합친다.
js/ 코드가 지금 쓰는 import·export 형태만 처리한다 (새 형태를 쓰면 여기서 에러로 멈춘다).
"""
from __future__ import annotations

import json
import posixpath
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "올팍의_13번째_화단.html"
ENTRY = "js/main.js"
EMBED = ["varieties.json", "gardens.json", "quality.json", "roses.json", "roses_clean.csv", "photo-references.json",
         "photo-classifier.json"]

RE_NAMED = re.compile(r"^import\s*\{([^}]*)\}\s*from\s*'([^']+)';", re.M)
RE_NS = re.compile(r"^import\s*\*\s*as\s+(\w+)\s+from\s*'([^']+)';", re.M)
RE_EXPORT = re.compile(r"^export\s+((?:async\s+)?function\*?|const|let|class)\s+(\w+)", re.M)


def resolve(base: str, spec: str) -> str:
    return posixpath.normpath(posixpath.join(posixpath.dirname(base), spec))


def transform(path: str, deps: list[str]) -> str:
    code = (ROOT / path).read_text(encoding="utf-8")

    def named(m):
        target = resolve(path, m.group(2)); deps.append(target)
        names = ", ".join(n.strip().replace(" as ", ": ") for n in m.group(1).split(",") if n.strip())
        return f"const {{ {names} }} = __req({json.dumps(target)});"

    def namespace(m):
        target = resolve(path, m.group(2)); deps.append(target)
        return f"const {m.group(1)} = __req({json.dumps(target)});"

    code = RE_NAMED.sub(named, code)
    code = RE_NS.sub(namespace, code)
    exports = [m.group(2) for m in RE_EXPORT.finditer(code)]
    code = RE_EXPORT.sub(lambda m: f"{m.group(1)} {m.group(2)}", code)

    leftover = re.findall(r"^\s*(?:import|export)\b.*$", code, re.M)
    if leftover:
        raise SystemExit(f"{path}: 처리하지 못한 import/export → {leftover}")
    return (f"__def({json.dumps(path)}, function () {{\n{code}\n"
            f"return {{ {', '.join(exports)} }};\n}});\n")


def bundle() -> str:
    seen: set[str] = set(); queue = [ENTRY]; parts = []
    while queue:
        p = queue.pop()
        if p in seen:
            continue
        seen.add(p)
        deps: list[str] = []
        parts.append(transform(p, deps))
        queue.extend(deps)
    runtime = ("const __mods = {}, __cache = {};\n"
               "function __def(p, f) { __mods[p] = f; }\n"
               "function __req(p) { if (!(p in __cache)) { if (!__mods[p]) throw new Error('모듈 없음: ' + p); "
               "__cache[p] = __mods[p](); } return __cache[p]; }\n")
    return f"(function () {{\n'use strict';\n{runtime}\n{''.join(parts)}\n__req({json.dumps(ENTRY)});\n}})();"


def safe_script(text: str) -> str:
    return text.replace("</", "<\\/")  # 데이터 안의 '</script>'가 태그를 닫지 않게


def main() -> int:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "css" / "style.css").read_text(encoding="utf-8")
    files = {f: (ROOT / "data" / f).read_text(encoding="utf-8") for f in EMBED}

    link = '<link rel="stylesheet" href="css/style.css">'
    script = '<script type="module" src="js/main.js"></script>'
    if link not in html or script not in html:
        raise SystemExit("index.html의 stylesheet/script 태그가 예상과 달라요")
    html = html.replace(link, f"<style>\n{css}</style>")
    html = html.replace(script,
                        f"<script>window.__OLPARK_FILES__ = {safe_script(json.dumps(files, ensure_ascii=False))};</script>\n"
                        f"<script>\n{safe_script(bundle())}\n</script>")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""올림픽공원 장미화단 안내(C01~C12) JSON을 받아 raw/roses_by_garden.csv를 새로 쓴다.

    python3 scripts/fetch_roses.py            # 받아서 바뀐 점을 보여 주고 저장
    python3 scripts/fetch_roses.py --dry-run  # 저장하지 않고 비교만

GitHub Actions가 하루 한 번 실행한다. 키 없이 GET으로 받는 공개 주소다.
받은 내용이 이상하면(화단이 비었거나 행이 크게 줄었으면) 기존 파일을 건드리지 않고 실패로 끝낸다.
→ 사이트는 마지막으로 정상이던 데이터로 계속 배포된다.
"""
from __future__ import annotations

import csv
import io
import json
import os
import ssl
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_CSV = ROOT / "raw" / "roses_by_garden.csv"
META = ROOT / "raw" / "source_meta.json"

GARDENS = [f"C{i:02d}" for i in range(1, 13)]
LIST_URL = "https://www.ksponco.or.kr/olympicpark/rose/group/{code}?bid=0022"
PHOTO_URL = ("https://www.ksponco.or.kr/olympicpark/galleryImgView.es"
             "?bid=0022&list_no={list_no}&seq=1&thumb_size=b")
USER_AGENT = "olpark-13th-garden-data/1.0 (static site data refresh)"

COLUMNS = ["화단코드", "화단", "list_no", "품종명", "계통", "꽃색", "육성국", "특성", "사진URL"]
REQUIRED_KEYS = {"list_no", "cg_cd", "cg_nm", "data01", "data03", "data04", "data06"}
MIN_KEEP_RATIO = 0.8  # 이전보다 행이 20% 넘게 줄면 받기 실패로 본다

KST = timezone(timedelta(hours=9))


def ssl_context() -> ssl.SSLContext:
    """인증서 검증은 항상 켠다. python.org판 macOS 파이썬처럼 기본 인증서가 없으면 시스템 묶음을 쓴다."""
    ctx = ssl.create_default_context()
    paths = ssl.get_default_verify_paths()
    if not (paths.cafile and os.path.exists(paths.cafile)) and os.path.exists("/etc/ssl/cert.pem"):
        ctx.load_verify_locations("/etc/ssl/cert.pem")
    return ctx


SSL_CTX = ssl_context()


def get_json(url: str, tries: int = 3) -> list:
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=20, context=SSL_CTX) as res:
                return json.loads(res.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001 - 네트워크 오류는 모두 재시도
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url} 받기 실패: {last}")


def clean(v) -> str:
    return "" if v is None else str(v).strip()


def to_rows(code: str, items: list) -> list[dict]:
    """공사 JSON 한 화단 → CSV 행. 필드 뜻은 README 참고 (data02 특성은 현재 전부 null)."""
    if not isinstance(items, list):
        raise ValueError(f"{code}: 목록이 아닌 응답")
    rows = []
    for it in items:
        missing = REQUIRED_KEYS - set(it)
        if missing:
            raise ValueError(f"{code}: 필드 없음 {sorted(missing)}")
        if clean(it["cg_cd"]) != code:
            raise ValueError(f"{code}: 다른 화단 코드 {it['cg_cd']}")
        rows.append({
            "화단코드": code,
            "화단": clean(it["cg_nm"]),
            "list_no": clean(it["list_no"]),
            "품종명": clean(it["data01"]),
            "계통": clean(it["data04"]),
            "꽃색": clean(it["data03"]),
            "육성국": clean(it["data06"]),
            "특성": clean(it.get("data02")),
            "사진URL": PHOTO_URL.format(list_no=clean(it["list_no"])),
        })
    return rows


def check_sane(rows: list[dict], previous_count: int) -> None:
    per_garden = {c: sum(1 for r in rows if r["화단코드"] == c) for c in GARDENS}
    empty = [c for c, n in per_garden.items() if n == 0]
    if empty:
        raise ValueError(f"빈 화단: {empty}")
    if previous_count and len(rows) < previous_count * MIN_KEEP_RATIO:
        raise ValueError(f"행 수가 {previous_count} → {len(rows)}로 크게 줄었어요")
    blank = [r["list_no"] for r in rows if not r["품종명"] or not r["꽃색"]]
    if blank:
        raise ValueError(f"품종명·꽃색이 빈 행: {blank[:10]}")


def read_previous() -> list[dict]:
    if not RAW_CSV.exists():
        return []
    with RAW_CSV.open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def diff(old: list[dict], new: list[dict]) -> dict:
    """(화단코드, list_no)를 키로 추가·삭제·변경 행을 센다. 특성·사진URL은 비교에서 뺀다."""
    fields = ["화단", "품종명", "계통", "꽃색", "육성국"]
    key = lambda r: (r["화단코드"], r["list_no"])  # noqa: E731
    o = {key(r): r for r in old}; n = {key(r): r for r in new}
    changed = [k for k in o.keys() & n.keys() if any(o[k].get(f, "") != n[k].get(f, "") for f in fields)]
    return {
        "added": sorted(n.keys() - o.keys()),
        "removed": sorted(o.keys() - n.keys()),
        "changed": sorted(changed),
    }


def to_csv_text(rows: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLUMNS, lineterminator="\n")
    w.writeheader(); w.writerows(rows)
    return buf.getvalue()


def main(argv: list[str]) -> int:
    dry = "--dry-run" in argv
    previous = read_previous()
    rows: list[dict] = []
    try:
        for code in GARDENS:
            rows.extend(to_rows(code, get_json(LIST_URL.format(code=code))))
        check_sane(rows, len(previous))
    except Exception as e:  # noqa: BLE001
        print(f"수집 실패 - 기존 데이터를 그대로 둡니다: {e}", file=sys.stderr)
        return 1

    d = diff(previous, rows)
    print(f"수집 {len(rows)}행 (이전 {len(previous)}행) · 추가 {len(d['added'])} · 삭제 {len(d['removed'])} · 변경 {len(d['changed'])}")
    for label in ("added", "removed", "changed"):
        for k in d[label][:20]:
            print(f"  {label}: {k[0]} list_no={k[1]}")
    if dry:
        return 0

    RAW_CSV.write_text(to_csv_text(rows), encoding="utf-8-sig")
    meta = {
        "fetchedAt": datetime.now(KST).isoformat(timespec="minutes"),
        "method": "auto",
        "source": LIST_URL.format(code="C01~C12"),
        "rows": len(rows),
        "gardens": len(GARDENS),
    }
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

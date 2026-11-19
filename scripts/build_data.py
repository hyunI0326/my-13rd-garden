"""raw/roses_by_garden.csv -> data/*.json, data/roses_clean.csv

    python3 scripts/build_data.py

표준 라이브러리만 쓴다(설치 없이 GitHub Actions에서도 그대로 돈다).
꽃색 규칙은 인계 문서 5-3의 시험 분류안이며 11/21 팀 확정 전까지 임시다.
"""
from __future__ import annotations

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_CSV = ROOT / "raw" / "roses_by_garden.csv"
META = ROOT / "raw" / "source_meta.json"  # fetch_roses.py가 쓰는 수집 기록
EXCEPTIONS_CSV = ROOT / "scripts" / "color_exceptions.csv"
OUT = ROOT / "data"

TEAM_COLLECTED_AT = "2026-11-18"  # 자동 수집 기록이 없을 때 (팀이 손으로 모은 CSV)

# 화면의 '데이터 출처' 표. 실제로 받아 쓰는 곳만 used=True.
SOURCES = [
    {"name": "올림픽공원 장미화단 안내 (12개 화단 품종 목록)",
     "org": "한국체육산업개발", "url": "https://www.ksponco.or.kr/olympicpark/menu.es?mid=a20403040100",
     "how": "화단별 목록(C01~C12)을 하루 한 번 자동으로 받아 정리", "used": True},
    {"name": "올림픽공원 장미광장소개 (계통별 특성 설명)",
     "org": "한국체육산업개발", "url": "https://www.ksponco.or.kr/olympicpark/menu.es?mid=a20403010000",
     "how": "계통(HT·AT·FL·LA·CL) 설명 문구를 인용", "used": True},
]

# 공공데이터포털 데이터셋. 활용신청·대조를 마치면 status를 고친다 (예: "대조 완료: 182행 일치").
DATASETS = [
    {"id": "15056986", "name": "한국체육산업개발_올림픽공원 장미광장", "role": "대조 예정 자료",
     "url": "https://www.data.go.kr/data/15056986/openapi.do",
     "status": "활용신청 후 화단 목록과 대조 예정"},
    {"id": "15024888", "name": "한국체육산업개발_올림픽공원 수목정보", "role": "대조 예정 자료",
     "url": "https://www.data.go.kr/data/15024888/openapi.do",
     "status": "활용신청 후 화단 목록과 대조 예정 (포털 안내상 화단별 장미 182건)"},
]

COLOR_GROUPS = ["분홍", "빨강", "노랑", "주황", "흰색", "보라", "복색"]
LINEAGES = ["HT", "AT", "FL", "LA", "CL"]

# 꽃색 7묶음 규칙 (2026-11-19 수정 제안안 · 11/21 팀 확정 전)
# 1) 꾸미는 말을 먼저 뺀다: "~을 띤/띈" 앞부분, 다른 색 앞의 "크림"  (크림 레드 → 레드)
# 2) 띄어쓰기를 지우고 위에서부터 차례로 보고 처음 걸리는 묶음을 쓴다
# v4 시험안에서 바꾼 점:
#   - 두 색이 함께 적힌 표현(중심·안쪽·테두리·바탕·뒷면·양색·과)도 복색   예) 적색으로 중심이 황색
#   - 주홍·진홍·적홍·흑홍은 분홍의 '홍색'보다 먼저 빨강                    예) 주홍색
#   - 주황을 노랑보다 먼저 ('주황' 안의 '황' 때문에 노랑으로 가던 문제)      예) 주황색
#   - 흰색에 '흰' 추가                                                     예) 흰 바탕에 도홍색 → 복색
COLOR_RULES: list[tuple[str, list[str]]] = [
    ("복색", [",", "복색", "와", "과", "중심", "안쪽", "테두리", "바탕", "뒷면", "양색"]),
    ("빨강", ["주홍", "진홍", "적홍", "흑홍"]),
    ("흰색", ["백", "흰", "화이트", "크림", "아이보리"]),
    ("주황", ["주황", "오렌지", "살구", "새먼", "연어", "코랄", "복숭아", "피치", "구리", "동"]),
    ("노랑", ["황", "노랑", "옐로", "레몬", "골드", "금"]),
    ("분홍", ["핑크", "분홍", "로즈", "홍색"]),
    ("빨강", ["적", "빨강", "레드", "벨벳", "크림슨"]),
    ("보라", ["보라", "라벤더", "자주", "퍼플", "블루", "청", "라일락"]),
]
TINT_MARKERS = ("띤", "띈")  # "황색 빛을 띤 백색" → 백색

COUNTRY_FIXES = {"네델란드": "네덜란드"}

GARDEN_ORDER = [f"C{i:02d}" for i in range(1, 13)]

OPEN_REQUESTS = [
    {"title": "장미 품종별 특성 칼럼 채우기",
     "detail": "원본 JSON의 특성(data02)이 전부 비어 있어 향기·꽃 크기·개화 시기를 규칙으로 쓸 수 없습니다."},
    {"title": "화단별 배치 좌표 개방",
     "detail": "좌표가 있으면 현장 동선 안내를 만들 수 있습니다."},
    {"title": "꽃색 표기 통일",
     "detail": "같은 색이 띄어쓰기·표현만 달리 111가지로 적혀 있습니다."},
]


def squash(s: str) -> str:
    return re.sub(r"\s+", "", s or "")


def _match(s: str) -> tuple[str | None, str | None]:
    for group, keywords in COLOR_RULES:
        for kw in keywords:
            if kw in s:
                return group, kw
    return None, None


def strip_modifiers(raw: str) -> str:
    """꾸미는 말을 뺀 판정용 문자열 (띄어쓰기 제거)."""
    s = squash(raw)
    for m in TINT_MARKERS:
        if m in s:
            s = s.split(m)[-1]
    if s.startswith("크림") and s != "크림색":
        rest = s[len("크림"):]
        if _match(rest)[0]:
            s = rest
    return s


def classify_color_by_rules(raw: str) -> tuple[str | None, str | None]:
    """(묶음, 걸린 키워드). 규칙에 안 걸리면 (None, None)."""
    s = strip_modifiers(raw)
    for group, keywords in COLOR_RULES:
        for kw in keywords:
            if kw in s:
                return group, kw
    return None, None


def groups_hit(raw: str) -> list[str]:
    """경계 사례 찾기용: 판정에 쓴 키워드를 지운 뒤에도 다른 묶음 키워드가 남으면 그 묶음들.
    ('주황' 안의 '황'처럼 걸린 키워드의 일부일 뿐인 것은 빼고, '새먼 핑크'처럼 진짜 두 갈래인 것만 남긴다)"""
    group, kw = classify_color_by_rules(raw)
    s = strip_modifiers(raw).replace(kw, "") if kw else strip_modifiers(raw)
    hits = []
    for g, kws in COLOR_RULES:
        if g not in ("복색", group) and g not in hits and any(k in s for k in kws):
            hits.append(g)
    return hits


def load_exceptions(path: Path = EXCEPTIONS_CSV) -> dict[str, dict]:
    if not path.exists():
        return {}
    with path.open(encoding="utf-8-sig") as f:
        out = {}
        for row in csv.DictReader(f):
            group = row["묶음"].strip()
            if group not in COLOR_GROUPS:
                raise ValueError(f"예외 테이블에 없는 묶음: {row}")
            out[squash(row["원문"])] = {"group": group, "note": row.get("메모", "").strip()}
        return out


def normalize_color(raw: str, exceptions: dict[str, dict]) -> dict:
    key = squash(raw)
    if key in exceptions:
        return {"group": exceptions[key]["group"], "method": "manual", "keyword": None}
    group, kw = classify_color_by_rules(raw)
    return {"group": group, "method": "rule" if group else "unclassified", "keyword": kw}


def clean_country(raw: str) -> str:
    s = squash(raw)
    return COUNTRY_FIXES.get(s, s)


def clean_lineage(raw: str) -> str | None:
    s = squash(raw).upper()
    return s if s in LINEAGES else None


def split_name(raw: str) -> tuple[str, str]:
    """'아이스버그(Iceberg)' / '평화의 문(平和之門) : Peace Gate' -> (한글, 영문)."""
    s = raw.strip()
    if " : " in s or ":" in s:
        ko, en = [p.strip() for p in s.split(":", 1)]
        ko = re.sub(r"\(.*?\)$", "", ko).strip()  # 한자 병기 제거
        return ko, en
    m = re.match(r"^(.*?)\((.*)\)$", s)
    if m:
        return m.group(1).strip(), m.group(2).strip()
    return s, ""


def photo_url(list_no: str, size: str = "m") -> str:
    return (f"https://www.ksponco.or.kr/olympicpark/galleryImgView.es"
            f"?bid=0022&list_no={list_no}&seq=1&thumb_size={size}")


def detail_url(list_no: str) -> str:
    return ("https://www.ksponco.or.kr/olympicpark/roseGalleryView?sid=a2&mid=a20403040100"
            f"&bid=0022&tag=&b_list_cnt=&act=view&nPage=&list_no={list_no}")


def read_meta(path: Path = META) -> dict:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {"fetchedAt": TEAM_COLLECTED_AT, "method": "team"}


def read_rows(path: Path = RAW_CSV) -> list[dict]:
    with path.open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def build(raw_rows: list[dict], exceptions: dict[str, dict], meta: dict | None = None) -> dict:
    meta = meta or {"fetchedAt": TEAM_COLLECTED_AT, "method": "team"}
    rows = []
    for r in raw_rows:
        ko, en = split_name(r["품종명"])
        color = normalize_color(r["꽃색"], exceptions)
        rows.append({
            "gardenCode": r["화단코드"].strip(),
            "garden": r["화단"].strip(),
            "god": r["화단"].strip().removesuffix("화단"),
            "listNo": r["list_no"].strip(),
            "name": r["품종명"].strip(),
            "nameKo": ko,
            "nameEn": en,
            "lineageRaw": r["계통"].strip(),
            "lineage": clean_lineage(r["계통"]),
            "colorRaw": r["꽃색"].strip(),
            "colorGroup": color["group"],
            "colorMethod": color["method"],
            "countryRaw": r["육성국"].strip(),
            "country": clean_country(r["육성국"]),
            "photo": photo_url(r["list_no"].strip(), "m"),
            "photoLarge": photo_url(r["list_no"].strip(), "b"),
            "detailUrl": detail_url(r["list_no"].strip()),
        })

    unclassified = sorted({r["colorRaw"] for r in rows if r["colorGroup"] is None})
    if unclassified:
        raise SystemExit(f"꽃색 미분류 {len(unclassified)}건 - color_exceptions.csv에 추가하세요: {unclassified}")

    # ---- 품종 단위 (키 = 품종명, 계통은 화단 행 단위로 보관) ----
    by_name: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_name[r["name"]].append(r)

    varieties = []
    for name, rs in by_name.items():
        rs = sorted(rs, key=lambda x: x["gardenCode"])
        lineages = {r["lineage"] for r in rs}
        known = sorted(l for l in lineages if l)
        if len(known) > 1:
            status, lineage = "conflict", None
        elif not known or None in lineages:
            status, lineage = "missing", (known[0] if known else None)
        else:
            status, lineage = "ok", known[0]
        groups = sorted({r["colorGroup"] for r in rs})
        first = rs[0]
        varieties.append({
            "id": "v" + min((r["listNo"] for r in rs), key=int),
            "name": name,
            "nameKo": first["nameKo"],
            "nameEn": first["nameEn"],
            "lineage": lineage,
            "lineageStatus": status,          # ok | conflict | missing
            "lineages": known,
            "colorRaw": first["colorRaw"],
            "colorRaws": sorted({r["colorRaw"] for r in rs}),
            "colorGroup": first["colorGroup"],
            "colorGroupConflict": len(groups) > 1,
            "country": first["country"],
            "photo": first["photo"],
            "photoLarge": first["photoLarge"],
            "detailUrl": first["detailUrl"],
            "gardens": [{"code": r["gardenCode"], "god": r["god"], "listNo": r["listNo"],
                         "lineage": r["lineage"]} for r in rs],
        })
    varieties.sort(key=lambda v: v["nameKo"])

    # ---- 화단 단위 집계 (행 기준) ----
    gardens = []
    for code in GARDEN_ORDER:
        rs = [r for r in rows if r["gardenCode"] == code]
        if not rs:
            continue
        gardens.append({
            "code": code,
            "name": rs[0]["garden"],
            "god": rs[0]["god"],
            "count": len(rs),
            "colors": dict(Counter(r["colorGroup"] for r in rs)),
            "lineages": dict(Counter(r["lineage"] or "미기재" for r in rs)),
            "countries": dict(Counter(r["country"] for r in rs)),
            "varietyIds": sorted({v["id"] for v in varieties for g in v["gardens"] if g["code"] == code}),
        })

    # ---- 데이터 품질 리포트 ----
    color_map = []
    for raw, n in sorted(Counter(r["colorRaw"] for r in rows).items()):
        c = normalize_color(raw, exceptions)
        hits = groups_hit(raw)
        color_map.append({
            "raw": raw, "count": n, "group": c["group"], "method": c["method"],
            "keyword": c["keyword"],
            "note": exceptions.get(squash(raw), {}).get("note", ""),
            "review": c["group"] != "복색" and c["method"] == "rule" and len(hits) > 0,
            "alsoHits": hits,
        })

    if raw_rows and "특성" in raw_rows[0]:
        filled = sum(1 for r in raw_rows if r["특성"].strip())
        empty_note = (f"원본 {len(raw_rows)}행 모두 비어 있음" if not filled
                      else f"원본 {len(raw_rows)}행 중 {filled}행만 채워져 있음")
    else:
        filled, empty_note = 0, "원본 JSON 12개 화단 전부 공란 (2026-11-18 확인)"

    quality = {
        "sources": SOURCES,
        "datasets": DATASETS,
        "collectedAt": meta["fetchedAt"][:10],
        "collectedAtFull": meta["fetchedAt"],
        "collectMethod": meta.get("method", "team"),
        "totals": {
            "rows": len(rows),
            "varieties": len(varieties),
            "gardens": len(gardens),
            "colorRawDistinct": len({r["colorRaw"] for r in rows}),
            "parkTotalVarieties": 165,
        },
        "gardenCountDist": dict(Counter(len(v["gardens"]) for v in varieties)),
        "colorGroups": {g: sum(1 for r in rows if r["colorGroup"] == g) for g in COLOR_GROUPS},
        "colorMethods": dict(Counter(r["colorMethod"] for r in rows)),
        "colorMap": color_map,
        "colorRules": [{"group": g, "keywords": k} for g, k in COLOR_RULES],
        "lineageDist": dict(Counter(r["lineage"] or "미기재" for r in rows)),
        "lineageConflicts": [
            {"name": v["name"], "gardens": [f'{g["code"]} {g["god"]} {g["lineage"]}' for g in v["gardens"]]}
            for v in varieties if v["lineageStatus"] == "conflict"],
        "lineageMissing": [
            {"name": r["name"], "garden": f'{r["gardenCode"]} {r["god"]}', "raw": r["lineageRaw"]}
            for r in rows if r["lineage"] is None],
        "colorGroupConflicts": [v["name"] for v in varieties if v["colorGroupConflict"]],
        "countryDist": dict(Counter(r["country"] for r in rows).most_common()),
        "countryFixes": [
            {"raw": raw, "clean": clean_country(raw), "count": n}
            for raw, n in Counter(r["countryRaw"] for r in rows).items() if raw != clean_country(raw)],
        "emptyColumns": [{"field": "data02 (특성)", "note": empty_note, "filled": filled}] if filled < len(raw_rows) else [],
        "openRequests": OPEN_REQUESTS,
    }

    return {"rows": rows, "varieties": varieties, "gardens": gardens, "quality": quality}


def write_outputs(result: dict, out: Path = OUT) -> None:
    out.mkdir(exist_ok=True)
    for key, fname in [("rows", "roses.json"), ("varieties", "varieties.json"),
                       ("gardens", "gardens.json"), ("quality", "quality.json")]:
        (out / fname).write_text(json.dumps(result[key], ensure_ascii=False, indent=1), encoding="utf-8")

    cols = ["gardenCode", "garden", "listNo", "name", "nameKo", "nameEn", "lineageRaw", "lineage",
            "colorRaw", "colorGroup", "colorMethod", "countryRaw", "country", "photoLarge"]
    with (out / "roses_clean.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in result["rows"]:
            w.writerow({**r, "lineage": r["lineage"] or ""})


def main() -> int:
    result = build(read_rows(), load_exceptions(), read_meta())
    write_outputs(result)
    q = result["quality"]
    print(f'기준 {q["collectedAtFull"]} ({q["collectMethod"]})')
    print(f'행 {q["totals"]["rows"]} · 품종 {q["totals"]["varieties"]} · 화단 {q["totals"]["gardens"]}')
    print("꽃색 묶음:", q["colorGroups"], "| 방식:", q["colorMethods"])
    print("계통:", q["lineageDist"])
    print("계통 불일치:", [c["name"] for c in q["lineageConflicts"]], "| 미기재", len(q["lineageMissing"]))
    print("검토 필요 꽃색:", [c["raw"] for c in q["colorMap"] if c["review"]])
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""자동 수집 테스트 (네트워크 없이):  python3 -m unittest discover -s tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import fetch_roses as fr  # noqa: E402

# 2026-11-19 실제 응답에서 옮긴 한 항목
ITEM = {"list_no": "1077", "bid": "0022", "title": "아이스 윙", "data01": "아이스 윙(Ice Wing) ", "data02": None,
        "data03": "백색", "data04": "LA", "data05": None, "data06": "한 국", "cg_nm": "헤르메스화단", "cg_cd": "C11"}


def full_set(n_per_garden=2):
    return [{**ITEM, "cg_cd": c, "list_no": f"{c}{i}"} for c in fr.GARDENS for i in range(n_per_garden)]


class TestFetch(unittest.TestCase):
    def test_to_rows_maps_fields_and_trims(self):
        [r] = fr.to_rows("C11", [ITEM])
        self.assertEqual(r["품종명"], "아이스 윙(Ice Wing)")
        self.assertEqual(r["육성국"], "한 국")  # 안쪽 띄어쓰기는 원본 그대로 두고 build_data에서 정리
        self.assertEqual(r["특성"], "")
        self.assertIn("list_no=1077", r["사진URL"])

    def test_rejects_wrong_garden_and_missing_fields(self):
        with self.assertRaises(ValueError):
            fr.to_rows("C01", [ITEM])
        with self.assertRaises(ValueError):
            fr.to_rows("C11", [{k: v for k, v in ITEM.items() if k != "data03"}])

    def test_sanity_checks(self):
        rows = [r for it in full_set() for r in fr.to_rows(it["cg_cd"], [it])]
        fr.check_sane(rows, previous_count=24)
        with self.assertRaises(ValueError):  # 한 화단이 비면 실패
            fr.check_sane([r for r in rows if r["화단코드"] != "C05"], 24)
        with self.assertRaises(ValueError):  # 행이 크게 줄면 실패
            fr.check_sane(rows, previous_count=100)

    def test_diff(self):
        old = [{"화단코드": "C01", "list_no": "1", "화단": "a", "품종명": "x", "계통": "LA", "꽃색": "백색", "육성국": "한국"}]
        new = [{**old[0], "꽃색": "적색"}, {**old[0], "list_no": "2"}]
        d = fr.diff(old, new)
        self.assertEqual((d["added"], d["removed"], d["changed"]), ([("C01", "2")], [], [("C01", "1")]))


if __name__ == "__main__":
    unittest.main()

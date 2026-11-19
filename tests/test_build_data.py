"""데이터 정제 테스트:  python3 -m unittest discover -s tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import build_data as bd  # noqa: E402


class TestHelpers(unittest.TestCase):
    def test_color_rules_order(self):
        ex = {}
        self.assertEqual(bd.normalize_color("옅은 복숭아색, 백색", ex)["group"], "복색")
        self.assertEqual(bd.normalize_color("순백색", ex)["group"], "흰색")
        self.assertEqual(bd.normalize_color("선명한 황색", ex)["group"], "노랑")
        self.assertEqual(bd.normalize_color("코럴 핑크", ex)["group"], "분홍")  # '코럴'은 규칙의 '코랄'과 다름
        self.assertEqual(bd.normalize_color("레드 벨벳", ex)["group"], "빨강")
        self.assertEqual(bd.normalize_color("자청색", ex)["group"], "보라")
        self.assertIsNone(bd.normalize_color("검붉은색", ex)["group"])

    def test_color_fixes_20261119(self):
        """팀원 검토에서 나온 오분류 (칵테일·주홍색·주황색·크림 레드)"""
        ex = {}
        cases = {
            "적색으로 중심이 황색": "복색",   # 칵테일: 두 색이 명시됨
            "백색에 테두리 핑크": "복색",
            "흰 바탕에 도홍색": "복색",
            "황색과 적색": "복색",
            "주황색": "주황",                 # '주황' 안의 '황'
            "밝은 주황색": "주황",
            "주홍색": "빨강",                 # '주홍' 안의 '홍색'
            "진홍색": "빨강",
            "자색을 띈 흑홍색": "빨강",
            "크림 레드": "빨강",              # 크림은 꾸미는 말
            "크림 백색": "흰색",
            "크림 베이지": "흰색",            # 뒤에 규칙 색이 없으면 크림 그대로
            "황색 빛을 띤 백색": "흰색",      # '~을 띤' 앞은 꾸미는 말
            "황색을 띤 크림색": "흰색",
            "황색": "노랑",
        }
        for raw, group in cases.items():
            with self.subTest(raw=raw):
                self.assertEqual(bd.normalize_color(raw, ex)["group"], group)

    def test_review_only_real_two_way_cases(self):
        self.assertEqual(bd.groups_hit("주황색"), [])
        self.assertEqual(bd.groups_hit("새먼 핑크"), ["분홍"])

    def test_exception_table_ignores_spaces(self):
        ex = bd.load_exceptions()
        c = bd.normalize_color("옅은베이지", ex)
        self.assertEqual((c["group"], c["method"]), ("흰색", "manual"))

    def test_country_and_lineage(self):
        self.assertEqual(bd.clean_country("한 국"), "한국")
        self.assertEqual(bd.clean_country("네델란드"), "네덜란드")
        self.assertIsNone(bd.clean_lineage("-"))
        self.assertEqual(bd.clean_lineage(" fl "), "FL")

    def test_split_name(self):
        self.assertEqual(bd.split_name("아이스버그(Iceberg)"), ("아이스버그", "Iceberg"))
        self.assertEqual(bd.split_name("평화의 문(平和之門) : Peace Gate"), ("평화의 문", "Peace Gate"))
        self.assertEqual(bd.split_name("환희(歡喜) : Delight "), ("환희", "Delight"))


class TestBuildOnRealData(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.r = bd.build(bd.read_rows(), bd.load_exceptions())
        cls.v = {v["nameKo"]: v for v in cls.r["varieties"]}

    def test_totals(self):
        q = self.r["quality"]
        self.assertEqual(q["totals"]["rows"], 182)
        self.assertEqual(q["totals"]["varieties"], 153)
        self.assertEqual(q["gardenCountDist"], {1: 129, 2: 19, 3: 5})
        self.assertEqual(q["countryDist"]["한국"], 19)
        self.assertEqual(sum(q["colorGroups"].values()), 182)

    def test_iceberg(self):
        ice = self.v["아이스버그"]
        self.assertEqual((ice["lineage"], ice["colorGroup"], ice["country"]), ("FL", "흰색", "독일"))
        self.assertEqual([g["code"] for g in ice["gardens"]], ["C08"])

    def test_reported_combo_colors_differ(self):
        groups = [self.v[n]["colorGroup"] for n in ("칵테일", "골드리프", "조지베스트")]
        self.assertEqual(groups, ["복색", "노랑", "빨강"])
        self.assertEqual(self.v["오렌지 메이안디나"]["colorGroup"], "빨강")
        self.assertEqual(self.v["루지로얄"]["colorGroup"], "빨강")

    def test_lineage_conflicts(self):
        self.assertEqual(self.v["알바 메이딜란드"]["lineageStatus"], "conflict")
        self.assertEqual(self.v["찰스톤"]["lineageStatus"], "conflict")
        self.assertEqual(len(self.r["quality"]["lineageMissing"]), 5)

    def test_every_row_classified(self):
        self.assertTrue(all(r["colorGroup"] in bd.COLOR_GROUPS for r in self.r["rows"]))


if __name__ == "__main__":
    unittest.main()

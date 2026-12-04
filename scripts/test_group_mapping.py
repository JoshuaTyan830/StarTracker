"""Regression cases for the two independent sources of historical group evidence."""
import unittest

from group_mapping import MAIN, apply_order, assign_groups


def dept(n, group=None, **overrides):
    return dict({
        "school_id": "001", "dept_id": f"001{n:02d}", "dept_name": f"學系{n}",
        "pdf_section": "main", "pdf_row": n, "group": group,
        "group_source": "cross_year_114" if group else "unknown",
    }, **overrides)


class TableOrderTest(unittest.TestCase):
    def test_only_equal_independent_endpoints(self):
        a, b = MAIN[:2]
        rows = [dept(i, g) for i, g in enumerate([None, a, None, a, None, b, None])]
        self.assertEqual(apply_order(rows, set(), set()), "ordered")
        self.assertEqual([r["group"] for r in rows], [None, a, a, a, None, b, None])
        for blocked, single in [({"00102"}, set()), (set(), {"00101"})]:
            rows[2].update(group=None, group_source="unknown")
            apply_order(rows, blocked, single)
            self.assertIsNone(rows[2]["group"])

    def test_quota_duplicates_and_nonordinal_groups(self):
        rows = [dept(1, MAIN[0]), dept(1, MAIN[0]), dept(2)]
        self.assertEqual(apply_order(rows, set(), set()), "insufficient")
        rows.append(dept(3, "不分學群"))
        self.assertEqual(apply_order(rows, set(), set()), "nonordinal")
        self.assertIsNone(rows[2]["group"])

    def test_inversion_quarantines_table_and_preserves_primary_sources(self):
        rows = [dept(1, MAIN[2], group_source="historical_prospectus"), dept(2, MAIN[2]),
                dept(3), dept(4, MAIN[0]), dept(5, MAIN[0])]
        self.assertEqual(apply_order(rows, set(), set()), "reversal")
        self.assertEqual([r["group"] for r in rows], [MAIN[2], None, None, None, None])

    def test_historical_dentistry_and_separate_eighth_group_table(self):
        rows = [dept(1, dept_name="牙醫學系【外加】"), dept(2, pdf_section="eight")]
        assign_groups(106, rows, references=())
        self.assertEqual([(r["group"], r["group_source"]) for r in rows],
                         [(MAIN[2], "historical_rule"), ("第八類學群", "result_pdf_g8")])

import copy
import math
import unittest

if __package__:
    from . import context_mlp as lm
else:
    import context_mlp as lm


class ContextModelTests(unittest.TestCase):
    def test_windows_stop_at_sentence_boundaries(self):
        self.assertEqual(lm.examples(("冲", "啊啊")), [])
        self.assertEqual(lm.examples(lm.TRAIN), [
            ("夜猫", "赢"), ("猫赢", "了"), ("赢了", "！"),
            ("橘猫", "跑"), ("猫跑", "了"), ("跑了", "！"),
        ])

    def test_context_and_probabilities(self):
        model = lm.make_model(lm.TRAIN)
        h, log_p = lm.forward(model, "夜猫")
        self.assertEqual((h, log_p), lm.forward(model, "橘猫夜猫"))
        self.assertEqual(len(h), 4)
        self.assertAlmostEqual(sum(math.exp(x) for x in log_p.values()), 1.0)
        self.assertEqual(lm.write(model, "夜猫", 0), "夜猫")
        with self.assertRaises(ValueError):
            lm.forward(model, "猫")
        with self.assertRaises(ValueError):
            lm.forward(model, "黑猫")
        with self.assertRaises(ValueError):
            lm.loss(model, [])

    def test_one_step_by_hand(self):
        model = ({"夜": [0.0]}, {"猫": [0.0]}, {"赢": [1.0], "跑": [-1.0]})
        self.assertAlmostEqual(lm.loss(model, [("夜猫", "赢")]), math.log(2))
        lm.update(model, "夜猫", "赢", rate=0.1)
        self.assertEqual(model, ({"夜": [0.1]}, {"猫": [0.1]}, {"赢": [1.0], "跑": [-1.0]}))
        _, log_p = lm.forward(model, "夜猫")
        self.assertAlmostEqual(math.exp(log_p["赢"]), 0.5974257943)

    def test_gradients_by_finite_difference(self):
        model = lm.make_model(lm.TRAIN)
        updated = copy.deepcopy(model)
        sample = ("夜猫", "赢")
        rate, eps = 0.1, 1e-5
        lm.update(updated, *sample, rate=rate)
        # 每次只扰动一个数，用损失的实际变化检查反传的方向和大小。
        for position, table in enumerate(model):
            for char, row in table.items():
                for k, old in enumerate(row):
                    with self.subTest(position=position, char=char, k=k):
                        row[k] = old + eps
                        plus = lm.loss(model, [sample])
                        row[k] = old - eps
                        minus = lm.loss(model, [sample])
                        row[k] = old
                        numerical = (plus - minus) / (2 * eps)
                        actual = (old - updated[position][char][k]) / rate
                        self.assertAlmostEqual(actual, numerical, delta=1e-7)

    def test_same_last_char_different_predictions(self):
        model = lm.make_model(lm.TRAIN, seed=7)
        samples = lm.examples(lm.TRAIN)
        before = lm.loss(model, samples)
        lm.fit(model, samples)
        after = lm.loss(model, samples)
        self.assertLess(after, before)
        self.assertLess(after, 0.05)
        self.assertGreater(lm.loss(model, lm.examples(lm.SWAPPED)), after)
        for line in lm.TRAIN:
            _, log_p = lm.forward(model, line[:2])
            self.assertGreater(math.exp(log_p[line[2]]), 0.9)
            self.assertEqual(lm.write(model, line[:2], 3), line)
        # 消除前一格的差异，两个提示词必须再次给出相同的分布。
        left, _, _ = model
        left["夜"] = left["橘"][:]
        self.assertEqual(lm.forward(model, "夜猫"), lm.forward(model, "橘猫"))


if __name__ == "__main__":
    unittest.main()

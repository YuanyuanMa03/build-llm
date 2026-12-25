"""用正确实现和刻意构造的常见错解复核分步验收器。"""
import unittest
from pathlib import Path
from types import ModuleType

import numpy as np

if __package__:
    from . import verify
else:
    import verify

ROOT = Path(__file__).parent


class VerifyTests(unittest.TestCase):
    def setUp(self):
        self.m = verify.load_student(ROOT / "reference.py")

    def test_reference_all_stages(self):
        self.assertEqual(len(verify.check(self.m)), 7)

    def test_one_step_at_a_time(self):
        # 浏览器只提供已学的部分。任意一步都不应依赖还未写的代码。
        student = ModuleType("my_gpt")
        chunks = (ROOT / "reference.py").read_text(encoding="utf-8").split("# %% ")
        self.assertEqual(len(chunks), 8)
        exec(chunks[0], student.__dict__)
        for step, code in enumerate(chunks[1:], 1):
            with self.assertRaisesRegex(AssertionError, f"第 {step} 步"):
                verify.check(student, step)
            exec(code.split("\n", 1)[1], student.__dict__)
            self.assertEqual(len(verify.check(student, step)), step)

    def test_starter_does_not_pass(self):
        with self.assertRaisesRegex(AssertionError, "第 1 步"):
            verify.check(verify.load_student(ROOT / "starter.py"))

    def test_dropped_tail(self):
        samples = self.m.samples
        self.m.samples = lambda *args: samples(*args)[:-1]
        with self.assertRaisesRegex(AssertionError, "窗口"):
            verify.check(self.m, 1)

    def test_shared_projection_memory(self):
        init = self.m.init

        def shared(*args):
            p = init(*args)
            p["k"] = p["q"].T  # 形状对了，但改动 k 会同时改动 q。
            return p

        self.m.init = shared
        with self.assertRaisesRegex(AssertionError, "第 2 步.*q.*k.*共享"):
            verify.check(self.m, 2)

    def test_unstable_softmax(self):
        self.m.softmax = lambda x: np.exp(x) / np.exp(x).sum(-1, keepdims=True)
        with np.errstate(over="ignore", invalid="ignore", under="ignore"):
            with self.assertRaisesRegex(AssertionError, "Softmax"):
                verify.check(self.m, 2)

    def test_unmasked_attention(self):
        attention = self.m.attention

        def future(q, k, v, heads):
            out, prob = attention(q, k, v, heads)
            prob[0, 0, -1] = .5
            return out, prob

        self.m.attention = future
        with self.assertRaisesRegex(AssertionError, "偷看"):
            verify.check(self.m, 3)

    def test_future_leak_outside_attention(self):
        forward = self.m.forward

        def peek(p, ids, heads):
            scores, cache = forward(p, ids, heads)
            return scores + ids[-1], cache

        self.m.forward = peek
        with self.assertRaisesRegex(AssertionError, "最后一个字"):
            verify.check(self.m, 4)

    def test_no_context_block(self):
        # 有一份写对的 attention 函数，实际模型却只用词向量查表。
        self.m.forward = lambda p, ids, heads: (p["tok"][ids] @ p["head"], None)
        with self.assertRaisesRegex(AssertionError, "整机分数"):
            verify.check(self.m, 4)

    def test_repeated_token_and_query_gradients(self):
        backward = self.m.backward
        for key in ("tok", "q"):
            def dropped(*args):
                grads = backward(*args)
                grads[key][2] = 0.
                return grads

            self.m.backward = dropped
            with self.subTest(key=key), self.assertRaisesRegex(AssertionError, key + " 的梯度"):
                verify.check(self.m, 5)

    def test_only_head_trained(self):
        fit = self.m.fit

        def frozen(p, *args):
            other = {name: w.copy() for name, w in p.items()}
            history = fit(other, *args)
            p["head"] = other["head"]
            return history

        self.m.fit = frozen
        with self.assertRaisesRegex(AssertionError, "所有参数"):
            verify.check(self.m, 6)

    def test_validation_leaks_into_training(self):
        fit = self.m.fit
        self.m.fit = lambda p, train, valid, *args: fit(p, train + valid, valid, *args)
        with self.assertRaisesRegex(AssertionError, "验证句"):
            verify.check(self.m, 6)

    def test_train_only_first_sample(self):
        fit = self.m.fit
        self.m.fit = lambda p, train, *args: fit(p, train[:1], *args)
        with self.assertRaisesRegex(AssertionError, "种子"):
            verify.check(self.m, 6)

    def test_reseeded_training_loop(self):
        fit = self.m.fit

        def same_window(p, train, valid, heads, steps, lr, seed):
            # 每步都从同一个种子重新开始，相当于整轮只训练第一次抽中的窗口。
            index = np.random.default_rng(seed).integers(len(train))
            return fit(p, [train[index]], valid, heads, steps, lr, seed)

        self.m.fit = same_window
        with self.assertRaisesRegex(AssertionError, "第 6 步.*循环外"):
            verify.check(self.m, 6)

    def test_fixed_answers(self):
        generate = self.m.generate

        def hardcoded(p, chars, prompt, *args):
            if prompt in ("夜猫", "橘猫"):
                return prompt + ("赢" if prompt == "夜猫" else "跑")
            return generate(p, chars, prompt, *args)

        self.m.generate = hardcoded
        with self.assertRaisesRegex(AssertionError, "夜猫.*应接「跑」"):
            verify.check(self.m)

    def test_ignoring_temperature(self):
        generate = self.m.generate
        self.m.generate = lambda p, chars, prompt, h, n, t, seed: generate(
            p, chars, prompt, h, n, 1. if t > 0 else t, seed)
        with self.assertRaisesRegex(AssertionError, "温度要"):
            verify.check(self.m)

    def test_reseeded_generation_loop(self):
        generate = self.m.generate

        def repeat(p, chars, prompt, heads, count, temp, seed):
            if temp <= 0 or count <= 1:
                return generate(p, chars, prompt, heads, count, temp, seed)
            for _ in range(count):
                prompt = generate(p, chars, prompt, heads, 1, temp, seed)
            return prompt

        self.m.generate = repeat
        with self.assertRaisesRegex(AssertionError, "第 7 步.*循环外"):
            verify.check(self.m)

    def test_uniform_instead_of_weighted_sampling(self):
        generate = self.m.generate

        def uniform(p, chars, prompt, heads, count, temp, seed):
            if temp < .01:
                return generate(p, chars, prompt, heads, count, temp, seed)
            ids = np.random.default_rng(seed).integers(len(chars), size=count)
            return prompt + "".join(chars[i] for i in ids)

        self.m.generate = uniform
        with self.assertRaisesRegex(AssertionError, "第 7 步.*80%"):
            verify.check(self.m)

    def test_equivalent_sampler(self):
        # 正确实现可以用累积概率分段取样，随机序列也可以与参考实现不同。
        generate = self.m.generate

        def sample(p, chars, prompt, heads, count, temp, seed):
            if temp <= 0:
                return generate(p, chars, prompt, heads, count, temp, seed)
            rng = np.random.RandomState(seed)
            for _ in range(count):
                ids = [chars.index(c) for c in prompt[-len(p["pos"]):]]
                row = self.m.forward(p, ids, heads)[0][-1]
                cdf = self.m.softmax(row / temp).cumsum()
                prompt += chars[np.searchsorted(cdf, rng.random())]
            return prompt

        self.m.generate = sample
        self.assertEqual(len(verify.check(self.m)), 7)


if __name__ == "__main__":
    unittest.main()

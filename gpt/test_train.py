"""在临时目录里训练、保存、重载，不改仓库中的语料或作业。"""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

if __package__:
    from . import train, reference
else:
    import train
    import reference

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "reference.py"


class TrainTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.checkpoint = self.root / "我的模型.npz"

    def invoke(self, *options, source=SOURCE, ok=True):
        output = StringIO()
        with redirect_stdout(output):
            result = train.main([str(source), *map(str, options)])
        self.assertEqual(result, 0 if ok else 1, output.getvalue())
        return output.getvalue()

    def test_train_save_load(self):
        log = self.invoke("--save", self.checkpoint)
        self.assertIn("训练前生成", log)
        self.assertIn("训练后生成 夜猫集合去北桥！", log)
        self.assertIn("记录中验证损失最低", log)
        self.assertIn("最后一步（第 300 步）", log)
        with np.load(self.checkpoint, allow_pickle=False) as saved:
            self.assertEqual(set(saved.files), {
                "chars", "heads", "tok", "pos", "q", "k", "v", "o", "up", "down", "head"
            })
            self.assertEqual(saved["heads"].item(), 2)
            self.assertEqual(saved["chars"].item(), reference.vocab((HERE / "train.txt").read_text(encoding="utf-8")))
        missing = self.root / "不存在.txt"
        replay = self.invoke("--load", self.checkpoint, "--prompt", "橘猫集合去",
                             "--train", missing, "--valid", missing, "--heads", 3)
        self.assertIn("加载后生成 橘猫集合去风龙！", replay)
        self.assertNotIn("训练损失", replay)

    def test_uses_student_implementation_and_custom_data(self):
        source = self.root / "我的 GPT.py"
        source.write_text(SOURCE.read_text(encoding="utf-8") + '\nprint("正在用我的模型")\n', encoding="utf-8")
        data, valid = self.root / "训练.txt", self.root / "验证.txt"
        data.write_text("春雨来\n秋雨落", encoding="utf-8-sig")
        valid.write_text("秋雨来", encoding="utf-8")
        args = ["--train", data, "--valid", valid, "--prompt", "春雨",
                "--d", 8, "--heads", 1, "--context", 2, "--steps", 3,
                "--seed", 42, "--temperature", 0.8, "--count", 8]
        output = self.invoke(*args, "--save", self.checkpoint, source=source)
        self.assertIn("正在用我的模型", output)
        self.assertIn("词表 5 字 · 窗口 2 · 宽度 8 · 1 头", output)
        p, chars, heads = train.load_weights(self.checkpoint)
        expected = reference.init(len(chars), 2, 8, 42)
        x = reference.samples(data.read_text(encoding="utf-8-sig"), chars, 2)
        y = reference.samples(valid.read_text(encoding="utf-8"), chars, 2)
        reference.fit(expected, x, y, heads, 3, 0.01, 42)
        for key in expected:
            np.testing.assert_allclose(p[key], expected[key])
        generated = reference.generate(expected, chars, "春雨", heads, 8, 0.8, 42)
        self.assertIn("训练后生成 " + generated, output)
        replay = self.invoke("--load", self.checkpoint, *args, source=source)
        self.assertIn("加载后生成 " + generated, replay)

    def test_no_overwrites(self):
        self.checkpoint.write_bytes(b"already here")
        self.assertIn("防覆盖", self.invoke("--save", self.checkpoint, ok=False))
        self.assertEqual(self.checkpoint.read_bytes(), b"already here")
        self.assertIn(".npz", self.invoke("--save", SOURCE, ok=False))

    def test_rejects_unknown_validation_char_and_empty_data(self):
        valid = self.root / "错题.txt"
        valid.write_text("未见过", encoding="utf-8")
        self.assertIn("训练词表", self.invoke("--valid", valid, ok=False))
        valid.write_text("猫\n猫", encoding="utf-8")
        self.assertIn("两个字", self.invoke("--valid", valid, ok=False))

    def test_warns_if_validation_contains_training_sentences(self):
        output = self.invoke("--valid", HERE / "train.txt", "--steps", 0)
        self.assertIn("验证集包含训练过的原句", output)
        self.assertIn("最后一步（第 0 步）", output)

    def test_student_error_points_to_source(self):
        output = self.invoke(source=HERE / "starter.py", ok=False)
        self.assertIn("starter.py 第", output)
        self.assertIn("先给每个字一个编号", output)

    def test_rejects_incompatible_settings_and_weights(self):
        self.assertIn("整除", self.invoke("--heads", 3, ok=False))
        self.assertIn("温度", self.invoke("--temperature", "nan", ok=False))
        p = reference.init(2, 3, 4, 7)
        p["k"][0, 0] = np.inf
        np.savez(self.checkpoint, chars="夜猫", heads=2, **p)
        self.assertIn("检查 k", self.invoke("--load", self.checkpoint, ok=False))
        p["k"] = np.array([None], dtype=object)
        np.savez(self.checkpoint, chars="夜猫", heads=2, **p)
        with self.assertRaises(ValueError):
            train.load_weights(self.checkpoint)


if __name__ == "__main__":
    unittest.main()

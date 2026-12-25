"""按网页 Worker 的 JSON 接口调用 lab.py，复核讲义、验收与训练实验。"""
import base64
from contextlib import redirect_stdout
from io import BytesIO, StringIO
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import numpy as np

if __package__:
    from . import train
else:
    import train

HERE = Path(__file__).resolve().parent
LAB = HERE.parent / "web/gpt/lab.py"
PROGRAM = compile(LAB.read_text(encoding="utf-8"), str(LAB), "exec")


def read(name):
    return (HERE / name).read_text(encoding="utf-8")


DEFAULTS = dict(source=read("reference.py"), train=read("train.txt"), valid=read("valid.txt"),
                steps=300, count=3, temperature=0, prompts=["夜猫集合去", "橘猫集合去"])


def web(**options):
    env = {"_task": json.dumps({**DEFAULTS, **options})}
    # 每次都是新 Worker。自测临时注册的 my_gpt 不能留给下次运行。
    with patch.dict(sys.modules), redirect_stdout(StringIO()):
        exec(PROGRAM, env)
    return json.loads(env["_answer"])


class LabTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = web()

    def test_guide_probes_use_only_completed_steps(self):
        guide = read("README.md").split("## 合上讲义")[0]
        probes = re.findall(r"```python\n(.*?)```", guide, re.S)
        sections = re.split(r"^# %% [1-7]$", DEFAULTS["source"], flags=re.M)[1:]
        self.assertEqual((len(probes), len(sections)), (7, 7))
        for step in range(1, 8):
            with self.subTest(step=step):
                source = "import numpy as np\n" + "\n".join(sections[:step])
                self.assertEqual(web(source=source, probe="\n".join(probes[:step])), {"tested": True})

    def test_verification_and_error_locations(self):
        exam = dict(verify=read("verify.py"), stage=7)
        self.assertEqual(len(web(**exam)["checks"]), 7)
        starter = read("starter.py")
        line = starter.split("raise NotImplementedError", 1)[0].count("\n") + 1
        error = web(source=starter, **exam)["problem"]
        self.assertIn(f"my_gpt.py 第 {line} 行", error)
        self.assertIn("第 1 步", error)
        self.assertIn("check.py 第 2 行", web(probe="import my_gpt\nraise ValueError()")["problem"])

    def test_training_and_attention(self):
        self.assertEqual(self.model["params"], 2848)
        history = self.model["history"]
        self.assertEqual([row[0] for row in history], list(range(0, 301, 30)))
        for column in (1, 2):
            self.assertLess(history[-1][column], history[0][column])
        self.assertEqual([r["after"] for r in self.model["predictions"]], ["北桥！", "风龙！"])
        for row in self.model["predictions"]:
            self.assertNotEqual(row["before"], row["after"])
            self.assertEqual(row["top"][0][0], row["after"][0])
            weights = np.array(row["weights"])
            self.assertEqual(weights.shape, (2, 5, 5))
            np.testing.assert_allclose(weights.sum(axis=-1), 1)
            np.testing.assert_array_equal(np.triu(weights, k=1), 0)

    def test_swap_destinations_and_retrain(self):
        def swap(text):
            return re.sub("北桥|风龙", lambda m: "风龙" if m[0] == "北桥" else "北桥", text)

        changed = web(train=swap(DEFAULTS["train"]), valid=swap(DEFAULTS["valid"]))
        self.assertEqual([r["after"] for r in changed["predictions"]], ["风龙！", "北桥！"])

    def test_new_prompts_and_removed_clue_without_retraining(self):
        prompts = ["夜猫快守", "橘猫快守"]
        for prompt in prompts:
            self.assertNotIn(prompt, DEFAULTS["train"])
        weights = self.model["weights"]
        frozen = DEFAULTS["source"] + "\ndef fit(*args): raise AssertionError('不该重新训练')"
        unseen = web(source=frozen, weights=weights, prompts=prompts)
        self.assertNotIn("history", unseen)
        self.assertEqual([r["after"] for r in unseen["predictions"]], ["北桥！", "风龙！"])
        a, b = web(source=frozen, weights=weights, prompts=[s[1:] for s in prompts])["predictions"]
        self.assertEqual(a, b)

    def test_web_and_cli_weights(self):
        with TemporaryDirectory() as tmp, redirect_stdout(StringIO()) as log:
            path = Path(tmp) / "web.npz"
            path.write_bytes(base64.b64decode(self.model["weights"]))
            source = str(HERE / "reference.py")
            self.assertEqual(train.main([source, "--load", str(path)]), 0, log.getvalue())
            self.assertIn("夜猫集合去北桥！", log.getvalue())
            native = Path(tmp) / "native.npz"
            self.assertEqual(train.main([source, "--save", str(native)]), 0, log.getvalue())
            replay = web(weights=base64.b64encode(native.read_bytes()).decode("ascii"))
            self.assertEqual(replay["predictions"], self.model["predictions"])

    def test_project_zip_replay_and_retrain(self):
        scripts = {"verify.py": read("verify.py"), "train.py": read("train.py"),
                   "replay.py": LAB.with_name("replay.py").read_text(encoding="utf-8")}
        student = DEFAULTS["source"] + "\n# 自己的实现\n"
        first = web(scripts=scripts, demo=False, source=student)
        changed = web(scripts=scripts, demo=False, source=student, history=first["history"],
                      weights=first["weights"], prompts=["夜猫快守", "橘猫快守"])
        with TemporaryDirectory() as tmp:
            with zipfile.ZipFile(BytesIO(base64.b64decode(changed["archive"]))) as bundle:
                self.assertEqual(bundle.read("my_gpt.py").decode(), student)
                self.assertEqual(bundle.read("my_gpt.npz"), base64.b64decode(first["weights"]))
                self.assertEqual(json.loads(bundle.read("experiment.json"))["history"], first["history"])
                bundle.extractall(tmp)
            for args in ([], ["--retrain"]):
                log = subprocess.check_output([sys.executable, "replay.py", *args], cwd=tmp, text=True)
                for text in ("夜猫快守北桥！", "橘猫快守风龙！"):
                    self.assertEqual(log.count(text), 2, log)

    def test_bad_inputs(self):
        for options, expected in [
            (dict(valid=DEFAULTS["train"]), "训练原句"),
            (dict(valid="夜猫🌙"), "没见过"),
            (dict(train="猫\n夜"), "至少需要一句"),
            (dict(prompts=["夜" * 13, "橘猫"]), "12 个字"),
            (dict(steps=0), "步数"),
        ]:
            with self.subTest(expected=expected):
                self.assertIn(expected, web(**options)["problem"])


if __name__ == "__main__":
    unittest.main()

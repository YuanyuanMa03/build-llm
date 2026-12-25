"""在下载包里执行 python replay.py。先检查同目录的代码，只运行可信程序。"""
import argparse
import json
from pathlib import Path

import train


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--retrain", action="store_true", help="随机初始化后重新训练，不覆盖原权重")
    retrain = parser.parse_args().retrain
    root = Path(__file__).resolve().parent
    log = json.loads((root / "experiment.json").read_text(encoding="utf-8"))
    for output in log["predictions"]:
        prompt = output["prompt"]
        print("网页记录", prompt + output["after"])
        args = [str(root / "my_gpt.py"), "--prompt=" + prompt, "--seed", str(log["seed"]),
                "--count", str(log["count"]), "--temperature", str(log["temperature"])]
        if retrain:
            args.extend(["--steps", str(log["steps"]), "--lr", str(log["lr"]),
                         "--context", str(log["context"]), "--heads", str(log["heads"]),
                         "--d", str(log["d"])])
        else:
            args.extend(["--load", str(root / "my_gpt.npz")])
        status = train.main(args)
        if status:
            return status
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""训练、保存和重载学生的 GPT。只传入自己编写或已核实的 Python 文件。"""
import argparse
from pathlib import Path

import numpy as np

if __package__:
    from .verify import load_student
else:
    from verify import load_student

HERE = Path(__file__).resolve().parent


def parse_args(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.ArgumentDefaultsHelpFormatter)
    parser.add_argument("file", type=Path, help="实现七步接口的 Python 文件，例如 my_gpt.py")
    paths = parser.add_mutually_exclusive_group()
    paths.add_argument("--save", type=Path, help="将最后一步保存到新的 .npz 文件")
    paths.add_argument("--load", type=Path, help="从 .npz 文件加载并生成，不训练、不读取语料")
    train = parser.add_argument_group("从头训练")
    train.add_argument("--train", type=Path, default=HERE / "train.txt", help="训练文本，每行一句")
    train.add_argument("--valid", type=Path, default=HERE / "valid.txt", help="验证文本，每行一句")
    train.add_argument("--context", type=int, default=12, help="最多能读几个字")
    train.add_argument("--d", type=int, default=16, help="每个位置的特征数")
    train.add_argument("--heads", type=int, default=2, help="注意力头数")
    train.add_argument("--steps", type=int, default=300, help="更新参数的次数")
    train.add_argument("--lr", type=float, default=0.01, help="Adam 学习率")
    parser.add_argument("--seed", type=int, default=7, help="控制初始化、抽取样本和采样的种子")
    parser.add_argument("--prompt", default="夜猫集合去", help="请用训练词表里的字开头")
    parser.add_argument("--count", type=int, default=3, help="要追加的字数")
    parser.add_argument("--temperature", type=float, default=0.0, help="0 表示贪心，正数表示采样")
    return parser.parse_args(argv)


def check_weights(p, chars, heads):
    """加载和保存使用同一套检查。词表顺序、位置表长度和头数都不能丢。"""
    if not isinstance(chars, str) or not chars or len(set(chars)) != len(chars) or "\n" in chars:
        raise ValueError("词表 chars 应为无重复字、无换行的非空字符串")
    if "pos" not in p or p["pos"].ndim != 2:
        raise ValueError("位置表 pos 应有两维，分别为窗口长度和特征数")
    context, d = p["pos"].shape
    if min(context, d, heads) < 1 or d % heads:
        raise ValueError("窗口和头数须为正，特征数须为头数的正整数倍")
    v = len(chars)
    shapes = dict(tok=(v, d), pos=(context, d), q=(d, d), k=(d, d), v=(d, d),
                  o=(d, d), up=(d, 2*d), down=(2*d, d), head=(d, v))
    if p.keys() != shapes.keys():
        raise ValueError("权重需要九张表，依次检查 " + "、".join(shapes))
    for name, shape in shapes.items():
        w = p[name]
        if w.shape != shape or w.dtype != np.float64 or not np.isfinite(w).all():
            raise ValueError(f"检查 {name}，应为形状 {shape} 的有限 float64 数组")


def load_weights(path):
    if path.suffix != ".npz":
        raise ValueError("--load 需要 .npz 权重文件")
    if not path.is_file():
        raise ValueError(f"找不到权重文件 {path}，请检查路径")
    with np.load(path, allow_pickle=False) as saved:
        if "chars" not in saved or "heads" not in saved:
            raise ValueError("权重文件缺少词表 chars 或头数 heads")
        chars, heads = saved["chars"].item(), saved["heads"].item()
        if type(heads) is not int:
            raise ValueError("权重中的 heads 必须是整数")
        p = {k: saved[k] for k in saved.files if k not in ("chars", "heads")}
    check_weights(p, chars, heads)
    return p, chars, heads


def read_text(path):
    if not path.is_file():
        raise ValueError(f"找不到语料文件 {path}，请检查路径")
    text = path.read_text(encoding="utf-8-sig")
    if not any(len(line) >= 2 for line in text.split("\n")):
        raise ValueError(f"{path} 至少要有一行含两个字，才能训练或验证下一字预测")
    return text


def run(args):
    if args.seed < 0 or not args.prompt or args.count < 0:
        raise ValueError("请提供非空开头，种子和续写字数都要是非负整数")
    if not np.isfinite(args.temperature) or args.temperature < 0:
        raise ValueError("温度应为非负有限数，设为 0 就会选最高分的字")
    if args.save:
        if args.save.suffix != ".npz":
            raise ValueError("--save 请使用 .npz 扩展名")
        if args.save.exists() or args.save.is_symlink():
            raise ValueError(f"为防覆盖，请换一个新的文件名。已有 {args.save}")
        if not args.save.parent.is_dir():
            raise ValueError(f"请先创建保存目录 {args.save.parent}")
    if not args.file.is_file():
        raise ValueError(f"找不到你的程序 {args.file}，请检查路径")
    model = load_student(args.file.resolve())
    if args.load:
        p, chars, heads = load_weights(args.load)
    else:
        heads = args.heads
        if min(heads, args.d, args.context) < 1 or args.d % heads:
            raise ValueError("请使用正整数，--d 必须能被 --heads 整除，--context 至少为 1")
        if args.steps < 0 or not np.isfinite(args.lr) or args.lr <= 0:
            raise ValueError("训练步数不能为负，学习率应为正的有限数")
        text, held_out = read_text(args.train), read_text(args.valid)
        seen = {line for line in text.split("\n") if len(line) >= 2}
        if seen.intersection(held_out.split("\n")):
            print("注意，验证集包含训练过的原句。若要测试新组合，请留出未训练过的句子。")
        chars = model.vocab(text)
        train = model.samples(text, chars, args.context)
        valid = model.samples(held_out, chars, args.context)
        p = model.init(len(chars), args.context, args.d, args.seed)
        check_weights(p, chars, heads)

    def generate():
        return model.generate(p, chars, args.prompt, heads, args.count, args.temperature, args.seed)

    context, d = p["pos"].shape
    print(f"词表 {len(chars)} 字 · 窗口 {context} · 宽度 {d} · {heads} 头 · 参数量 {sum(w.size for w in p.values())}")
    if args.load:
        print("加载后生成", generate())
        return

    print("训练前生成", generate())
    history = model.fit(p, train, valid, heads, args.steps, args.lr, args.seed)
    if not history or history[0][0] != 0 or history[-1][0] != args.steps:
        raise ValueError("fit 需要返回损失记录，并包含第 0 步和最后一步")
    check_weights(p, chars, heads)
    print("  步号    训练损失    验证损失")
    for step, train_loss, valid_loss in history:
        if not np.isfinite([train_loss, valid_loss]).all():
            raise ValueError(f"第 {step} 步损失异常，请先查数值稳定性和学习率")
        print(f"{step:6d}  {train_loss:10.5f}  {valid_loss:10.5f}")
    best = min(history, key=lambda row: row[2])
    print(f"记录中验证损失最低的是第 {best[0]} 步（{best[2]:.5f}）。当前使用最后一步（第 {args.steps} 步）。")
    print("训练后生成", generate())
    if args.save:
        # 只存推理所需的权重与元数据。独占创建，避免覆盖已有文件。
        with args.save.open("xb") as file:
            np.savez(file, chars=np.array(chars), heads=np.array(heads), **p)
        print(f"已保存最后一步的权重到 {args.save}。用 --load 重载生成，不含优化器状态。")


def main(argv=None):
    args = parse_args(argv)
    try:
        run(args)
    except (Exception, SystemExit) as error:
        where = args.file.name
        line = getattr(error, "lineno", None)
        trace = error.__traceback__
        while trace:
            if trace.tb_frame.f_code.co_filename == str(args.file.resolve()):
                line = trace.tb_lineno
            trace = trace.tb_next
        if line:
            where += f" 第 {line} 行"
        print(f"运行失败 · {where} · {type(error).__name__} · {error}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

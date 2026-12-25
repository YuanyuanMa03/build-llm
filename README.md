# Build LLM · 从零造语言模型

**[在线体验互动课堂](https://yuanyuanma03.github.io/build-llm/)**　·　[第 00 课](https://yuanyuanma03.github.io/build-llm/#/start)　·　[学习地图](https://yuanyuanma03.github.io/build-llm/#/map)　·　[项目实战](https://yuanyuanma03.github.io/build-llm/#/project)　·　[下载离线包](https://yuanyuanma03.github.io/build-llm/build-llm-offline.zip)

**[结课项目 · 从零造一个小型 GPT](https://yuanyuanma03.github.io/build-llm/#/gpt)**　·　[七关实作讲义](gpt/README.md)　·　[空白独立验收](https://yuanyuanma03.github.io/build-llm/#/gpt/exam)

> 夜猫集合去＿＿！
>
> 橘猫集合去＿＿！
>
> 两条口令的开头只差第一个字。让模型接着写，它能记得夜猫去北桥、橘猫去风龙吗？

这门课面向只学过一点 Python 的本科生。33 课从给候选词分配概率开始，讲到注意力、Transformer、训练和推理。结课时，你要从空文件写出一个小型 GPT，亲手训练它，让它根据前文逐字生成，再拿出证据说明它学到了什么。

**先试一次。** 打开[结课项目](https://yuanyuanma03.github.io/build-llm/#/gpt)，点击「从零训练并生成」，用示范代码训练 300 步，比较上面两个开头的续写。再用同一份权重试「夜猫快守」和「橘猫快守」。这两句只在验证集里出现。只看最后一个字的模型两次都读到「守」，你写的模型能用上开头的线索吗？

**再自己写。** [从第 1 关开始](https://yuanyuanma03.github.io/build-llm/#/gpt/1)，用 NumPy 把每句话切成预测题，把多头注意力和前馈网络接成一层 Transformer，手算并实现反向传播，用 Adam 更新全部九张参数表。每一关都会复测前面的代码。收起分步草稿，在[空白编辑器](https://yuanyuanma03.github.io/build-llm/#/gpt/exam)从头实现，再换自己的语料训练。

**带走自己的模型。** 在独立验收里通过测试，再点「从零训练并生成」。下载完整项目 ZIP，里面有程序、语料、末步权重、实验记录和报告提纲。解压并检查代码，在装有 NumPy 的 Python 环境中运行 `python3 replay.py` 重载两句续写，或用 `python3 replay.py --retrain` 从头训练。学习地图会分别标记代码通过和实际训练生成。

**在本机复跑。** 下载仓库源码，在根目录放好自己的 `my_gpt.py`。使用装有 NumPy 的 Python 3.9+ 环境，首次安装见[实作讲义](gpt/README.md)。只运行你信任的 Python 文件。

```bash
python3 gpt/verify.py my_gpt.py
python3 gpt/train.py my_gpt.py --prompt 夜猫集合去 --steps 300 --save my_gpt.npz
python3 gpt/train.py my_gpt.py --load my_gpt.npz --prompt 橘猫集合去 --count 3 --temperature 0
```

默认模型有 2,848 个参数，用 [16 条口令训练](gpt/train.txt)，另留 [4 条口令验证](gpt/valid.txt)。参考实现的一次实测中，两队的续写都从「向集向」变成了各自的目的地加感叹号。样本很少，模型仍会猜错或复读。请保留失败记录，另找没用来调参数的新句子检验它。

## 今天从哪里开始

| 如果你现在…… | 建议打开 | 做完后试着回答 |
| --- | --- | --- |
| 还没写过 Python | [学习与环境准备](docs/学习与环境准备.md) 和 [第 00 课](https://yuanyuanma03.github.io/build-llm/#/start) | 为什么 `chance(3, 6)` 应该返回 `0.5`？ |
| 会写循环，想知道模型怎么接话 | [阿梨的消息](https://yuanyuanma03.github.io/build-llm/#/lesson/01/story) | 所有词一起加 1000 分，怎样避免程序算出无穷大？ |
| 上过机器学习课，想动手排错 | [夜猫队的对局回放](https://yuanyuanma03.github.io/build-llm/#/lesson/06) 和 [星桥杯决赛](https://yuanyuanma03.github.io/build-llm/#/lesson/24) | 回放里全猜对，上场就失灵，哪里可能看到了答案？ |
| 想先试训练 | [训练小型 GPT](https://yuanyuanma03.github.io/build-llm/#/gpt) | 点「互换北桥和风龙」再训练一遍，模型会跟着改口吗？ |

网页版免安装。离线学习可以解压下载包，打开 `Build-LLM.html`。手机上能做实验，写多行代码时建议用电脑。互动课堂的聊天、比赛和演出都是虚构情境。

## 怎么判断自己学会了

每课先作判断，自己推一遍数字，再做实验、写代码，最后换一道题检验。五步都达成目标才会记为完成，随时可以跳课或回到上一步。答错时先看反馈，写代码时先比较「预期」和「实际」，再尝试构造一个能让程序出错的输入。

基础练习在浏览器里用 MicroPython 运行。结课项目用 Pyodide 和 NumPy 运行你写的 Python，在线首次运行按需加载约 10 MiB，离线包已内含。示范代码和自己的代码都能训练、比较两个开头、下载权重。代码和学习进度保存在当前浏览器，训练结果是临时的。离开前下载自己的代码、权重和实验记录，清除站点数据前备份笔记。在线版与离线版的存储通常互相独立。

### 从一次预测到自己训练 GPT

前三个项目可以先试成品。课堂中通过测试的函数会自动带过来，缺少的部分会标记为参考实现。接下来用[二元语言模型练习](mini_lm/README.md)练熟训练、验证和生成。最后用[结课项目](gpt/README.md)把注意力、反向传播和训练接起来。用[项目实践指南](docs/项目实践.md)检查同学能否复现你的结果。

| 学到这里 | 要交付的程序 | 验收时改一个条件 |
| --- | --- | --- |
| 第 03 课 | [做一个约会推荐器](https://yuanyuanma03.github.io/build-llm/#/project/1) | 阿梨从「想聊天」变成「想安静看故事」，三项活动的推荐概率怎么变？ |
| 第 13 课 | [训练一个应援弹幕模型](https://yuanyuanma03.github.io/build-llm/#/project/2) | 让小模型逐字学习「夜猫冲啊」。换掉训练数据，观察它什么时候会重复。 |
| 第 24 课 | [让弹幕模型接受挑战](https://yuanyuanma03.github.io/build-llm/#/project/3) | 用「冲啊冲啊」和「冲冲冲冲」分别打分，解释它为何可能输给随机猜测。 |
| 第 02–24 课，分八步练习 | [用纯 Python 写二元模型](https://yuanyuanma03.github.io/build-llm/#/model) | 放下草稿，做[二元模型独立验收](https://yuanyuanma03.github.io/build-llm/#/model/exam)。为什么看到「猫」时，程序总查同一行？ |
| 第 20、23、24 课串起核心计算，学完 33 课独立完成 | [从零训练小型 GPT](https://yuanyuanma03.github.io/build-llm/#/gpt) | 只换第一个字，再只换后半句。模型能否利用前文？预测时有没有偷看后文？ |

还没想明白为什么要读更远的词？先看[从一个字到两个字](mini_lm/从一个字到两个字.md)，让小网络学会区分「夜猫」和「橘猫」。再试「夜猫在桥上」和「橘猫在桥上」，看看两个字的窗口漏掉了什么。

## 课程目录

七章共 33 课。网页中先解决一个具体问题，同号讲义和 Notebook 再展开公式、完整实现与课后作业。

### 第 1 章　给词打分

从给词打分开始，看看机器怎样比较两个词。

| 课号 | 课堂问题 | 知识点 | 实验与资料 |
| --- | --- | --- | --- |
| 01 | 喜欢的人发来消息，怎么接？ | Softmax | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/01) · [讲义](01-softmax.md) · [ipynb](01-softmax.ipynb) |
| 02 | 两个编号，怎么变成约会行程？ | 向量与矩阵 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/02) · [讲义](02-vectors.md) · [ipynb](02-vectors.ipynb) |
| 03 | 怎样让约会助手听懂「想边逛边聊」？ | 点积 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/03) · [讲义](03-dot-product.md) · [ipynb](03-dot-product.ipynb) |
| 04 | 室友刷屏，怎么找回合照攻略？ | 余弦相似度 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/04) · [讲义](04-cosine.md) · [ipynb](04-cosine.ipynb) |

### 第 2 章　读懂上下文

让词从上下文找线索，再搭出一层 Transformer。

| 课号 | 课堂问题 | 知识点 | 实验与资料 |
| --- | --- | --- | --- |
| 05 | 第一张合照，能不能再暖一点？ | Attention | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/05) · [讲义](05-attention.md) · [ipynb](05-attention.ipynb) |
| 06 | 看回放全猜中，上场怎么就不灵了？ | Self-Attention | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/06) · [讲义](06-self-attention.md) · [ipynb](06-self-attention.ipynb) |
| 07 | 谁标记了谁，小 T 能同时看清吗？ | 多头注意力 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/07) · [讲义](07-multi-head.md) · [ipynb](07-multi-head.ipynb) |
| 08 | 伤害分翻了几倍，发挥也变强了吗？ | LayerNorm | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/08) · [讲义](08-layernorm.md) · [ipynb](08-layernorm.ipynb) |
| 09 | 龙坑里扛六箭，护盾还能剩多少？ | Transformer Block | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/09) · [讲义](09-transformer-block.md) · [ipynb](09-transformer-block.ipynb) |
| 10 | 箭射偏了，回放怎么还说正中？ | MLP / FFN | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/10) · [讲义](10-ffn.md) · [ipynb](10-ffn.ipynb) |

### 第 3 章　从错误中学习

算出这次猜得有多离谱，找到下一步该往哪走。

| 课号 | 课堂问题 | 知识点 | 实验与资料 |
| --- | --- | --- | --- |
| 11 | 都猜中风龙，为什么还扣分？ | 交叉熵 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/11) · [讲义](11-cross-entropy.md) · [ipynb](11-cross-entropy.ipynb) |
| 12 | 训练一晚，怎么连风龙都猜错了？ | 反向传播 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/12) · [讲义](12-backprop.md) · [ipynb](12-backprop.ipynb) |
| 13 | 准星来回跳，怎么抢到风龙？ | SGD 与 Adam | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/13) · [讲义](13-optimizer.md) · [ipynb](13-optimizer.ipynb) |

### 第 4 章　让文字接下去

控制下一词的随机性，给生成过程加上记忆和位置。

| 课号 | 课堂问题 | 知识点 | 实验与资料 |
| --- | --- | --- | --- |
| 14 | 阿梨回消息了，两张票怎么开口？ | Token 采样 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/14) · [讲义](14-sampling.md) · [ipynb](14-sampling.ipynb) |
| 15 | 「一起去吗」和「一起去吧」，差在哪？ | Temperature | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/15) · [讲义](15-temperature.md) · [ipynb](15-temperature.ipynb) |
| 16 | 差点发成「咱俩一起去团建」 | Top-K | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/16) · [讲义](16-top-k.md) · [ipynb](16-top-k.ipynb) |
| 17 | 她点的歌能进返场名单吗？ | Top-P | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/17) · [讲义](17-top-p.md) · [ipynb](17-top-p.ipynb) |
| 18 | 灯快灭了，大屏留言还没打完 | KV Cache | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/18) · [讲义](18-kv-cache.md) · [ipynb](18-kv-cache.ipynb) |
| 19 | 两束追光一起转，夹角会变吗？ | RoPE | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/19) · [讲义](19-rope.md) · [ipynb](19-rope.ipynb) |

### 第 5 章　拼出一台小模型

跑一次迷你模型，再数一数真实模型的参数。

| 课号 | 课堂问题 | 知识点 | 实验与资料 |
| --- | --- | --- | --- |
| 20 | 鼓手上场，怎么还亮着主唱的灯？ | Mini Transformer | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/20) · [讲义](20-mini-gpt.md) · [ipynb](20-mini-gpt.ipynb) |
| 21 | 断网了，旧电脑能装下弹幕助手吗？ | 解剖 Qwen3 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/21) · [讲义](21-real-llm-anatomy.md) · [ipynb](21-real-llm-anatomy.ipynb) |

### 第 6 章　让模型听懂要求

从《西游记》学读写，再让模型听懂指令和偏好。

| 课号 | 课堂问题 | 知识点 | 实验与资料 |
| --- | --- | --- | --- |
| 22 | 全场都在刷「再来一首」 | BPE 分词 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/22) · [讲义](22-bpe.md) · [ipynb](22-bpe.ipynb) |
| 23 | 合照上的爱心怎么越调越大？ | 反向传播验算 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/23) · [讲义](23-backward.md) · [ipynb](23-backward.ipynb) |
| 24 | 决赛前一晚，还要再练一把吗？ | 训练循环 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/24) · [讲义](24-train-loop.md) · [ipynb](24-train-loop.ipynb) |
| 25 | 让小 T 报北桥，怎么连队长的话也抢了？ | SFT 指令微调 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/25) · [讲义](25-sft.md) · [ipynb](25-sft.ipynb) |
| 26 | 小 T 能用一张小补丁学会新战术吗？ | LoRA 低秩微调 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/26) · [讲义](26-lora.md) · [ipynb](26-lora.ipynb) |
| 27 | 队长喊守桥，小 T 怎么还想追人？ | DPO 偏好优化 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/27) · [讲义](27-dpo.md) · [ipynb](27-dpo.ipynb) |
| 28 | 把全队带错桥，怎么还加分了？ | GRPO 组内优势 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/28) · [讲义](28-grpo.md) · [ipynb](28-grpo.ipynb) |

### 第 7 章　让模型跑得更快

省显存、提吞吐，最后到 Notebook 里运行真实模型。

| 课号 | 课堂问题 | 知识点 | 实验与资料 |
| --- | --- | --- | --- |
| 29 | 直播间都在催，开黑车怎么发？ | 连续批处理 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/29) · [讲义](29-continuous-batching.md) · [ipynb](29-continuous-batching.ipynb) |
| 30 | 三个高光视角，开场白要算三遍吗？ | PagedAttention | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/30) · [讲义](30-paged-attention.md) · [ipynb](30-paged-attention.ipynb) |
| 31 | 室友一声吼，脚步声怎么消失了？ | 权重量化 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/31) · [讲义](31-quantization.md) · [ipynb](31-quantization.ipynb) |
| 32 | 小 T 抢写解说词，怎么反而慢了？ | 投机解码 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/32) · [讲义](32-speculative.md) · [ipynb](32-speculative.ipynb) |
| 33 | 回放里队长飞进河，谁把坐标接错了？ | NumPy 跑真模型 | [动手实验](https://yuanyuanma03.github.io/build-llm/#/lesson/33) · [讲义](33-numpy-llm.md) · [ipynb](33-numpy-llm.ipynb) |

## 结课交付与拓展实验

把自己写的 `my_gpt.py`、语料、最后一步的权重、复现命令和实验记录交给同学。请对方重跑验收，再临时换两个开头比较续写。写下训练前后的变化、验证损失最低的记录点和一个失败例。具体检查方法见[项目实践指南](docs/项目实践.md)。

想试更大规模的实验，可以在本机打开 Notebook。离线包内有全部 33 份 Notebook 和讲义。数据路径、环境命令和外部权重准备见[学习与环境准备](docs/学习与环境准备.md)。

- **放大训练规模。** 运行 [24-train-loop.ipynb](24-train-loop.ipynb)，用仓库里的[《西游记》](data/xiyouji.txt)训练两层网络。对照验证曲线和生成样例，说明为什么最后一步不一定最好。
- **复核推理结果。** 运行 [33-numpy-llm.ipynb](33-numpy-llm.ipynb)，加载预训练权重，用同一输入比较从头计算和复用缓存的输出。记录误差、环境和耗时。

## 开发与贡献

开发课堂使用 Node.js 24 和 npm，Python 测试另需 NumPy。首次执行 `npm run dev`、`npm run build` 或 `npm run offline` 时，[构建脚本](scripts/gpt-runtime.js)用 `curl` 下载与 Pyodide 配套的 NumPy wheel，校验 SHA-256，后续复用已校验的文件。在仓库根目录运行以下命令。

```bash
npm ci
npm run dev       # 启动本地开发服务
npm test          # 检查数值、Python 练习、存档、回放与课程资源
python3 -m unittest discover -s mini_lm
python3 mini_lm/verify.py mini_lm/reference.py
python3 -m unittest discover -s gpt
python3 gpt/verify.py gpt/reference.py
npm run build     # 构建静态网站到 dist/
npm run preview   # 预览构建结果
npm run offline   # 生成 offline/Build-LLM.html
```

欢迎带着具体的学习卡点来改课。提交问题时请附上课号、输入、预期和实际结果。新增题目可以从[互动课接口](web/lessons/README.md)开始，保留一个容易犯错的例子和一个能区分错误解法的测试。改动固定的 NumPy 示例后，在装有 NumPy 的环境里审阅示例并运行 `python scripts/record.py`，更新回放后再跑测试。推送到 `main` 后，[发布工作流](.github/workflows/pages.yml)会测试、构建并部署 GitHub Pages。

## 参考与致谢

课程组织参考了 Datawhale 的 [Happy-LLM](https://github.com/datawhalechina/happy-llm)、[Hello-Agents](https://github.com/datawhalechina/hello-agents) 和 [LLM-Universe](https://github.com/datawhalechina/llm-universe)。从情境切入、先预测再动手的设计也受到[轩辕的交互教程](https://www.xuanyuancode.com/)、[PRIMM](https://primmportal.com/) 和 [Transformer Explainer](https://poloclub.github.io/transformer-explainer/) 的启发。Build LLM 是独立课程。

基础练习使用 [MicroPython](https://github.com/micropython/micropython)，附有[许可声明](web/workshop/MicroPython-LICENSE.txt)。结课项目使用 [Pyodide](https://github.com/pyodide/pyodide) 和 [NumPy](https://github.com/numpy/numpy)，附有 [Pyodide](web/gpt/Pyodide-LICENSE.txt)、[Python](web/gpt/Python-LICENSE.txt) 和 [NumPy](web/gpt/NumPy-LICENSE.txt) 的许可声明。

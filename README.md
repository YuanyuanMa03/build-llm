# 手撕 LLM · 33 课互动课堂

**[在线体验互动课堂](https://yuanyuanma03.github.io/handrolled-llm/)**　·　[从第 1 课开始](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/01)　·　[学习地图](https://yuanyuanma03.github.io/handrolled-llm/#/map)　·　[下载离线包](https://yuanyuanma03.github.io/handrolled-llm/handrolled-llm-offline.zip)

小 T 想写「我最喜欢吃……」。披萨得 3 分，汉堡得 2 分，冰淇淋得 1 分。直接按分数抽签好像挺合理。**把冰淇淋拖到 −1 分，小 T 还能抽签吗？**

第一课从这里开始。后面你会给一只偷鱼的猫装上注意力掩码，把《西游记》里的「行者」合成一个词，最后在 NumPy 里跑通 SmolLM2-135M-Instruct。两卷 33 课都配有可操作的实验、Python 示例回放和换场景的小测。原有面试讲义、手写实现和五类作业也都保留了。

## 打开互动课堂

[打开网页版](https://yuanyuanma03.github.io/handrolled-llm/)即可开始，无需安装。下次用同一浏览器打开，会回到上次学习的课程。离线使用时，解压上方的下载包，双击 `手撕LLM.html`。

- **从第 1 课开始**。拖动分数，观察概率，试试两种分配规则。下方可以给所有分数加 1000，再想办法修复溢出。
- **按兴趣选课**。在学习地图上选问题，或在目录里搜课号和关键词。第 06 课能挡住未来的词，第 14 课能抽签 1000 次，第 24 课可以找出继续训练反而退步的那一步。
- **从实验走到代码**。动手实验由浏览器按当前输入实时计算。Python 回放展示固定示例实际执行时发生变化的变量和输出，可以逐步查看、复制代码或下载整课 Notebook。网页不执行任意 Python，也不下载模型权重。
- **验证自己能不能迁移**。完成实验目标并答对随堂挑战，就会点亮这一课。可以随时换课，重置实验保留通关记录。笔记、收藏和进度只保存在当前浏览器，清除站点数据会丢失记录。不同本机地址及离线文件的存储互相独立。

## 从源码启动与构建

本机开发推荐使用 Node.js 24 和 npm。在仓库根目录运行 `npm ci` 和 `npm run dev`，打开终端显示的本机地址。

```bash
npm run offline   # 生成 offline/手撕LLM.html，可单独复制到另一台电脑
npm run build     # 生成 dist/，可挂载在静态网站的子目录
npm run preview   # 在本机预览 dist/
npm test          # 检查实验、数值、进度、回放、讲义与 Notebook 对应关系
```

网页的实验、讲义、公式字体、回放和 Notebook 下载都可以离线使用。外部文献链接需要联网。完成网页练习只说明通过了对应的小实验和小测，完整训练与真实模型推理请在下方的 Notebook 中运行。

## 课程目录（两卷 33 课）

### 第一卷:零件与组装(01–21)

| # | 课程 | 实验与资料 |
|---|---|---|
| 01 | Softmax | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/01) · [讲义](01-softmax.md) · [ipynb](01-softmax.ipynb) |
| 02 | 向量 / 矩阵 | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/02) · [讲义](02-vectors.md) · [ipynb](02-vectors.ipynb) |
| 03 | 点积 | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/03) · [讲义](03-dot-product.md) · [ipynb](03-dot-product.ipynb) |
| 04 | Cosine Similarity | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/04) · [讲义](04-cosine.md) · [ipynb](04-cosine.ipynb) |
| 05 | Attention(一般形式) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/05) · [讲义](05-attention.md) · [ipynb](05-attention.ipynb) |
| 06 | Self-Attention 手撕 | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/06) · [讲义](06-self-attention.md) · [ipynb](06-self-attention.ipynb) |
| 07 | Multi-Head Attention | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/07) · [讲义](07-multi-head.md) · [ipynb](07-multi-head.ipynb) |
| 08 | LayerNorm | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/08) · [讲义](08-layernorm.md) · [ipynb](08-layernorm.ipynb) |
| 09 | Transformer Block | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/09) · [讲义](09-transformer-block.md) · [ipynb](09-transformer-block.ipynb) |
| 10 | MLP / FFN | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/10) · [讲义](10-ffn.md) · [ipynb](10-ffn.ipynb) |
| 11 | Cross Entropy | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/11) · [讲义](11-cross-entropy.md) · [ipynb](11-cross-entropy.ipynb) |
| 12 | Backpropagation | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/12) · [讲义](12-backprop.md) · [ipynb](12-backprop.ipynb) |
| 13 | SGD / Adam | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/13) · [讲义](13-optimizer.md) · [ipynb](13-optimizer.ipynb) |
| 14 | Token Sampling | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/14) · [讲义](14-sampling.md) · [ipynb](14-sampling.ipynb) |
| 15 | Temperature | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/15) · [讲义](15-temperature.md) · [ipynb](15-temperature.ipynb) |
| 16 | Top-K | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/16) · [讲义](16-top-k.md) · [ipynb](16-top-k.ipynb) |
| 17 | Top-P | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/17) · [讲义](17-top-p.md) · [ipynb](17-top-p.ipynb) |
| 18 | KV Cache | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/18) · [讲义](18-kv-cache.md) · [ipynb](18-kv-cache.ipynb) |
| 19 | RoPE | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/19) · [讲义](19-rope.md) · [ipynb](19-rope.ipynb) |
| 20 | Mini Transformer(总装) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/20) · [讲义](20-mini-gpt.md) · [ipynb](20-mini-gpt.ipynb) |
| 21 | 案例:解剖真实大模型(Qwen3-4B 实测 + DeepSeek-R1 对照) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/21) · [讲义](21-real-llm-anatomy.md) · [ipynb](21-real-llm-anatomy.ipynb) |

### 第二卷:训练篇 II + 推理工程(22–33)

| # | 课程 | 实验与资料 |
|---|---|---|
| 22 | BPE 分词器手撕(《西游记》自训词表 + Qwen 对照) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/22) · [讲义](22-bpe.md) · [ipynb](22-bpe.ipynb) |
| 23 | Mini-GPT 反向传播手撕(33,792 坐标数值验收) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/23) · [讲义](23-backward.md) · [ipynb](23-backward.ipynb) |
| 24 | 训练循环:真训《西游记》(val 8.76 → 5.33) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/24) · [讲义](24-train-loop.md) · [ipynb](24-train-loop.ipynb) |
| 25 | SFT:教模型听指令(0/50 → 50/50 + 灾难性遗忘) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/25) · [讲义](25-sft.md) · [ipynb](25-sft.ipynb) |
| 26 | LoRA:低秩补丁(1.70% 参数 + merge) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/26) · [讲义](26-lora.md) · [ipynb](26-lora.ipynb) |
| 27 | DPO:偏好直接优化(闭式解 + 符号战争) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/27) · [讲义](27-dpo.md) · [ipynb](27-dpo.ipynb) |
| 28 | GRPO:组内基线强化学习(训练篇终章) | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/28) · [讲义](28-grpo.md) · [ipynb](28-grpo.ipynb) |
| 29 | 连续批处理:推理服务的吞吐引擎 | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/29) · [讲义](29-continuous-batching.md) · [ipynb](29-continuous-batching.ipynb) |
| 30 | PagedAttention:像操作系统一样管理 KV | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/30) · [讲义](30-paged-attention.md) · [ipynb](30-paged-attention.ipynb) |
| 31 | 量化:真实 SmolLM2-135M 权重逐张量实测 | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/31) · [讲义](31-quantization.md) · [ipynb](31-quantization.ipynb) |
| 32 | 投机解码:小模型代笔,大模型签名 | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/32) · [讲义](32-speculative.md) · [ipynb](32-speculative.ipynb) |
| 33 | 毕业设计 II:纯 numpy 跑真模型 SmolLM2-135M | [动手实验](https://yuanyuanma03.github.io/handrolled-llm/#/lesson/33) · [讲义](33-numpy-llm.md) · [ipynb](33-numpy-llm.ipynb) |

## 在本机动手写 Python

建议从仓库根目录启动 Jupyter，便于读取语料和查阅相邻课程。

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install numpy regex opencc-python-reimplemented jupyterlab
jupyter lab .
```

- 第 22、24–29、32 课使用 [data/xiyouji.txt](data/xiyouji.txt)。单独下载 Notebook 时要保留这个相对路径。
- 第 21、22、30、31、33 课涉及本机 Hugging Face 缓存。请按对应单元修改 `HUB`、`QWEN` 或 `SNAP` 路径，准备 Qwen 或 SmolLM2 的对应文件。仓库和离线包均不含权重。
- 讲义末尾有五类作业。先用自己的话回答概念题和填空，再关掉讲义手写代码，最后做生产环境实战和拓展题。学习地图可以自由跳转，首次系统学习建议按编号推进。

## 维护互动课

推送到 `main` 后，[发布工作流](.github/workflows/pages.yml)自动运行测试，构建网页和离线包。全部通过后，GitHub Pages 会发布 `dist/` 里的内容。

实验定义和小测位于 [web/lessons](web/lessons/README.md)。讲义和 Notebook 直接取自同号的根目录文件。更新 Python 示例后，在装有 NumPy 的环境里运行 `python scripts/record.py`，再运行 `npm test`。录制脚本会实际执行仓库里的示例，只应在审阅过代码的工作区使用。回放省略没有变量变化或输出的步骤，较长数组会折叠显示。

教学设计参考了[轩辕的大模型教程](https://www.xuanyuancode.com/ai-llm)和 [Transformer Explainer](https://poloclub.github.io/transformer-explainer/)。这里沿用原课的 NumPy 主线，把问题、反例和推导做成可以自己改变条件的实验。

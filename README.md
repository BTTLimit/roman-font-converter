# 罗马数字 / 英文 / 数字 字体转换器

把文本里的数字、英文、罗马数字换成数学风格字符，直接粘进 B 站标题 / 简介就能用。单文件网页，离线可用。

## 功能

- 数字变全角、英文变数学斜体、罗马数字变等宽、字母数字混合串变等宽
- 罗马数字**按上下文判定**：Chapter / War / 人名、列表序列、中文标签（`进程 II`、`第 X 章`）都能判对
- 伪字体可来回：已经带伪字体的输入先还原成普通字符再按当前设置转换
- 四类字符分别选字体，设置存 localStorage
- 清理 B 站粘贴带来的 CRLF、行尾空格、零宽字符和多余空行

## 安装

- **在线版**：<https://bttlimit.github.io/roman-font-converter/>
- **离线**：下载 `index.html` 双击打开，不需要任何依赖。

## 使用

- 粘贴文本到左边，右边立刻出结果。
- 点「复制结果」，粘到 B 站标题 / 简介。
- 字体选择、检测模式等选项会记住；粘贴后自动全选输出，`Ctrl+C` 直接复制。

## 参与程度

| 环节 | 谁做的 |
| --- | --- |
| 需求、方向、验收 | 用户 |
| 代码实现、文档、调试 | AI（DeepSeek Harness 会话） |

代码与构建脚本全部由 AI 生成；功能取舍、B 站粘贴格式的细节、验收由你完成。

> 仓库的提交作者都是账号本人——AI 没有独立账号，所以参与程度只能这样说明，`git log` 里看不出来。

<details>
<summary>详细说明（原有内容）</summary>

把文本里的数字、英文、罗马数字换成数学风格字符，直接粘进 B 站标题 / 简介就能用。
单文件、纯前端、离线可用、不联网。

> 也常被叫作 **B 站标题字体转换器**、**花体字转换**、**特殊字体生成**、**全角数字转换**。

**在线使用**：<https://bttlimit.github.io/roman-font-converter/>

![截图](docs/screenshot.png)

## 效果

| 输入 | 输出 | 规则 |
| --- | --- | --- |
| `2024` | `𝟐𝟎𝟐𝟒` | 数字 → 全角 |
| `World War II` | `𝚆𝚘𝚛𝚕𝚍 𝚆𝚊𝚛 𝙸𝙸` | 罗马数字 → 等宽 |
| `Chapter IV` | `𝐶ℎ𝑎𝑝𝑡𝑒𝑟 𝙸𝚅` | 英文 → 数学斜体，罗马数字单独判定 |
| `v2` | `𝚟𝟸` | 字母数字混合串 → 等宽 |

## 使用

1. 打开 <https://bttlimit.github.io/roman-font-converter/>，或下载 `dist/` 里的单文件 HTML 双击打开。
2. 粘贴文本，右侧即是转换结果。
3. 点“复制”按钮，粘到 B 站。

## 特点

- **罗马数字上下文识别**：Chapter / War / 人名、列表序列、中文标签（`进程 II`、`第 X 章`）、Unicode Ⅰ–Ⅻ 都能判对，不是见字母就换。
- **伪字体可来回**：已经带伪字体的输入（`𝐵𝑒𝑡𝑡𝑒𝑟`、`𝟐𝟎𝟐𝟒`、`𝚟𝟸`）先还原成普通字符，再按当前设置重新转换。
- **四类字符分别选字体**：英文、罗马数字、数字、混合串各选各的。
- **设置会记住**：字体选择存 localStorage，可一键恢复内置默认。
- **B 站友好**：自动清掉粘贴带来的 CRLF、行尾空格、零宽字符和多余空行。
- **效率细节**：粘贴后自动全选输出（`Ctrl+C` 直接复制）；切出窗口再回来时自动全选输入（`Ctrl+V` 直接覆盖）。

## 本地开发

```bash
python build.py          # template.html + roman-core.js + ui.js → index.html + dist/
node test-core.js        # 核心识别逻辑的用例
node ui-smoke.js         # UI 逻辑冒烟（DOM 桩）
node ui-persist-smoke.js # 设置持久化冒烟
```

源码结构：

- `roman-core.js` — 纯逻辑，无 DOM 依赖，浏览器与 Node 通用（分词、罗马数字打分、字体映射、转换）。
- `ui.js` — 交互、设置持久化、剪贴板、快捷键行为。
- `template.html` — 页面结构与样式，`/*__CORE__*/`、`/*__UI__*/` 是内联占位符。
- `build.py` — 把三者拼成单文件 HTML。

## 版本

见 [CHANGELOG.md](CHANGELOG.md)；命名与升版规则见 [VERSIONING.md](VERSIONING.md)。

- 各版本的单文件下载：[Releases](https://github.com/BTTLimit/roman-font-converter/releases)

## 仓库说明

本仓库的历史是**事后重建**的：`v1.0.0` / `v1.1.0` 两个提交的源码，由当时的发行版 HTML 反解还原（`roman-core.js` / `ui.js` / `template.html`），并用 `build.py` 验证过**可字节级复现**原文件；`v1.2.0` 的源码是开发原物。之后每个版本都会是真实提交。

## 许可

[MIT](LICENSE)

</details>

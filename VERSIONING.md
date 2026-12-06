# 版本号约定

- 文件名：`roman-font-converter-vX.Y.Z.html`（放在 `dist/`）
- 软件内：右上角显示 `vX.Y.Z`
- 版本号**手动记录**在 `ui.js` 的 `APP_VERSION`，并在 `CHANGELOG.md` 追加记录；构建脚本只读取，不自动生成或递增。
- `index.html` 是 Pages 入口，内容与当前最新版本一致。

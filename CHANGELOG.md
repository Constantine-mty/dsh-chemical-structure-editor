# Changelog

## v0.1.0 — 2026-11-27

首个公开版本。First public release.

### 中文

**新增**

- 左侧栏「化学结构编辑器」面板（order 14，与 Rosalind、蛋白质工作台等科学面板并列），打开后不依赖会话。
- 手绘：点击放原子、从原子拖出化学键（方向吸附 30°、长度吸附 0.25 键长）、点击化学键切换单/双/三键；元素与键级面板作用于选区。
- 环模板：苯、环己烷、环戊烷、吡啶、萘；空白处插入、点键并环（带价键校验）、点原子成螺环。
- 编辑：选择/拖动原子、Delete 删除、⌘Z/⇧⌘Z（Ctrl+Z/Ctrl+Y）撤销重做、滚轮缩放、适应、整理二维坐标、± 形式电荷。
- 画布上方 **SMILES 栏**：粘贴 SMILES 或 V2000 molfile，按 Enter 或「生成结构」立即绘制；错误内联提示且不覆盖当前画布；成功后自动适配视图并切换到属性页。
- 属性：Hill 分子式、分子量、精确（单同位素）质量、重原子/键/环数与环大小、可旋转键、氢键给体/受体、形式电荷、价键异常高亮。
- 导出：SMILES、molfile、独立 SVG，以及一段带 SMILES 与描述符的**智能体提示词**；支持复制到剪贴板与文件下载。
- 结构库：45 个示例分子（常见小分子 19 / 药物 15 / 天然产物 11），中英双语名称与内联缩略图；可保存自己的结构（最多 60 个，删除前确认）。
- 中英双语界面（跟随宿主语言）、明暗主题自适应、鼠标与键盘操作；数据保存在浏览器 localStorage。
- 自研化学核心：SMILES 读写、V2000 molfile 读写、Kekulé 化、环感知、二维排版、描述符计算；不含第三方运行时代码。

**验证**

- `node test/core.test.mjs` 18 项、`node test/client.test.mjs` 30 项、`node test/bundle.test.mjs` 11 项全部通过。
- 45 个示例分子均通过键长与原子拥挤度校验。

**已知限制**

- 不支持立体化学与反应式；含立体信息的输入会被丢弃并提示。
- 芳香环以 Kekulé 形式绘制；桥环体系为近似绘制。
- molfile 仅支持 V2000；V3000 会给出错误提示。
- 结构只保存在浏览器本地，不会上传。

### English

**Added**

- A **Chemical structure editor** panel in the left rail (order 14, beside the science panels such as Rosalind and the Protein workbench); it opens without a session.
- Drawing: click to place an atom, drag from an atom to draw a bond (30° direction snap, 0.25-bond length snap), click a bond to cycle single/double/triple. Element and bond-order chips apply to the selection.
- Ring templates: benzene, cyclohexane, cyclopentane, pyridine and naphthalene; stamp on empty canvas, fuse onto a clicked bond (valence-checked), or attach as a spiro ring.
- Editing: select and drag atoms, Delete removes the selection, ⌘Z/⇧⌘Z (Ctrl+Z/Ctrl+Y) undo/redo, wheel zoom, fit, recalculate the 2D layout, and ± formal-charge chips.
- A **SMILES bar** above the canvas: paste SMILES or a V2000 molfile, press Enter or **Build structure** to draw it; errors show inline and keep the current drawing; a successful build fits the view and opens the Properties tab.
- Properties: Hill formula, molecular weight, exact (monoisotopic) mass, heavy atoms/bonds/rings and ring sizes, rotatable bonds, H-bond donors/acceptors, formal charge, and valence warnings.
- Export: SMILES, molfile, a standalone SVG, and an **agent prompt** carrying the SMILES and descriptors; copy to clipboard or download files.
- Library: 45 example molecules (19 common molecules, 15 drugs, 11 natural products) with bilingual names and inline thumbnails; save your own structures (up to 60, with confirmation before deletion).
- Chinese/English UI following the host locale, light/dark theming, mouse and keyboard operation; data stays in browser localStorage.
- A self-contained chemistry core: SMILES and V2000 molfile readers/writers, Kekulization, ring perception, 2D layout and descriptor calculation; no third-party runtime code.

**Verification**

- `node test/core.test.mjs` 18, `node test/client.test.mjs` 30 and `node test/bundle.test.mjs` 11 checks pass.
- All 45 example molecules pass bond-length and crowding checks.

**Known limitations**

- Stereochemistry and reactions are not modelled; stereo input is dropped with a visible warning.
- Aromatic rings are drawn in Kekulé form; bridged systems are approximate.
- Molfile support is V2000 only; V3000 is rejected with a message.
- Structures stay in the browser and are never uploaded.

### Install

```sh
git clone https://github.com/Constantine-mty/dsh-chemical-structure-editor.git
```

Then in DSH open **Plugins → Add plugin** and pick the directory. The built `client.js` is in the repository; no build step is needed. Tested with DSH 0.2.2-rc.5 on macOS (desktop profile).

### License

MIT — see [LICENSE](LICENSE).

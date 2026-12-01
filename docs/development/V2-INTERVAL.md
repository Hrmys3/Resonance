# Milestones B–C：MusicalObject 与空间音程原型

## 运行

运行 `npm run dev`，访问终端地址下的 `/interval.html`。

点击“开始聆听”后，点击晶体或“重听两个音”听两个音同时发声。上下拖动右侧晶体，在 C4–C5 之间按半音移动；↑ / ↓ 同样可以调整。空白处拖动旋转视角，滚轮缩放。

## 实现

- `src/entities/MusicalObject.ts`：适配现有 Entity，统一 MIDI、空间位置、播放、悬停与动画更新；可用于现有晶体和植物视觉组件。
- `src/audio/AudioManager.ts`：新增 MIDI `playNote`，复用原有混响、空间定位、限幅和声部清理；教学原型启动时关闭环境 Drone，便于比较音程。
- `src/interval.ts`：独立双晶体原型。C4 为固定根音，另一音每升高一个半音增加 0.45 世界单位高度。拖动时根据摄像机投影计算每半音像素距离，并同步声音、连接颜色、粒子与文字。
- `src/interval.css`、`interval.html`：上下文说明与入口。
- `vite.config.ts`：生产构建包含原版世界与空间音程两个入口。
- `tests/audio.test.mjs`：新增 Eb/E 准确频率及无 Drone 启动测试。
- `scripts/interval-check.mjs`：真实指针拖动、M3/m3/P5、拾取、静音、控制台与短时帧率检查。

## 验证

21 项单元测试通过；完整 TypeScript 检查及生产构建通过。

Chromium 软件 WebGL 验证通过，无运行或 Shader 错误；1000×750 下 30 帧短时采样约 61 FPS，不代表所有硬件性能。实际截图为 `artifacts/screenshots/interval-preview.png`。

本轮新增及修改的代码通过四空格格式检查。全项目格式检查另报告已有 README 表格格式问题。

## 当前边界

本轮完成双晶体原型，尚未加入 Harmony Builder、教学课程、挑战和成长系统。现有 Entity 世界通过适配器具备接入 MusicalObject 的路径，尚未整体迁移到 MIDI。

界面为可运行的体验原型；自动指针测试和截图检查不等同于用户理解度评估。需要人工比较不同视角、聆听 m3/M3/P5，并判断高度与连接是否帮助理解，再进入三和弦原型。

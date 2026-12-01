# Milestone H：完整 Vertical Slice

运行 `npm run dev`，访问 `/experience.html`。

## 体验流程

小岛探索 → 触碰晶体发现声音 → 音程教学 M3/P5/m3 → 三和弦教学 Major/Minor → 原场景开始构建挑战 → 纯五度与 C Major 成功 → 光桥连接新岛 → 继续探索与演奏。

整个流程使用同一画布、摄像机、实体与 AudioManager。教学完成后的“试试构建挑战”切换场景内的交互状态，无页面跳转。挑战成功后土地在约 4 秒内生长。重新开始会清除学习、挑战和成长记录并恢复小岛、晶体与镜头。

## 变更

- `experience.html`、`vite.config.ts`：完整体验入口及生产构建。
- `src/harmony.ts`：统一教学和挑战阶段、原场景过渡、成长收尾提示、完整重置。
- `scripts/experience-check.mjs`：从首次发现到新区域形成的完整浏览器验收，并检查画布身份保持不变。

## 当前边界

该切片覆盖 V2 的 Explore → Learn → Challenge → Grow。大调音阶、级数和弦、和弦进行、完整星球与自由创作仍属于后续阶段。

5–10 分钟的首次体验目标需要真实用户试听并记录理解过程；自动化流程时长不能代表教学效果。完成记录继续使用浏览器 localStorage，刷新后可从已完成课程继续练习。

## 验证结果

31 项逻辑测试、完整 TypeScript 检查和生产构建通过。本轮修改保持四空格缩进。

浏览器通过完整首次体验流程、错误重试、同一画布保持、成长完成和整体重置，无控制台或 Shader 错误。已查看实际完成画面 `artifacts/screenshots/experience-preview.png`。1100×800 软件 WebGL 的 30 帧短时采样约 43 FPS；真实设备帧率和首次用户理解度仍需人工验收。

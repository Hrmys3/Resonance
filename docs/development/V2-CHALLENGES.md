# Milestone F：空间构建挑战

运行 `npm run dev`，打开 `/challenge.html`。完成两门课程后，教学页也提供挑战入口。

- 纯五度：固定 C4，拖动中央晶体到 G4，点击“验证结构”。
- C Major：点击选择三个晶体，拖动或用方向键调整到 C、E、G。候选音为 C、D、Eb、E、F、G、A。
- “听目标”播放目标结构；“重听和弦”播放当前结构。错误时保留尝试并给予重试提示，成功时播放共鸣与粒子反馈。
- “重新挑战”清除挑战完成记录并回到纯五度。

## 变更

`src/challenges/ChallengeSystem.ts` 提供开始、判定、提交、成功与重置；通过 MusicTheory 识别音程和和弦。`src/harmony.ts` 接入场景选择、拖动、反馈和完成记录。`challenge.html` 与 Vite 配置提供独立生产入口。

`tests/challenge.test.mjs` 验证正确、错误、开始、完成、重置、八度等价和非法输入。`scripts/challenge-check.mjs` 验证浏览器中的完整挑战流程。

## 验证

28 项逻辑测试通过。完整类型检查及生产构建通过；本轮源码统一四空格。

浏览器已验证两种挑战的错误重试、正确提交、晶体选择、目标重听、完成记录与重置，无控制台或 Shader 错误。已查看 `artifacts/screenshots/challenge-preview.png`。1100×800 软件 WebGL 的 30 帧短时采样约 41 FPS。

## 边界

完成记录保存于 localStorage，刷新后可以重新练习。当前为独立挑战原型，土地成长属于下一里程碑。真实用户能否在 30 秒至 2 分钟内完成、以及听感和理解度仍需人工体验。

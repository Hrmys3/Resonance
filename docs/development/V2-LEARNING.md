# Milestone E：两门三维交互课程

运行 `npm run dev`，访问终端地址下的 `/learn.html`。

## 流程

触碰晶体发现声音 → 点击 C4 建立参照 → 移动到 E4 学习大三度 → 升到 G4 学习纯五度 → 降到 Eb4 比较小三度 → 连接第三个音 → 聆听 C Major → 移动三音形成 C Minor → 回到 C Major 比较。

提示随交互推进。重听、移动到其他音高都可自由实验，不会惩罚或清除学习记录。完成课程后继续留在同一三维场景。

## 代码变更

- `src/learning/LearningSystem.ts`：数据驱动的两门课程、步骤事件判定、概念解锁、localStorage 完成记录与重置。
- `src/harmony.ts`：共享三维原型增加教学模式；初始两音，完成音程操作后第三颗晶体渐长显现。课程进度独立于 ResonanceSystem。
- `learn.html`、`vite.config.ts`：教学入口及生产打包配置。
- `tests/learning.test.mjs`、`package.json`：加入课程推进、错误操作、恢复、重置及存储异常测试。
- `scripts/learning-check.mjs`：浏览器完整教学流程与控制台检查。

## 范围

本阶段只实现 Intervals Lesson 与 Triads Lesson。练习操作用于引导理解；独立挑战判定和地形成长属于后续 Milestone F/G。

已完成课程会保留，尚未完成课程刷新后从该课程开头重新开始。三音比较仍限定 E4/Eb4。真实用户的听感和理解度需要人工体验评估。

## 验证记录

25 项逻辑测试、完整类型检查、生产构建与本轮文件四空格格式检查通过。浏览器执行发现晶体、两门课程、刷新恢复与重置流程，无控制台或 Shader 错误。`artifacts/screenshots/learning-preview.png` 为实际完成画面，已检查标签与空间结构。

1100×800 软件 WebGL 的 30 帧短时采样约 35 FPS；该数据不是实际设备性能保证。独立 Harmony Builder 也进行回归检查。

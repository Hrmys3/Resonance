# V2 架构检查与 Milestone A

## 已有架构与复用

| 模块               | 当前实现                                                  | V2 处理                                             |
| ------------------ | --------------------------------------------------------- | --------------------------------------------------- |
| AudioManager       | 单 AudioContext、空间定位、合成器、混响、限幅、生成式声部 | 保留音频图，新增 MIDI 播放与 AudioContext 时钟调度  |
| Entity             | 四类程序化对象、材质、弹簧形变、状态                      | 复用视觉组件，以 MusicalObject 关联 MIDI 音符与交互 |
| InteractionManager | Entity 专用射线拾取、拖动、键盘                           | 将音高拖动映射改为半音与世界高度，保留轨道操作      |
| ResonanceSystem    | 点击积累、持久化、最终事件状态                            | 与学习进度解耦；不得作为课程解锁条件                |
| Environment        | 完整球体、实例化装饰、粒子与最终事件                      | 星球不可作为 V2 初始场景；后续拆为渐进地块          |
| main               | 世界创建、UI、交互与音频编排                              | 原型独立接入，先避免大规模重构                      |

## 冲突

- 五声音阶索引无法表达 Eb，教学必须使用准确 MIDI 音高。
- 初始完整星球与小岛起点冲突。
- 共鸣值控制结局与学习进度控制成长冲突。
- 当前拖动影响音阶偏移与形变，但没有可见的空间音程关系。
- 当前没有和弦识别、连接结构、上下文教学和挑战判定。

## 缺失模块

MusicalObject、Spatial Interval、HarmonyBuilder、LearningSystem、ChallengeSystem、WorldGrowthSystem、Musical Path。

## 本里程碑变更

- `src/music/MusicTheory.ts`：MIDI 校验、音名转换、频率、音程、三和弦、大调音阶及基础和弦进行。
- `tests/music.test.mjs`：全 MIDI 音名往返、等音、音程、转位、八度等价、重复根音、非三和弦、音阶与进行测试。
- `package.json`：将乐理测试加入默认测试命令。

## 验证与剩余事项

20 项逻辑测试通过；TypeScript 和 Vite 构建通过；四空格格式检查通过。

当前仍是 Milestone A，尚未实现 MusicalObject、空间音程或 Harmony Builder 原型。此里程碑不改变视觉交互，不能据此宣称三维教学体验已得到验证。实际设备 FPS、人工交互和听感需在原型阶段记录。

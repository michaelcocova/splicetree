# @splicetree/plugin-lazy-load

## 3.1.1

### Patch Changes

- Core/Adapter/Lazy-Load/DnD：稳定性修复与小幅改进
  - DnD：为 `draggable/sortable/nestable` 增加函数/异步判定；在悬停与释放阶段严格校验并在不允许时隐藏 ghost；增加去抖与离开清理以消除偶发 ghost 闪烁
  - Adapter-Vue：抽取数据同步工具；字段变更走 `updateOriginal` 合并，结构变更再 `syncData`
  - Core：节点扩展应用于追加节点；补充若干示例与文档更新
  - Lazy-Load：覆盖 `syncData`，在重建后恢复已加载子树与覆盖

## 3.1.0

### Minor Changes

- Lazy-Load 插件：
  - 覆盖 `syncData`，在重建后恢复此前已懒加载的子树并重新应用覆盖方法与事件派发（`lazyload`）
  - 追加子节点后，新节点的覆盖方法与实例能力保持一致（与核心的 `extendNode` 自动应用配合）

## 3.0.2

## 3.0.1

## 3.0.0

## 2.0.0

## 1.1.0

### Minor Changes

- 为懒加载插件新增“加载中”状态与渲染联动：
  - 新增 `loadingKeys: Set<string>` 与 `isLoading(id)` 实例方法；节点新增 `isLoading()`。
  - 在 `load(id)` 开始/结束时派发 `visibility` 事件，触发适配层刷新，便于 UI 立刻显示 Loading。
  - 文档示例在加载中禁用展开按钮，并以旋转图标显示 Loading。

  此为向后兼容更新；如需在加载中禁止交互，请在 UI 侧判断 `item.isLoading()`。

## 1.0.0

## 0.3.0

## 0.2.0

## 0.1.1

### Patch Changes

- fix: republish plugin-lazy-load after partial release failure

## 0.1.0

## 0.0.1

### Patch Changes

- chore: 搭建 SpliceTree 框架基础架构与工程体系

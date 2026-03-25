# @splicetree/adapter-vue

## 3.1.1

### Patch Changes

- Core/Adapter/Lazy-Load/DnD：稳定性修复与小幅改进
  - DnD：为 `draggable/sortable/nestable` 增加函数/异步判定；在悬停与释放阶段严格校验并在不允许时隐藏 ghost；增加去抖与离开清理以消除偶发 ghost 闪烁
  - Adapter-Vue：抽取数据同步工具；字段变更走 `updateOriginal` 合并，结构变更再 `syncData`
  - Core：节点扩展应用于追加节点；补充若干示例与文档更新
  - Lazy-Load：覆盖 `syncData`，在重建后恢复已加载子树与覆盖

## 3.1.0

### Minor Changes

- Vue 适配器：
  - 优化数据同步策略：仅在“结构性变更”（新增/删除节点或父级变化）时调用 `syncData`，字段级变更通过 `updateOriginal` 合并，避免重建导致展开/懒加载状态丢失
  - 提取同步逻辑到 `src/utils.ts`（`isStructuralChange`、`applyFieldPatches`），提升可读性与可维护性
  - 继续支持 `expandedKeys` 响应式展开（保持路径可见）

## 3.0.2

### Patch Changes

- 核心：
  - 新增实例方法 `remove(ids)`，从本地缓存移除指定节点及其子孙，维护 `roots/childrenCache/parentCache/map` 与 `expandedKeys` 并刷新可见列表
  - 插件上下文新增可访问的内部缓存字段：`roots`、`map`、`parentCache`、`childrenCache`，便于编写自定义插件

  Vue 适配器：
  - 新增选项 `expandedKeys`（`Ref/ComputedRef/WritableComputedRef<string | string[]>`），自动展开目标 id 及其父链；在值变化与 `syncData` 后重新应用

  文档：
  - 更新核心与适配器文档，增加示例与说明

## 3.0.1

### Patch Changes

- 为 Vue 适配器新增 `expandedKeys` 选项（支持 `Ref/ComputedRef/WritableComputedRef<string | string[]>`），可按给定 id（或列表）及其父链自动展开；在值变更与 `syncData` 后会重新应用。同时更新文档说明。

## 3.0.0

## 2.0.0

### Minor Changes

- Vue 适配器增强：暴露 `selectedKeys` 为响应式 `ShallowRef<string[]>`，并保留原始 `Set` 于 `selectedKeysSet`。
  - 监听核心的 `visibility` 事件，同步 `items` 与 `selectedKeys`。
  - 无需在应用层手动订阅事件更新选择集合。
  - 向后兼容：原有插件的 `selectedKeys: Set<string>` 仍可通过 `selectedKeysSet` 访问。

## 1.1.0

## 1.0.0

## 0.3.0

## 0.2.0

### Patch Changes

- ### @splicetree/adapter-vue
  - 在构建产物中将 `@splicetree/core` 标记为 external，避免被打包进适配器产物
  - 当传入 `Ref` 数据源时，使用 core 的 `syncData(next)` 同步更新，避免重建实例导致插件交互失效

## 0.1.1

## 0.1.0

## 0.0.1

### Patch Changes

- chore: 搭建 SpliceTree 框架基础架构与工程体系

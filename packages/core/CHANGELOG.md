# @splicetree/core

## 3.1.0

### Minor Changes

- Core：
  - 新增实例方法 `updateOriginal(id, patch)`：安全更新原始数据；父级变更自动转为 `moveNode` 处理，禁止直接修改主键
  - `appendChildren` 后为新节点自动应用所有已启用插件的 `extendNode`，确保新增节点具备完整方法集合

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

## 3.0.0

## 2.0.0

## 1.1.0

## 1.0.0

### Minor Changes

- 添加配置项 `autoExpandParent`：当开启时，`configuration.defaultExpanded` 中的每个节点将递归展开其所有父节点（祖先链）。例如：`defaultExpanded: ['strawberry-cream']` 与 `autoExpandParent: true` 将最终展开 `['berries', 'strawberry', 'strawberry-cream']`。

## 0.3.0

## 0.2.0

### Minor Changes

- ### @splicetree/core
  - 新增 `syncData(next)`：同步数据源并刷新内部缓存与节点扩展
  - 核心配置聚合到 `options.configuration`

## 0.1.1

## 0.1.0

## 0.0.1

### Patch Changes

- chore: 搭建 SpliceTree 框架基础架构与工程体系

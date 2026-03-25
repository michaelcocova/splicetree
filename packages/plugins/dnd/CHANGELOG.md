# @splicetree/plugin-dnd

## 3.1.1

### Patch Changes

- Core/Adapter/Lazy-Load/DnD：稳定性修复与小幅改进
  - DnD：为 `draggable/sortable/nestable` 增加函数/异步判定；在悬停与释放阶段严格校验并在不允许时隐藏 ghost；增加去抖与离开清理以消除偶发 ghost 闪烁
  - Adapter-Vue：抽取数据同步工具；字段变更走 `updateOriginal` 合并，结构变更再 `syncData`
  - Core：节点扩展应用于追加节点；补充若干示例与文档更新
  - Lazy-Load：覆盖 `syncData`，在重建后恢复已加载子树与覆盖

## 3.1.0

## 3.0.2

## 3.0.1

## 3.0.0

### Major Changes

- 拖拽插件（dnd）交互与事件重构：
  - 支持在容器“外部顶部/外部底部”释放也触发移动：新增 containerProps，用于绑定到列表容器；顶部释放移动到顶级 index=0、底部释放移动到顶级末尾
  - 将 move 事件负载重构为：{ index, parent, oldIndex, oldParent, node, event }，便于直接按索引/父节点进行写回与业务处理（破坏性变更）
  - 在 dragend 增加回退逻辑：容器外释放也会执行移动并清理状态；ghost 先隐藏再移动，降低延迟感知
  - 支持“上部分包含上外部、下部分包含下外部”：节点 dragleave 根据指针越界方向归并为 BEFORE/AFTER，一致化落点判定

  迁移指南：
  - 监听 move 事件的代码需改用新的负载字段；例如在 autoUpdateParent=false 时按 { node, parent, index } 执行 moveNode 写回
  - 若需要顶级外部释放行为，请在顶级列表容器上绑定 containerProps()

## 2.0.0

### Minor Changes

- 拖拽插件增强：
  - 新增 `configuration.dnd.handle`：仅在指定句柄元素上允许拖拽（如 `.handle`）；未设置时整个节点可拖拽
  - 新增 `configuration.dnd.color`：统一占位（ghost）颜色配置

## 1.1.0

## 1.0.0

## 0.3.0

### Minor Changes

- 多节点拖拽增强：
  - 当拖拽源节点属于当前选择集合时，启用“组拖拽”，保持被选节点的相对顺序。
  - 悬停与释放阶段同时校验整组节点的 draggable / nestable / sortable 规则；任一节点不满足则整组操作禁用。
  - 防止将节点拖入自身或其后代，确保结构合法性。
  - 在 AFTER 场景按逆序处理，被选节点相对顺序保持正确。

  影响与迁移：
  - 若需要为部分节点放开“入内/前后排序”，请在 v-bind 拖拽行为中设置 nestable / sortable。

## 0.2.0

## 0.1.1

### Patch Changes

- fix: republish plugin-dnd after partial release failure

## 0.1.0

## 0.0.1

### Patch Changes

- chore: 搭建 SpliceTree 框架基础架构与工程体系

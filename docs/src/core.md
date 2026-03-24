# 核心（@splicetree/core）

## 安装

`pnpm add @splicetree/core`

## 使用

```ts
import { createSpliceTree } from '@splicetree/core'

const data = [
  { id: 'a' },
  { id: 'b', parent: 'a' },
]

const tree = createSpliceTree(data, {
  configuration: {
    keyField: 'id',
    parentField: 'parent',
    defaultExpanded: ['a'],
  },
})

for (const node of tree.items()) {
  console.log(node.id, node.level)
}
```

## 示例

### 基本用法

<demo vue="./examples/core/BasicTree.vue" />

### 展开指定节点

<demo vue="./examples/core/DefaultExpanded.vue" />

::: tip 在 Vue 适配器中动态控制展开
如果你在使用 `@splicetree/adapter-vue`，可以通过适配器选项 `expandedKeys` 响应式地控制展开的节点（支持 `string` 或 `string[]`，以及 `Ref/ComputedRef/WritableComputedRef`）。适配器会自动展开这些节点及其父链、并在值变化与 `syncData` 后重新应用。详见“Vue 3 适配”文档。
:::

### 默认展开所有节点

<demo vue="./examples/core/DefaultExpandedAll.vue" />

### 展开指定层级

<demo vue="./examples/core/ExpandedLevel.vue" />

### 默认展开所有层级

<demo vue="./examples/core/ExpandedAllLevel.vue" />

::: tip 从上面示例可以看到 默认展开所有层级 支持 2 种方式

- `configuration.defaultExpanded: true`
- `configuration.defaultExpandedLevel: 'deepest'`

:::

### 展开/收起所有节点

<demo vue="./examples/core/ToggleExpandedAll.vue" />

### 本地移除节点（不拉全量）

<demo vue="./examples/core/RemoveNodes.vue" />

### 自定义插件：临时隐藏（基于内部缓存）

<demo vue="./examples/core/LocalPrunePlugin.vue" />

### 更新原始数据（安全方式）

```ts
// 更新非结构字段（例如描述）
tree.updateOriginal('a', { description: 'New desc' })
// 或在节点上调用语法糖
const n = tree.getNode('a')
n?.updateOriginal({ description: 'New desc' })
// 变更父级将自动转为 moveNode 处理
tree.updateOriginal('a', { parent: 'b' })
// 不支持直接修改主键字段（id）；如需重命名请使用 syncData 或提供专门 API
```

### 自定义 `Key` 字段

<demo vue="./examples/core/CustomKeyField.vue" />

### 自定义 `Parent` 字段

<demo vue="./examples/core/CustomParentField.vue" />

## Api

### 参数

| 参数                                 | 类型                  | 默认值      | 说明                                    |
| ------------------------------------ | --------------------- | ----------- | --------------------------------------- |
| `plugins`                            | `SpliceTreePlugin[]`  | `[]`        | 插件列表                                |
| `configuration.keyField`             | `string`              | `'id'`      | 作为节点唯一键的字段名                  |
| `configuration.parentField`          | `string`              | `'parent'`  | 作为父引用的字段名                      |
| `configuration.defaultExpanded`      | `true \| string[]`    | `[]`        | 初始展开：`true` 展开全部或指定 ID 列表 |
| `configuration.defaultExpandedLevel` | `number \| 'deepest'` | `undefined` | 初始展开层级：数字或 `'deepest'`        |

::: danger 默认展开的优先级与规则

- 当 `configuration.defaultExpanded === true`：忽略 `configuration.defaultExpandedLevel`，直接展开全部
- 当 `configuration.defaultExpanded` 为 `string[]`：
  - 展开这些 ID 对应节点
  - 若同时提供 `configuration.defaultExpandedLevel`：`'deepest'` 则展开全部；数字则按层级追加展开
- 当未提供 `configuration.defaultExpanded`：使用 `configuration.defaultExpandedLevel`（`'deepest'` 展开全部，数字按层级展开）

:::

### 实例方法

| 名称                                   | 参数                                                              | 说明                               |
| -------------------------------------- | ----------------------------------------------------------------- | ---------------------------------- |
| `items()`                              | -                                                                 | 返回当前可见节点序列               |
| `getNode(id)`                          | `id: string`                                                      | 通过 id 获取节点                   |
| `events`                               | -                                                                 | 事件总线（`on/emit`）              |
| `expandedKeys()`                       | -                                                                 | 获取已展开的节点集合（数组）       |
| `isExpanded(id)`                       | `id: string`                                                      | 判断节点是否展开                   |
| `expand(ids)`                          | `ids: string \| string[]`                                         | 展开单个或多个节点                 |
| `collapse(ids)`                        | `ids: string \| string[]`                                         | 收起单个或多个节点                 |
| `toggleExpand(ids)`                    | `ids: string \| string[]`                                         | 切换单个或多个节点的展开状态       |
| `remove(ids)`                          | `ids: string \| string[]`                                         | 移除节点及其子孙并刷新可见列表     |
| `updateOriginal(id, patch)`            | `id: string; patch: Partial<T>`                                   | 更新原始数据；不支持直接改主键     |
| `expandAll()`                          | -                                                                 | 展开全部节点                       |
| `collapseAll()`                        | -                                                                 | 收起全部节点                       |
| `toggleExpandAll()`                    | -                                                                 | 切换“全部展开/全部收起”            |
| `appendChildren(parentId, children)`   | `parentId: string \| undefined; children: T[]`                    | 追加子节点                         |
| `moveNode(id, newParentId, beforeId?)` | `id: string; newParentId: string \| undefined; beforeId?: string` | 移动节点到新父级并可指定插入位置   |
| `syncData(next)`                       | `next: T[]`                                                       | 同步数据源并刷新内部缓存与节点扩展 |

### 节点属性

| 名称       | 说明              |
| ---------- | ----------------- |
| `id`       | 节点唯一标识      |
| `original` | 原始数据          |
| `level`    | 层级（从 0 开始） |

### 节点方法

| 名称           | 参数 | 说明           |
| -------------- | ---- | -------------- |
| `isExpanded`   | -    | 是否展开       |
| `hasChildren`  | -    | 是否有子节点   |
| `getParent`    | -    | 获取父节点     |
| `getChildren`  | -    | 获取子节点数组 |
| `toggleExpand` | -    | 切换展开状态   |

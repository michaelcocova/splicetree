import type {
  SpliceTreeData,
  SpliceTreeInstance,
  SpliceTreePluginContext,
  UseSpliceTreeOptions,
} from './types'
import type { NodeContext } from './utils/node'
import { createEmitter } from './emitter'
import { buildTree } from './impl'
import { createReactive, initDefaultExpansion } from './utils'
import { appendChildren as appendChildrenUtil, computeVisibleItems, moveNode as moveNodeUtil, removeNodes as removeNodesUtil } from './utils/node'

/**
 * 创建 SpliceTree 树实例
 * - 构建缓存结构
 * - 暴露操作方法（展开/收起/追加/移动）
 * - 提供插件扩展点（setup/extendNode）
 */
export function createSpliceTree<T extends SpliceTreeData = SpliceTreeData>(
  data: T[],
  options: UseSpliceTreeOptions<T> = {},
): SpliceTreeInstance<T> {
  let pluginCtx: SpliceTreePluginContext<T>
  const cfg = options.configuration ?? {}
  const keyField = cfg.keyField ?? 'id'
  const parentField = cfg.parentField ?? 'parent'
  const defaultExpanded = cfg.defaultExpanded
  const defaultExpandedLevel = cfg.defaultExpandedLevel
  const autoExpandParent = cfg.autoExpandParent
  const events = createEmitter()
  const expandedKeys = createReactive(new Set<string>(), (payload) => {
    events.emit({ name: 'visibility', keys: Array.from(payload.target) })
  })

  let { roots, map, parentCache, childrenCache } = buildTree<T>(data, keyField, parentField, expandedKeys)

  initDefaultExpansion<T>(map, expandedKeys, defaultExpanded, defaultExpandedLevel, autoExpandParent)

  const emitVisibility = () => {
    events.emit({ name: 'visibility', keys: Array.from(expandedKeys) })
  }

  const tree: SpliceTreeInstance<T> = {
    data,
    options,
    items: () => computeVisibleItems<T>(roots),
    getNode: (id: string) => map.get(id),
    events,
    expandedKeys: () => Array.from(expandedKeys),
    isExpanded: (id: string) => (expandedKeys).has(id),
    expand(ids: string | string[]) {
      const list = Array.isArray(ids) ? ids : [ids]
      for (const id of list) {
        if (!(expandedKeys).has(id)) {
          (expandedKeys).add(id)
        }
      }
      emitVisibility()
    },
    collapse(ids: string | string[]) {
      const list = Array.isArray(ids) ? ids : [ids]
      for (const id of list) {
        if ((expandedKeys).has(id)) {
          (expandedKeys).delete(id)
        }
      }
      emitVisibility()
    },
    toggleExpand(ids: string | string[]) {
      const list = Array.isArray(ids) ? ids : [ids]
      const toExpand: string[] = []
      const toCollapse: string[] = []
      for (const id of list) {
        if (tree.isExpanded(id)) {
          toCollapse.push(id)
        } else {
          toExpand.push(id)
        }
      }
      if (toExpand.length) {
        tree.expand(toExpand)
      }
      if (toCollapse.length) {
        tree.collapse(toCollapse)
      }
    },
    expandAll() {
      for (const id of map.keys()) {
        expandedKeys.add(id)
      }
      emitVisibility()
    },
    collapseAll() {
      expandedKeys.clear()
      emitVisibility()
    },
    toggleExpandAll() {
      if (expandedKeys.size > 0) {
        tree.collapseAll()
      } else {
        tree.expandAll()
      }
    },
    appendChildren(parentId: string | undefined, children: T[]) {
      const ctx: NodeContext<T> = {
        map,
        tree,
        roots,
        keyField,
        parentCache,
        childrenCache,
        expandedKeys,
        notify: () => {
          applyNodeExtensions()
          emitVisibility()
        },
      }
      appendChildrenUtil<T>(ctx, parentId, children)
    },
    moveNode(id: string, newParentId: string | undefined, beforeId?: string) {
      const ctx: NodeContext<T> = {
        map,
        tree,
        roots,
        keyField,
        parentCache,
        childrenCache,
        expandedKeys,
        notify: emitVisibility,
      }
      moveNodeUtil<T>(ctx, id, newParentId, beforeId)
    },
    remove(ids: string | string[]) {
      const ctx: NodeContext<T> = {
        map,
        tree,
        roots,
        keyField,
        parentCache,
        childrenCache,
        expandedKeys,
        notify: emitVisibility,
      }
      removeNodesUtil<T>(ctx, ids)
    },
    updateOriginal(id: string, patch: Partial<T>) {
      const node = map.get(id)
      if (!node) {
        return false
      }
      const hasKeyChange = Object.prototype.hasOwnProperty.call(patch, keyField)
      if (hasKeyChange) {
        return false
      }
      const hasParentChange = Object.prototype.hasOwnProperty.call(patch, parentField)
      if (hasParentChange) {
        const nextParent = (patch as any)[parentField]
        const currentParent = node.getParent()?.id
        if (nextParent !== currentParent) {
          tree.moveNode(id, nextParent as any)
        }
        // 移除结构字段，剩余字段再合并
        delete (patch as any)[parentField]
      }
      Object.assign(node.original as any, patch)
      emitVisibility()
      return true
    },
    syncData(next: T[]) {
      tree.data = next

      const built = buildTree<T>(next, keyField, parentField, expandedKeys)
      roots = built.roots
      map = built.map
      parentCache = built.parentCache
      childrenCache = built.childrenCache

      const validIds = new Set<string>(map.keys())
      const toDelete: string[] = []
      expandedKeys.forEach((id) => {
        if (!validIds.has(id)) {
          toDelete.push(id)
        }
      })
      for (const id of toDelete) {
        expandedKeys.delete(id)
      }

      applyNodeExtensions()
      pluginCtx.roots = roots
      pluginCtx.map = map
      pluginCtx.parentCache = parentCache
      pluginCtx.childrenCache = childrenCache
      emitVisibility()
    },
  }

  pluginCtx = { tree, options, events, roots, map, parentCache, childrenCache }
  options?.plugins?.forEach((plugin) => {
    const api = plugin.setup?.(pluginCtx)
    Object.assign(tree, api)
  })

  function applyNodeExtensions() {
    if (options?.plugins?.length) {
      for (const n of map.values()) {
        for (const plugin of options.plugins!) {
          plugin.extendNode?.(n, pluginCtx)
        }
      }
    }
    for (const node of map.values()) {
      node.isExpanded = () => tree.isExpanded(node.id)
      node.toggleExpand = (expand?: boolean) => {
        if (expand === undefined) {
          tree.toggleExpand(node.id)
        } else if (expand) {
          tree.expand(node.id)
        } else {
          tree.collapse(node.id)
        }
      }
      node.updateOriginal = (patch: Partial<T>) => {
        tree.updateOriginal(node.id, patch)
      }
    }
  }

  applyNodeExtensions()
  return tree
}

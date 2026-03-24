import type { SpliceTreeData, SpliceTreeInstance, SpliceTreeNode, UseSpliceTreeOptions } from '@splicetree/core'
import type { ComputedRef, Ref, ShallowRef, WritableComputedRef } from 'vue'
import { createSpliceTree } from '@splicetree/core'
import { shallowRef, toValue, watch } from 'vue'
import { applyFieldPatches, isStructuralChange } from './utils'

export interface UseSpliceTreeReturn<T extends SpliceTreeData = SpliceTreeData>
  extends Omit<SpliceTreeInstance<T>, 'items' | 'selectedKeys'> {
  items: ShallowRef<SpliceTreeNode<T>[]>
  selectedKeys: ShallowRef<string[]>
  /** 原始 Set 引用（当启用 selectable 插件时存在） */
  selectedKeysSet?: Set<string>
}
export type UseSpliceTreeVueOptions<T extends SpliceTreeData = SpliceTreeData>
  = UseSpliceTreeOptions<T> & {
    expandedKeys?: ComputedRef<string | string[]> | Ref<string | string[]> | WritableComputedRef<string | string[]>
  }
/**
 * Vue 3 适配器
 * - 以 shallowRef 暴露 items，使其在核心派发 visibility 事件时刷新
 * - 保留核心 API 的完整返回（展开/收起/移动等方法）
 * - 适用于任意自定义渲染逻辑与组件绑定
 */
export function useSpliceTree<T extends SpliceTreeData = SpliceTreeData>(
  data: T[] | Ref<T[]> | ComputedRef<T[]> | WritableComputedRef<T[]>,
  options: UseSpliceTreeVueOptions<T> = {} as any,
): UseSpliceTreeReturn<T> {
  const api = shallowRef()
  const items = shallowRef<SpliceTreeNode<T>[]>(api.value?.items?.() ?? [])
  const selectedKeys = shallowRef<string[]>([])
  const applyExpandedKeys = (value: string | string[] | undefined) => {
    if (!api.value || value === undefined) {
      return
    }
    const list = Array.isArray(value) ? value : [value]
    const toExpand = new Set<string>()
    for (const id of list) {
      const node = api.value.getNode(id)
      if (!node) {
        continue
      }
      let cur: SpliceTreeNode<T> | undefined = node
      while (cur) {
        toExpand.add(cur.id)
        cur = cur.getParent()
      }
    }
    if (toExpand.size) {
      api.value.expand(Array.from(toExpand))
    }
  }
  const createTree = () => {
    api.value = createSpliceTree<T>(toValue(data), options)
    api.value.events.on('visibility', () => {
      items.value = api.value.items()
      if (api.value?.selectedKeys instanceof Set) {
        selectedKeys.value = Array.from(api.value.selectedKeys)
      }
    })
    items.value = api.value.items()
    if (api.value?.selectedKeys instanceof Set) {
      selectedKeys.value = Array.from(api.value.selectedKeys)
    }
    applyExpandedKeys(options?.expandedKeys ? toValue(options.expandedKeys) : undefined)
  }
  createTree()
  watch(
    () => toValue(data),
    (next) => {
      const cfg = options?.configuration ?? {}
      const keyField = (cfg as any).keyField ?? 'id'
      const parentField = (cfg as any).parentField ?? 'parent'
      const prev = (api.value?.data ?? [])
      const structural = isStructuralChange(prev, next, keyField, parentField)
      if (structural) {
        api.value.syncData(next)
      } else {
        applyFieldPatches(api.value, next, keyField, parentField)
      }
      applyExpandedKeys(options?.expandedKeys ? toValue(options.expandedKeys) : undefined)
    },
    { immediate: false },
  )
  watch(
    () => (options?.expandedKeys ? toValue(options.expandedKeys) : undefined),
    (val) => {
      applyExpandedKeys(val as any)
    },
    { deep: true, immediate: true },
  )
  return {
    ...api.value,
    items,
    selectedKeys,
    selectedKeysSet: api.value?.selectedKeys,
  }
}

export type {
  SpliceTreeData,
  SpliceTreeInstance,
  SpliceTreeNode,
  UseSpliceTreeOptions,
} from '@splicetree/core'

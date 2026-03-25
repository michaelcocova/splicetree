/** dnd types */

import type { SpliceTreeNode } from '@splicetree/core'

export interface DndNode {
  id: string
  level: number
  parentId?: string
  root?: boolean
}
export type BehaviorPredicate<T = unknown>
  = | boolean
    | ((target: SpliceTreeNode<T>) => boolean | Promise<boolean>)
export interface DragBehavior<T = unknown> {
  /**
   * 控制是否允许作为拖拽源在当前目标上执行拖放
   * - 布尔：true/false 全局允许或禁止
   * - 函数：基于目标节点动态判断；可返回 Promise<boolean>
   */
  draggable?: BehaviorPredicate<T>
  /**
   * 控制是否允许在目标节点的前后排序
   * - 布尔：true/false 全局允许或禁止
   * - 函数：基于目标节点动态判断；可返回 Promise<boolean>
   */
  sortable?: BehaviorPredicate<T>
  /**
   * 控制能否作为子节点拖入
   * - 布尔：true/false 全局允许或禁止
   * - 函数：基于目标节点动态判断；可返回 Promise<boolean>
   */
  nestable?: BehaviorPredicate<T>
}

export enum DropPosition {
  BEFORE = -1,
  INSIDE = 0,
  AFTER = 1,
}

export interface DndOptions {
  /** 执行拖拽后是否自动写回父字段并同步树结构 */
  autoUpdateParent?: boolean
  /** 拖入为子节点后是否自动展开目标节点 */
  autoExpandOnDrop?: boolean
  /** 全局只读，禁用所有拖拽与排序 */
  readonly?: boolean
  /** 统一占位（ghost）指示颜色，默认 '#4224da' */
  color?: string
  /** 仅在匹配的句柄元素上允许拖拽（如 '.handle'） */
  handle?: string
}

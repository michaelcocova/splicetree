import type { SpliceTreeNode, SpliceTreePlugin, SpliceTreePluginContext } from '@splicetree/core'
import type { DndNode, DndOptions, DragBehavior } from './types'
import { computePosition } from './position'
import { DropPosition } from './types'
import '@splicetree/core'

declare module '@splicetree/core' {
  interface SpliceTreeConfiguration {
    dnd?: DndOptions
  }
  interface SpliceTreeEventPayloadMap<T = unknown> {
    move: {
      index: number
      parent: SpliceTreeNode<T> | undefined
      oldIndex: number
      oldParent: SpliceTreeNode<T> | undefined
      node: SpliceTreeNode<T>
      event?: DragEvent | MouseEvent
    }
  }

  interface SpliceTreeInstance {
    /**
     * 执行拖拽移动
     * @param srcId 源节点 id
     * @param targetId 目标节点 id
     * @param position 落点位置（前/内/后）
     */
    drop: (srcId: string, targetId: string, position: DropPosition, e?: DragEvent | MouseEvent) => void
    /** 当前拖拽源节点 id */
    draggingId?: string
    /** 目标节点的悬停位置映射 */
    hoverPositions: Map<string, DropPosition>
    /** DOM 事件：开始拖拽 */
    onDragStart: (id: string) => void
    /** DOM 事件：悬停计算并更新位置 */
    onDragOver: (id: string, el: HTMLElement, e: DragEvent | MouseEvent) => void
    /** DOM 事件：离开目标，清理悬停状态 */
    onDragLeave: (id: string, e?: DragEvent) => void
    /** DOM 事件：在目标上释放后执行移动 */
    onDrop: (targetId: string, e?: DragEvent | MouseEvent) => void
    /** 可直接 v-bind 到节点的拖拽属性集合（逐节点） */
    dragProps: (id: string, behavior?: DragBehavior) => {
      /** 是否可拖拽 */
      draggable: boolean
      /** 鼠标按下，用于句柄检测 */
      onMousedown: (e: MouseEvent) => void
      /** 原生拖拽开始事件处理 */
      onDragstart: (e: DragEvent) => void
      /** 原生拖拽结束事件处理 */
      onDragend: (e: DragEvent) => void
      /** 原生拖拽悬停事件处理 */
      onDragover: (e: DragEvent) => void
      /** 原生拖拽离开事件处理 */
      onDragleave: (e: DragEvent) => void
      /** 原生拖拽释放事件处理 */
      onDrop: (e: DragEvent) => void
    }
    /** 统一占位样式绑定对象 */
    ghostStyle: (opts?: { padding?: boolean, margin?: boolean }) => Record<string, any>
    containerProps: (parentId?: string) => {
      onDragover: (e: DragEvent) => void
      onDrop: (e: DragEvent) => void
    }
  }

  /**
   * 节点扩展（DnD）
   */
  interface SpliceTreeNode {
    /** 获取当前节点的悬停落点位置 */
    getDropPosition: () => (DropPosition | undefined)
    /** 当前节点是否为拖拽源 */
    isDragging: () => boolean

    /** 当前节点是否被禁用  */
    isDisabled?: () => boolean
  }
}

export const dnd: SpliceTreePlugin = {
  name: 'dnd',
  /**
   * 拖拽插件
   * - 计算目标悬停位置：前（BEFORE）/内（INSIDE）/后（AFTER）
   * - 根据配置自动更新父字段与目标展开
   * - 通过 events 派发 move 与 visibility 事件驱动视图刷新
   */
  setup(ctx: SpliceTreePluginContext) {
    const opts = (ctx.options?.configuration?.dnd ?? {}) as DndOptions
    const {
      autoExpandOnDrop = true,
      autoUpdateParent = true,
      readonly = false,
    } = opts
    const color = opts.color ?? '#4224da'
    const handleSelector = opts.handle
    const handleActive = new Set<string>()
    const parentField = ctx.tree.options?.configuration?.parentField ?? 'parent'
    let draggingId: string | undefined
    const hoverPositions = new Map<string, DropPosition>()
    let ghostTop = 0
    let ghostHeight = 0
    let ghostPos: DropPosition | undefined
    let ghostInsetLeft = 0
    let ghostInsetRight = 0
    let ghostMarginLeft = 0
    let ghostMarginRight = 0
    const behaviors = new Map<string, DragBehavior>()
    let containerHoverParentId: string | undefined
    let containerHoverPos: DropPosition | undefined
    let lastHoverTargetId: string | undefined
    let evalToken = 0
    let evaluating = false
    const refresh = () => ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
    const setGhostByEl = (el: HTMLElement, pos: DropPosition) => {
      ghostTop = el.offsetTop
      ghostHeight = el.offsetHeight
      ghostPos = pos
      const parent = el.parentElement
      if (parent) {
        const styles = getComputedStyle(parent)
        ghostInsetLeft = Number.parseFloat(styles.paddingLeft || '0')
        ghostInsetRight = Number.parseFloat(styles.paddingRight || '0')
        ghostMarginLeft = Number.parseFloat(styles.marginLeft || '0')
        ghostMarginRight = Number.parseFloat(styles.marginRight || '0')
      } else {
        ghostInsetLeft = 0
        ghostInsetRight = 0
        ghostMarginLeft = 0
        ghostMarginRight = 0
      }
    }
    const topLevelItems = () => ctx.tree.items().filter(n => !n.getParent())
    const siblingsOf = (parentId?: string) => parentId ? ctx.tree.getNode(parentId)!.getChildren() : topLevelItems()
    const computeOldIndexForNode = (node: SpliceTreeNode<any>) => {
      const p = node.getParent()
      if (p) {
        const list = p.getChildren()
        return list.findIndex(n => n.id === node.id)
      }
      const list = topLevelItems()
      return list.findIndex(n => n.id === node.id)
    }

    const isDisabledById = (_id: string | undefined): boolean => !!readonly

    const getDraggedNodeIds = (primaryId: string): string[] => {
      const tree = ctx.tree as any
      if (tree.selectedKeys && tree.selectedKeys.has(primaryId)) {
        const selected = new Set(tree.selectedKeys as Set<string>)
        const validIds = Array.from(selected).filter((id) => {
          if (isDisabledById(id)) {
            return false
          }
          const ov = behaviors.get(id as string)
          if (ov?.draggable === false) {
            return false
          }
          return true
        })

        const allItems = ctx.tree.items()
        const sorted = allItems.filter(node => validIds.includes(node.id)).map(n => n.id)
        return sorted
      }
      return [primaryId]
    }

    /**
     * 开始拖拽：记录拖拽源并通知视图刷新（用于高亮拖拽源）
     * @param id 源节点 id
     */
    const onDragStart = (id: string) => {
      if (isDisabledById(id)) {
        return
      }
      draggingId = id
      refresh()
    }

    /**
     * 依据指针相对目标节点的垂直比例计算落点
     * - 上 1/3：BEFORE；下 1/3：AFTER；中间：INSIDE
     * - 过滤自身与其父级为目标的情况（返回 undefined）
     * @param id 目标节点 id
     * @param el 目标节点元素
     * @param e 拖拽/鼠标事件
     */
    // 使用独立位置计算模块

    /**
     * 悬停：更新目标的悬停位置映射并刷新视图
     * @param id 目标节点 id
     * @param el 目标节点元素
     * @param e 拖拽/鼠标事件
     */
    const onDragOver = async (id: string, el: HTMLElement, e: DragEvent | MouseEvent) => {
      // 如果没有拖拽源，直接返回
      if (!draggingId) {
        return
      }
      // 临时隐藏 ghost，直到当前目标判定通过，避免异步判定期间的闪烁
      evalToken++
      const myToken = evalToken
      evaluating = true
      ghostPos = undefined
      ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })

      const draggedIds = getDraggedNodeIds(draggingId)
      const targetNode = ctx.tree.getNode(id)

      // 1. 目标节点不能是拖拽节点之一
      if (draggedIds.includes(id)) {
        hoverPositions.delete(id)
        ghostPos = undefined
        ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
        return
      }

      // 2. 目标节点不能是任何拖拽节点的后代（防止循环）
      let ancestor = targetNode?.getParent()
      while (ancestor) {
        if (draggedIds.includes(ancestor.id)) {
          hoverPositions.delete(id)
          ghostPos = undefined
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
          return
        }
        ancestor = ancestor.getParent()
      }

      // 这里的 src 参数传 undefined，因为我们已经手动检查了 draggedIds
      const pos = computePosition(id, el, e, undefined)

      if (!targetNode || pos === undefined) {
        hoverPositions.delete(id)
        ghostPos = undefined
        ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
        evaluating = false
        return
      }

      // 3. 检查所有拖拽节点的行为约束
      if (pos === DropPosition.INSIDE) {
        // 如果目标已经是某个拖拽节点的父节点，则 INSIDE 无意义（或者是 no-op）
        // computePosition 原逻辑是 parentId === targetId 返回 undefined
        const isParentOfAny = draggedIds.some((dId) => {
          const node = ctx.tree.getNode(dId)
          return node?.getParent()?.id === id
        })
        if (isParentOfAny) {
          hoverPositions.delete(id)
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
          return
        }

        let allNestable = true
        for (const dId of draggedIds) {
          const ov = behaviors.get(dId)
          const rule = ov?.nestable
          if (rule === false) {
            allNestable = false
            break
          }
          if (typeof rule === 'function') {
            try {
              const ret = rule(targetNode)
              const ok = ret instanceof Promise ? await ret : ret
              if (!ok) {
                allNestable = false
                break
              }
            } catch {
              allNestable = false
              break
            }
          }
        }
        if (!allNestable) {
          hoverPositions.delete(id)
          ghostPos = undefined
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
          evaluating = false
          return
        }
      } else {
        // BEFORE/AFTER：检查 sortable 与 draggable 的目标相关规则
        let allSortable = true
        for (const dId of draggedIds) {
          const ov = behaviors.get(dId)
          const sRule = ov?.sortable
          if (typeof sRule === 'boolean' && sRule === false) {
            allSortable = false
            break
          }
          if (typeof sRule === 'function') {
            try {
              const ret = sRule(targetNode!)
              const ok = ret instanceof Promise ? await ret : ret
              if (!ok) {
                allSortable = false
                break
              }
            } catch {
              allSortable = false
              break
            }
          }
          const dRuleRaw = ov?.draggable
          if (typeof dRuleRaw !== 'function') {
            const dBool = dRuleRaw as boolean | undefined
            if (dBool === false) {
              allSortable = false
              break
            }
          } else {
            try {
              const ret = dRuleRaw(targetNode!)
              const ok = ret instanceof Promise ? await ret : ret
              if (!ok) {
                allSortable = false
                break
              }
            } catch {
              allSortable = false
              break
            }
          }
        }
        if (!allSortable) {
          hoverPositions.delete(id)
          ghostPos = undefined
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
          evaluating = false
          return
        }
      }

      // 若期间目标已变化或被新的悬停替代，则忽略当前结果
      if (myToken !== evalToken || !draggingId) {
        evaluating = false
        return
      }
      hoverPositions.set(id, pos)
      setGhostByEl(el, pos)
      lastHoverTargetId = id
      const parent = el.parentElement
      if (parent) {
        const styles = getComputedStyle(parent)
        ghostInsetLeft = Number.parseFloat(styles.paddingLeft || '0')
        ghostInsetRight = Number.parseFloat(styles.paddingRight || '0')
        ghostMarginLeft = Number.parseFloat(styles.marginLeft || '0')
        ghostMarginRight = Number.parseFloat(styles.marginRight || '0')
      } else {
        ghostInsetLeft = 0
        ghostInsetRight = 0
        ghostMarginLeft = 0
        ghostMarginRight = 0
      }
      evaluating = false
      refresh()
    }

    /**
     * 离开目标：清理该目标的悬停位置并刷新视图
     * @param id 目标节点 id
     */
    const onDragLeave = (id: string, _e?: DragEvent) => {
      if (!draggingId) {
        return
      }
      // 离开目标时直接清理该目标的悬停与 ghost，避免跨节点移动时的占位闪烁
      hoverPositions.delete(id)
      if (lastHoverTargetId === id) {
        lastHoverTargetId = undefined as any
      }
      ghostPos = undefined
      refresh()
    }

    /**
     * 执行移动：依据落点位置更新树结构，必要时写回父字段并派发事件
     * - INSIDE：成为子节点；可选自动展开目标
     * - BEFORE/AFTER：保持同父级，调整顺序
     * @param srcId 源节点 id
     * @param targetId 目标节点 id
     * @param position 落点位置
     */
    const drop = async (srcId: string, targetId: string, position: DropPosition, e?: DragEvent | MouseEvent) => {
      const src = ctx.tree.getNode(srcId)
      const target = ctx.tree.getNode(targetId)
      if (!src || !target) {
        return
      }
      if (readonly) {
        return
      }
      const ov = behaviors.get(src.id)
      if (ov?.draggable === false) {
        return
      }
      if (ov?.sortable === false) {
        return
      }
      if (position === DropPosition.INSIDE) {
        const rule = ov?.nestable
        if (rule === false) {
          return
        }
        if (typeof rule === 'function') {
          try {
            const ret = rule(target)
            const ok = ret instanceof Promise ? await ret : ret
            if (!ok) {
              return
            }
          } catch {
            return
          }
        }
      }
      // BEFORE/AFTER：再次检查 sortable 与 draggable 的目标相关规则，防止误投放
      if (position !== DropPosition.INSIDE) {
        const sRule = ov?.sortable
        if (typeof sRule !== 'function') {
          const sBool = sRule as boolean | undefined
          if (sBool === false) {
            return
          }
        } else {
          try {
            const ret = sRule(target)
            const ok = ret instanceof Promise ? await ret : ret
            if (!ok) {
              return
            }
          } catch {
            return
          }
        }
        const dRuleRaw = ov?.draggable
        if (typeof dRuleRaw !== 'function') {
          const dBool = dRuleRaw as boolean | undefined
          if (dBool === false) {
            return
          }
        } else {
          try {
            const ret = dRuleRaw(target)
            const ok = ret instanceof Promise ? await ret : ret
            if (!ok) {
              return
            }
          } catch {
            return
          }
        }
      }
      // 基础非法：不能拖到自身或其父
      if (srcId === targetId) {
        return
      }
      const srcParentId = src.getParent()?.id
      if (position === DropPosition.INSIDE && srcParentId === targetId) {
        return
      }

      const oldParent = src.getParent()
      const oldIndex = computeOldIndexForNode(src)

      if (position === DropPosition.INSIDE) {
        if (autoUpdateParent) {
          ctx.tree.moveNode(srcId, targetId)
          Reflect.set(src.original, parentField, targetId)
          if (autoExpandOnDrop) {
            ctx.tree.expand(targetId)
          }
          refresh()
        }
        const newParent = ctx.tree.getNode(targetId)
        const newIndex = autoUpdateParent
          ? newParent!.getChildren().findIndex(n => n.id === srcId)
          : newParent!.getChildren().length
        ctx.events.emit({ name: 'move', index: newIndex, parent: newParent, oldIndex, oldParent, node: src, event: e })
        return
      }

      const parent = target.getParent()
      const parentId = parent?.id
      if (position === DropPosition.BEFORE) {
        if (autoUpdateParent) {
          ctx.tree.moveNode(srcId, parentId, targetId)
          Reflect.set(src.original, parentField, parentId)
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
        }
        const siblings = siblingsOf(parentId).filter(n => n.id !== srcId)
        const idx = siblings.findIndex(n => n.id === targetId)
        const newParent = parent
        const newIndex = autoUpdateParent
          ? (newParent ? newParent.getChildren().findIndex(n => n.id === srcId) : ctx.tree.items().filter(n => !n.getParent()).findIndex(n => n.id === srcId))
          : (idx >= 0 ? idx : 0)
        ctx.events.emit({ name: 'move', index: newIndex, parent: newParent, oldIndex, oldParent, node: src, event: e })
        return
      }

      const rawSiblings = siblingsOf(parentId)
      const siblings = rawSiblings.filter(n => n.id !== srcId)
      const idx = siblings.findIndex(n => n.id === targetId)
      const afterSibling = idx >= 0 ? siblings[idx + 1]?.id : undefined
      if (autoUpdateParent) {
        ctx.tree.moveNode(srcId, parentId, afterSibling)
        Reflect.set(src.original, parentField, parentId)
        refresh()
      }
      const newParent = parent
      const predictedIndex = afterSibling ? (idx + 1) : siblings.length
      const newIndex = autoUpdateParent
        ? (newParent ? newParent.getChildren().findIndex(n => n.id === srcId) : ctx.tree.items().filter(n => !n.getParent()).findIndex(n => n.id === srcId))
        : predictedIndex
      ctx.events.emit({ name: 'move', index: newIndex, parent: newParent, oldIndex, oldParent, node: src, event: e })
    }

    /**
     * 完成拖拽：依据最后一次悬停位置执行移动并清理状态
     * @param targetId 释放时所处的目标节点 id
     */
    const onDrop = (targetId: string, e?: DragEvent | MouseEvent) => {
      if (!draggingId) {
        return
      }
      const pos = hoverPositions.get(targetId)
      if (pos === undefined) {
        hoverPositions.clear()
        draggingId = undefined
        ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
        return
      }

      const draggedIds = getDraggedNodeIds(draggingId)
      let idsToProcess = draggedIds
      if (pos === DropPosition.AFTER) {
        idsToProcess = [...draggedIds].reverse()
      }

      for (const id of idsToProcess) {
        drop(id, targetId, pos, e)
      }

      hoverPositions.clear()
      draggingId = undefined
      ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
    }

    /**
     * 绑定到节点的拖拽属性集，便于直接 v-bind
     * @param id 节点 ID
     */
    const dragProps = (id: string, behavior?: DragBehavior) => {
      if (behavior) {
        behaviors.set(id, behavior)
      }
      const canDrag = behavior?.draggable === false ? false : !isDisabledById(id)
      return {
        draggable: canDrag,
        onMousedown: (e: MouseEvent) => {
          if (!handleSelector) {
            return
          }
          const path = (e as any).composedPath?.() as Element[] | undefined
          const allowed = path?.some(el => (el as Element)?.matches?.(handleSelector)) ?? false
          if (allowed) {
            handleActive.add(id)
          } else {
            handleActive.delete(id)
          }
        },
        onDragstart: (e: DragEvent) => {
          if (canDrag) {
            if (handleSelector) {
              if (!handleActive.has(id)) {
                e.preventDefault()
                return
              }
            }
            e.dataTransfer?.setData('text/plain', id)
            onDragStart(id)
          }
        },
        onDragend: (e: DragEvent) => {
          handleActive.delete(id)
          if (!draggingId) {
            return
          }
          const draggedIds = getDraggedNodeIds(draggingId)
          // 提前隐藏 ghost，降低感知延迟
          ghostPos = undefined
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })

          if (containerHoverPos !== undefined) {
            const parentId2 = containerHoverParentId
            const rawSiblings = parentId2 ? ctx.tree.getNode(parentId2)!.getChildren() : ctx.tree.items().filter(n => !n.getParent())
            const processIds = containerHoverPos === DropPosition.AFTER ? [...draggedIds].reverse() : draggedIds
            for (const did of processIds) {
              const siblings = rawSiblings.filter(n => n.id !== did)
              const firstId = siblings[0]?.id
              const beforeId = containerHoverPos === DropPosition.BEFORE ? firstId : undefined
              const src2 = ctx.tree.getNode(did)
              if (!src2) {
                continue
              }
              const oldParent2 = src2.getParent()
              const oldIndex2 = oldParent2 ? oldParent2.getChildren().findIndex(n => n.id === did) : ctx.tree.items().filter(n => !n.getParent()).findIndex(n => n.id === did)
              if (autoUpdateParent) {
                ctx.tree.moveNode(did, parentId2, beforeId)
                Reflect.set(src2.original, parentField, parentId2)
                ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
              }
              const newParent2 = parentId2 ? ctx.tree.getNode(parentId2)! : undefined
              const newIndex2 = autoUpdateParent
                ? (newParent2 ? newParent2.getChildren().findIndex(n => n.id === did) : ctx.tree.items().filter(n => !n.getParent()).findIndex(n => n.id === did))
                : (containerHoverPos === DropPosition.BEFORE ? 0 : siblings.length)
              ctx.events.emit({ name: 'move', index: newIndex2, parent: newParent2, oldIndex: oldIndex2, oldParent: oldParent2, node: src2!, event: e })
            }
            hoverPositions.clear()
            draggingId = undefined
            containerHoverParentId = undefined
            containerHoverPos = undefined
            ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
            return
          }

          const targetId = lastHoverTargetId
          const pos = targetId ? hoverPositions.get(targetId) : undefined
          if (targetId && pos !== undefined) {
            let idsToProcess = draggedIds
            if (pos === DropPosition.AFTER) {
              idsToProcess = [...draggedIds].reverse()
            }
            for (const did of idsToProcess) {
              drop(did, targetId, pos, e)
            }
          }
          hoverPositions.clear()
          draggingId = undefined
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
        },
        onDragover: (e: DragEvent) => {
          e.preventDefault()
          const el = e.currentTarget as HTMLElement
          onDragOver(id, el, e)
        },
        onDragleave: (e: DragEvent) => {
          onDragLeave(id, e)
        },
        onDrop: (e: DragEvent) => {
          e.preventDefault()
          onDrop(id, e)
          handleActive.delete(id)
        },
      }
    }

    const containerProps = (parentId?: string) => {
      return {
        onDragover: (e: DragEvent) => {
          if (!draggingId) {
            return
          }
          e.preventDefault()
          // 顶级容器处悬停：若有任何被拖节点声明了布尔 false 的 sortable/draggable，则不显示 ghost
          const draggedIds = getDraggedNodeIds(draggingId)
          for (const did of draggedIds) {
            const ov = behaviors.get(did)
            if (ov?.sortable === false || ov?.draggable === false) {
              containerHoverParentId = undefined
              containerHoverPos = undefined
              ghostPos = undefined
              ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
              return
            }
          }
          const el = e.currentTarget as HTMLElement
          const rect = el.getBoundingClientRect()
          const y = ('clientY' in e ? e.clientY : 0) - rect.top
          const ratio = Math.max(0, Math.min(1, rect.height ? y / rect.height : 0))
          if (ratio < 0.5) {
            containerHoverPos = DropPosition.BEFORE
            ghostPos = DropPosition.BEFORE
            ghostTop = el.offsetTop
            ghostHeight = el.offsetHeight
          } else {
            containerHoverPos = DropPosition.AFTER
            ghostPos = DropPosition.AFTER
            ghostTop = el.offsetTop
            ghostHeight = el.offsetHeight
          }
          containerHoverParentId = parentId
          const styles = getComputedStyle(el)
          ghostInsetLeft = Number.parseFloat(styles.paddingLeft || '0')
          ghostInsetRight = Number.parseFloat(styles.paddingRight || '0')
          ghostMarginLeft = Number.parseFloat(styles.marginLeft || '0')
          ghostMarginRight = Number.parseFloat(styles.marginRight || '0')
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
        },
        onDrop: (e: DragEvent) => {
          e.preventDefault()
          if (!draggingId || containerHoverPos === undefined) {
            containerHoverParentId = undefined
            containerHoverPos = undefined
            ghostPos = undefined
            return
          }
          // 顶级释放：布尔 false 的 sortable/draggable 禁止投放
          const draggedIds = getDraggedNodeIds(draggingId)
          for (const did of draggedIds) {
            const ov = behaviors.get(did)
            if (ov?.sortable === false || ov?.draggable === false) {
              hoverPositions.clear()
              draggingId = undefined
              containerHoverParentId = undefined
              containerHoverPos = undefined
              ghostPos = undefined
              ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
              return
            }
          }
          const draggedIds2 = getDraggedNodeIds(draggingId)
          const parentId2 = containerHoverParentId
          const rawSiblings = parentId2 ? ctx.tree.getNode(parentId2)!.getChildren() : ctx.tree.items().filter(n => !n.getParent())
          const processIds = containerHoverPos === DropPosition.AFTER ? [...draggedIds2].reverse() : draggedIds2
          for (const id of processIds) {
            const siblings = rawSiblings.filter(n => n.id !== id)
            const firstId = siblings[0]?.id
            const beforeId = containerHoverPos === DropPosition.BEFORE ? firstId : undefined
            const src = ctx.tree.getNode(id)
            if (!src) {
              continue
            }
            const oldParent = src.getParent()
            const oldIndex = oldParent ? oldParent.getChildren().findIndex(n => n.id === id) : ctx.tree.items().filter(n => !n.getParent()).findIndex(n => n.id === id)
            if (autoUpdateParent) {
              ctx.tree.moveNode(id, parentId2, beforeId)
              Reflect.set(src.original, parentField, parentId2)
              ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
            }
            const newParent = parentId2 ? ctx.tree.getNode(parentId2)! : undefined
            const newIndex = autoUpdateParent
              ? (newParent ? newParent.getChildren().findIndex(n => n.id === id) : ctx.tree.items().filter(n => !n.getParent()).findIndex(n => n.id === id))
              : (containerHoverPos === DropPosition.BEFORE ? 0 : siblings.length)
            ctx.events.emit({ name: 'move', index: newIndex, parent: newParent, oldIndex, oldParent, node: src!, event: e })
          }
          hoverPositions.clear()
          draggingId = undefined
          containerHoverParentId = undefined
          containerHoverPos = undefined
          ghostPos = undefined
          ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
        },
      }
    }

    const ghostStyle = (opts?: { padding?: boolean, margin?: boolean }) => {
      // 当被拖拽节点在当前上下文被禁止（sortable/draggable/nestable 为 false）时，不显示 ghost
      if (evaluating || !draggingId || ghostPos === undefined) {
        return { style: { display: 'none' } }
      }
      try {
        const draggedIds = getDraggedNodeIds(draggingId)
        const targetId = lastHoverTargetId
        const targetNode = targetId ? ctx.tree.getNode(targetId) : undefined
        // Node 目标场景：根据落点类型进行规则校验（仅快速检查布尔 false；函数规则已在 onDragOver 中处理为不设置 ghostPos）
        if (targetNode) {
          if (ghostPos === DropPosition.INSIDE) {
            for (const did of draggedIds) {
              const ov = behaviors.get(did)
              if (ov?.nestable === false) {
                return { style: { display: 'none' } }
              }
            }
          } else {
            for (const did of draggedIds) {
              const ov = behaviors.get(did)
              if (ov?.sortable === false || ov?.draggable === false) {
                return { style: { display: 'none' } }
              }
            }
          }
        } else {
          // 容器场景：无目标节点，只对布尔 false 做拦截（函数规则需节点上下文）
          for (const did of draggedIds) {
            const ov = behaviors.get(did)
            if (ov?.sortable === false || ov?.draggable === false) {
              return { style: { display: 'none' } }
            }
          }
        }
      } catch {
        return { style: { display: 'none' } }
      }
      const usePadding = opts?.padding ?? true
      const useMargin = opts?.margin ?? true
      const leftInset = usePadding ? ghostInsetLeft : 0
      const rightInset = usePadding ? ghostInsetRight : 0
      const leftMargin = useMargin ? ghostMarginLeft : 0
      const rightMargin = useMargin ? ghostMarginRight : 0
      const left = `${leftInset + leftMargin}px`
      const right = `${rightInset + rightMargin}px`
      const base: Record<string, any> = { position: 'absolute', left, right, pointerEvents: 'none' }
      if (ghostPos === DropPosition.BEFORE) {
        return { 'style': { ...base, top: `${ghostTop}px`, height: '2px', background: color, borderRadius: '2px' }, 'data-drop-position': -1 }
      }
      if (ghostPos === DropPosition.AFTER) {
        return { 'style': { ...base, top: `${ghostTop + ghostHeight}px`, height: '2px', background: color, borderRadius: '2px' }, 'data-drop-position': 1 }
      }
      return { 'style': { ...base, top: `${ghostTop}px`, height: `${ghostHeight}px`, background: color, opacity: 0.15, borderRadius: '4px' }, 'data-drop-position': 0 }
    }

    return {
      // 公开 API：直接编程操作拖拽移动
      drop,
      // 事件处理：用于绑定到节点的 DOM 上
      onDragStart,
      onDragOver,
      onDragLeave,
      onDrop,
      // 状态与查询：悬停位置与拖拽源
      hoverPositions,
      get draggingId() {
        return draggingId
      },
      // 通用 DOM 绑定集合
      dragProps,
      ghostStyle,
      containerProps,
    }
  },
  /**
   * 为节点扩展拖拽相关方法
   * - getDropPosition：查询当前节点的悬停位置
   * - isDragging：查询是否为当前拖拽源
   */
  extendNode(node, ctx) {
    node.getDropPosition = () => ctx.tree.hoverPositions.get(node.id)
    node.isDragging = () => ctx.tree.draggingId === node.id
    const opts = (ctx.options?.configuration?.dnd ?? {}) as DndOptions
    node.isDisabled = () => !!opts.readonly
  },
}

export default dnd
export { DropPosition }
export type { DndNode, DndOptions }

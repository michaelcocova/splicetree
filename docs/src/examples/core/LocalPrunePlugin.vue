<script setup lang="ts">
import type { SpliceTreePlugin } from '@splicetree/core'
import { useSpliceTree } from '@splicetree/adapter-vue'
import { ChevronRight } from 'lucide-vue-next'
import { ref } from 'vue'
import { cn } from '@/utils/shadcn'
import { treeData } from '../data'

const localPrune: SpliceTreePlugin = {
  name: 'local-prune',
  setup(ctx) {
    const hidden = new Set<string>()
    const origItems = ctx.tree.items
    const toList = (ids: string | string[]) => (Array.isArray(ids) ? ids : [ids])
    const prune = (ids: string | string[]) => {
      for (const id of toList(ids)) {
        hidden.add(id)
      }
      ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
    }
    const restore = (ids?: string | string[]) => {
      if (!ids) {
        hidden.clear()
      } else {
        for (const id of toList(ids)) {
          hidden.delete(id)
        }
      }
      ctx.events.emit({ name: 'visibility', keys: ctx.tree.expandedKeys() })
    }
    return {
      items: () => origItems().filter(n => !hidden.has(n.id)),
      prune,
      restore,
    } as any
  },
}

const data = ref(treeData)
const api = useSpliceTree(data, { plugins: [localPrune] }) as any
const { items } = api

function pruneLeaf() {
  api.prune('mango-green') // 隐藏叶子
}
function pruneSubtree() {
  api.prune(['banana']) // 隐藏子树（通过过滤 items）
}
function restoreAll() {
  api.restore()
}
</script>

<template>
  <div class="w-full flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <button class="px-2 py-1 border rounded" @click="pruneLeaf">
        隐藏叶子: mango-green
      </button>
      <button class="px-2 py-1 border rounded" @click="pruneSubtree">
        隐藏子树: banana
      </button>
      <button class="px-2 py-1 border rounded" @click="restoreAll">
        恢复全部
      </button>
    </div>
    <div class="flex flex-col items-stretch max-h-80 overflow-auto border w-full rounded p-1 mt-2">
      <div
        v-for="item in items" :key="item.id"
        :style="{ 'margin-left': `calc(var(--spacing) * 3 * ${item.level})` }"
        :data-id="item.id"
        :class="cn('min-h-8 px-1 flex items-center gap-1 rounded relative dark:hover:bg-zinc-800 hover:bg-zinc-100')"
      >
        <button
          :class="cn('ml-1 transition-all rounded-full size-5 flex items-center justify-center hover:bg-zinc-200', { 'opacity-0': !item.hasChildren() })"
          @click="item.toggleExpand()"
        >
          <ChevronRight :class="cn('size-3.5 transition-transform duration-200', { 'rotate-90': item.isExpanded() })" />
        </button>
        <label>{{ item.original.title }}</label>
      </div>
    </div>
  </div>
</template>

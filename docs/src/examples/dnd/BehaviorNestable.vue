<script setup lang="ts">
import type { SpliceTreeNode } from '@splicetree/adapter-vue'
import { useSpliceTree } from '@splicetree/adapter-vue'
import dnd from '@splicetree/plugin-dnd'
import { ChevronRight, File, FolderClosed, FolderOpen } from 'lucide-vue-next'
import { ref } from 'vue'
import { cn } from '@/utils/shadcn'
import catalogue from './catalogue.json'

interface CatalogueNode {
  id: string
  parent_id: string | null
  label: string
  type: 'file' | 'dir'
}
const data = ref<CatalogueNode[]>(catalogue as CatalogueNode[])

const { items, dragProps, ghostStyle } = useSpliceTree(data, {
  plugins: [dnd],
  configuration: {
    keyField: 'id',
    parentField: 'parent_id',
  },
})
/**
 * 只能将文件拖到目录中
 * @param target
 */
function allowNest(target: SpliceTreeNode<CatalogueNode>) {
  return target.original.type !== 'file'
}
/**
 * 目录能排序
 * @param target
 */
function allowSortable(target: SpliceTreeNode<CatalogueNode>) {
  // 只有目录能排序, 文件不能排序
  // return target.original.type === 'dir'
  // 只有文件能排序，目录不能排序
  // return target.original.type === 'file'
  // 目录和文件都能排序 - 默认行为
  // return true
  // 目录和文件都不能排序
  return false
}
</script>

<template>
  <div class="w-full flex flex-col gap-2">
    <div class="relative flex flex-col items-stretch max-h-80 overflow-auto border w-full rounded p-1">
      <div v-bind="ghostStyle()" class="z-50" />
      <div
        v-for="item in items" :key="item.id"
        :style="{ 'margin-left': `calc(var(--spacing) * 3 * ${item.level})` }"
        v-bind="dragProps(item.id, {
          nestable: allowNest,
          sortable: allowSortable,
        })"
        class="min-h-8 px-1 flex items-center gap-1 rounded relative dark:hover:bg-zinc-800 hover:bg-zinc-100"
      >
        <button
          :class="cn('ml-1 transition-all rounded-full size-5 flex items-center justify-center hover:bg-zinc-200', { 'opacity-0': !item.hasChildren() })"
          @click="item.toggleExpand()"
        >
          <ChevronRight :class="cn('size-3.5 transition-transform duration-200', { 'rotate-90': item.isExpanded() })" />
        </button>
        <File v-if="item.original?.type === 'file'" class="size-3.5" />
        <template v-else>
          <FolderOpen v-if="item.isExpanded()" class="size-3.5" />
          <FolderClosed v-else class="size-3.5" />
        </template>
        <label>{{ item.original.label }}</label>
      </div>
    </div>
  </div>
</template>

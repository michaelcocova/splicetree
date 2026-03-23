<script setup lang="ts">
import { useSpliceTree } from '@splicetree/adapter-vue'
import { ChevronRight } from 'lucide-vue-next'
import { ref } from 'vue'
import { cn } from '@/utils/shadcn'
import { treeData } from '../data'

const data = ref(treeData)
const expandedKeys = ref(['mango-green'])
const { items, remove } = useSpliceTree(data, {
  expandedKeys,
})

function removeLeaf() {
  remove('mango-green') // 删除叶子节点
}
function removeSubtree() {
  remove(['banana']) // 删除整个 banana 子树
}
</script>

<template>
  <div class="w-full flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <button class="px-2 py-1 border rounded" @click="removeLeaf">
        删除叶子: mango-green
      </button>
      <button class="px-2 py-1 border rounded" @click="removeSubtree">
        删除子树: banana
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

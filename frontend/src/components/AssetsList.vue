<script setup>
import { computed } from 'vue';
import AssetCard from './AssetCard.vue';
import { dustIndex } from '../composables/useCalculations';

const props = defineProps({
  assets: { type: Array, default: () => [] },
  costMap: { type: Object, default: () => ({}) },
  advancedMode: { type: Boolean, default: false },
  opportunityEnabled: { type: Boolean, default: false },
});
const emit = defineEmits(['add', 'select', 'edit', 'count']);

// 「最吃灰排序」：吃灰指数大的排前面；已退役的沉到末尾。
const sorted = computed(() => {
  const active = props.assets.filter((a) => a.status !== '已退役');
  const retired = props.assets.filter((a) => a.status === '已退役');
  const byDust = (a, b) => dustIndex(b) - dustIndex(a);
  return [...active.sort(byDust), ...retired.sort(byDust)];
});

function repairsOf(id) {
  return props.costMap[id] || 0;
}
</script>

<template>
  <div>
    <p v-if="assets.length === 0" class="text-center text-slate-400 text-sm py-16">
      还没有物品，点击 + 添加第一件
    </p>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <AssetCard
        v-for="a in sorted"
        :key="a.id"
        :asset="a"
        :repairs="repairsOf(a.id)"
        :advanced-mode="advancedMode"
        :opportunity-enabled="opportunityEnabled"
        @select="emit('select', $event)"
        @edit="emit('edit', $event)"
        @count="emit('count', $event)"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { categoryIcon } from '../constants';
import { dailyCostBreakdown, dustLabel, fmtMoney, daysHeld, totalCost as totalCostOf } from '../composables/useCalculations';

const props = defineProps({
  asset: { type: Object, required: true },
  repairs: { type: Number, default: 0 },
  advancedMode: { type: Boolean, default: false },
  opportunityEnabled: { type: Boolean, default: false },
});
const emit = defineEmits(['select', 'edit', 'count']);

const icon = computed(() => categoryIcon(props.asset.category));
const isRetired = computed(() => props.asset.status === '已退役');
const showOpp = computed(() => props.advancedMode && props.opportunityEnabled);

const bd = computed(() => dailyCostBreakdown(props.asset, props.repairs, showOpp.value));
const hasUsage = computed(() => (Number(props.asset.usage_count) || 0) > 0);
const label = computed(() => dustLabel(props.asset));
const days = computed(() => daysHeld(props.asset));
const totalCost = computed(() => totalCostOf(props.asset, props.repairs, showOpp.value));

const labelClass = computed(() => {
  switch (label.value) {
    case '重度使用': return 'bg-emerald-50 text-emerald-600';
    case '经常使用': return 'bg-blue-50 text-blue-600';
    case '偶尔使用': return 'bg-amber-50 text-amber-600';
    default: return 'bg-rose-50 text-rose-600';
  }
});

// 注意：emit 的是 asset.id（不是整个对象），App.vue 的 openDetail/openEdit 据此定位记录。
function open() { emit('select', props.asset.id); }
function edit(e) { e.stopPropagation(); emit('edit', props.asset.id); }
function count(e) { e.stopPropagation(); emit('count', props.asset); }
</script>

<template>
  <div
    class="relative p-4 rounded-2xl border shadow-sm cursor-pointer transition-all active:scale-[0.98]"
    :class="isRetired ? 'bg-rose-50/40 border-rose-100' : 'bg-white border-slate-100'"
    @click="open"
  >
    <!-- 左上角：已退役 角标 -->
    <div v-if="isRetired" class="absolute top-2 left-2 z-10 bg-slate-400 text-white text-[9px] font-black px-2 py-0.5 rounded-md shadow-sm">已退役</div>

    <!-- 右上角：编辑 + 计数 -->
    <div class="absolute top-3 right-3 flex items-center gap-1">
      <button
        class="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-50 text-slate-400 hover:text-slate-600"
        title="更新使用次数"
        @click="count"
      >📊</button>
      <button
        class="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-50 text-slate-400 hover:text-slate-600"
        title="编辑"
        @click="edit"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
      </button>
    </div>

    <div class="flex items-center gap-3">
      <div class="w-12 h-12 flex-shrink-0 rounded-2xl flex items-center justify-center text-2xl bg-slate-50 border border-slate-100">
        {{ icon }}
      </div>
      <div class="flex-1 min-w-0 pr-12">
        <h3 class="font-bold text-slate-800 truncate text-sm leading-tight">{{ asset.name }}</h3>
        <div class="flex items-center gap-1.5 mt-1">
          <span class="text-[10px] text-slate-400">{{ asset.category }}</span>
        </div>
      </div>
    </div>

    <!-- 日均持有成本（大字，始终显示） -->
    <div class="mt-3 flex items-baseline gap-1">
      <span class="text-[10px] text-slate-400 mr-0.5">{{ bd.isEstimate ? '≈' : '' }}</span>
      <span class="text-2xl font-black font-mono tracking-tighter text-slate-900">{{ fmtMoney(bd.value) }}</span>
      <span class="text-[10px] text-slate-400 font-bold">/天</span>
    </div>

    <!-- 含机会成本（仅高级模式 + 开关开启） -->
    <div v-if="showOpp" class="mt-1 text-[10px] text-indigo-400 font-mono">
      含机会成本 {{ fmtMoney(bd.opp) }}/天
    </div>

    <!-- 吃灰标签（左） + 右下角小字：已使用天数 / 总持有成本 -->
    <div class="mt-3 flex items-end justify-between gap-2">
      <div>
        <span v-if="advancedMode && hasUsage" class="text-[10px] font-black px-2 py-0.5 rounded-full" :class="labelClass">{{ label }}</span>
      </div>
      <div class="text-right text-[10px] text-slate-400 leading-tight">
        <div>已使用 {{ days }} 天</div>
        <div>总成本 {{ fmtMoney(totalCost) }}</div>
      </div>
    </div>
  </div>
</template>

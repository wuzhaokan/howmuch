<script setup>
import { computed } from 'vue';
import { totalCost, dailyCostBreakdown, dustIndex, dustLabel, fmtMoney } from '../composables/useCalculations';

const props = defineProps({
  assets: { type: Array, default: () => [] },
  costMap: { type: Object, default: () => ({}) },
  advancedMode: { type: Boolean, default: false },
  opportunityEnabled: { type: Boolean, default: false },
});

const totalCount = computed(() => props.assets.length);
const activeCount = computed(() => props.assets.filter((a) => a.status !== '已退役').length);

// 总持有成本 = Σ(服役中资产的 总成本：买入价 + 累计维修费 + 机会成本总额，不含残值)
// 机会成本是否计入随开关（showOpp）走，与今日成本 / 卡片日均口径统一。
// 已退役物品不计入当前账本（其成本历史在详情页查看）。
const totalHoldingCost = computed(() =>
  props.assets
    .filter((a) => a.status !== '已退役')
    .reduce((s, a) => s + totalCost(a, props.costMap[a.id] || 0, showOpp.value), 0)
);

// 今日成本 = Σ(服役中物品的单日持有成本)，含/不含机会成本随开关（与卡片口径一致）。
const showOpp = computed(() => props.advancedMode && props.opportunityEnabled);
const todayCost = computed(() =>
  props.assets
    .filter((a) => a.status !== '已退役')
    .reduce((s, a) => s + dailyCostBreakdown(a, props.costMap[a.id] || 0, showOpp.value).value, 0)
);

// 最吃灰 Top3（仅服役中，按吃灰指数降序）；简洁模式下不展示名称
const topDust = computed(() =>
  props.assets
    .filter((a) => a.status !== '已退役')
    .sort((a, b) => dustIndex(b) - dustIndex(a))
    .slice(0, 3)
);

function repairsOf(id) {
  return props.costMap[id] || 0;
}
</script>

<template>
  <div class="space-y-3">
    <!-- 紧凑摘要条（始终显示） -->
    <div class="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-4 text-white shadow-xl flex items-center justify-between gap-2">
      <div class="text-center flex-1">
        <p class="text-[9px] font-bold opacity-80 uppercase tracking-widest">今日成本</p>
        <p class="text-lg font-mono font-black">{{ fmtMoney(todayCost) }}</p>
      </div>
      <div class="w-px h-8 bg-white/20"></div>
      <div class="text-center flex-1">
        <p class="text-[9px] font-bold opacity-80 uppercase tracking-widest">总持有成本</p>
        <p class="text-lg font-mono font-black">{{ fmtMoney(totalHoldingCost) }}</p>
      </div>
      <!-- 取消吃灰排行榜：M2 补丁要求仅保留「总资产数 + 总持有成本」
      <div v-if="advancedMode" class="w-px h-8 bg-white/20"></div>
      <div v-if="advancedMode" class="text-center flex-1">
        <p class="text-[9px] font-bold opacity-80 uppercase tracking-widest">最吃灰</p>
        <p class="text-sm font-black truncate px-1">{{ topDust[0]?.name || '—' }}</p>
      </div>
      -->
    </div>

    <!-- 两个小卡 -->
    <div class="grid grid-cols-2 gap-3">
      <div class="bg-white border border-slate-100 p-3 rounded-2xl shadow-sm">
        <span class="text-[9px] text-slate-400 font-bold uppercase">共拥有</span>
        <div class="text-lg font-mono font-black text-slate-700">{{ activeCount }}<span class="text-[9px] ml-0.5 font-normal opacity-40">件</span></div>
      </div>
      <div class="bg-white border border-slate-100 p-3 rounded-2xl shadow-sm">
        <span class="text-[9px] text-slate-400 font-bold uppercase">已退役</span>
        <div class="text-lg font-mono font-black text-slate-700">{{ totalCount - activeCount }}<span class="text-[9px] ml-0.5 font-normal opacity-40">件</span></div>
      </div>
    </div>

    <!-- 取消吃灰排行榜：M2 补丁要求不再展示「最吃灰 Top3」，仅保留总资产/总持有成本
    <div v-if="advancedMode" class="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm" v-show="topDust.length">
      <div class="flex items-center gap-1.5 mb-2">
        <span class="text-base">🕸️</span>
        <span class="text-[10px] font-black text-slate-500 uppercase tracking-widest">最吃灰 Top 3</span>
      </div>
      <div class="space-y-2">
        <div v-for="(a, i) in topDust" :key="a.id" class="flex items-center gap-2">
          <span class="w-5 h-5 flex items-center justify-center rounded-full bg-rose-50 text-rose-500 text-[10px] font-black">{{ i + 1 }}</span>
          <span class="flex-1 truncate text-xs font-bold text-slate-700">{{ a.name }}</span>
          <span class="text-[10px] font-black" :class="(Number(a.usage_count)||0) > 0 ? 'text-rose-500' : 'text-slate-300'">{{ (Number(a.usage_count) || 0) > 0 ? dustLabel(a) : '未记录' }}</span>
        </div>
      </div>
    </div>
    -->
  </div>
</template>

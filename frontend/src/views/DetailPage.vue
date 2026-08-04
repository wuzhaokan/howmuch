<script setup>
import { computed } from 'vue';
import { useUi } from '../composables/useUi';
import {
  dailyCostBreakdown,
  perUseCost,
  dustIndex,
  dustLabel,
  happinessIndex,
  projectedTotalCost,
  fmtMoney,
} from '../composables/useCalculations';
import { categoryIcon, STATUS_RETIRED, renderStars, emotionLabel } from '../constants';
import CostEntries from '../components/CostEntries.vue';

const props = defineProps({
  asset: { type: Object, required: true },
  costMap: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['edit', 'back', 'count']);

const { advancedMode, opportunityEnabled } = useUi();

const a = computed(() => props.asset);
const repairs = computed(() => props.costMap[a.value.id] || 0);
const retired = computed(() => a.value.status === STATUS_RETIRED);
const showOpp = computed(() => advancedMode.value && opportunityEnabled.value);

const bd = computed(() => dailyCostBreakdown(a.value, repairs.value, showOpp.value));
const perUse = computed(() => perUseCost(a.value));
const dust = computed(() => dustLabel(a.value));
const happiness = computed(() => happinessIndex(a.value));
const emotion = computed(() => emotionLabel(happiness.value));
const projected = computed(() => projectedTotalCost(a.value, repairs.value));

const hasUsage = computed(() => (Number(a.value.usage_count) || 0) > 0);
const expectStars = computed(() => renderStars(a.value.expectation_score));
const satisStars = computed(() => renderStars(a.value.satisfaction_score));

// 残值 / 退役结算展示
const resaleText = computed(() => {
  if (retired.value) return '实际退役结算 ¥' + fmtMoney(a.value.retired_price || 0);
  if ((Number(a.value.resale_value) || 0) > 0) return '预估退役残值 ¥' + fmtMoney(a.value.resale_value);
  return '预估退役残值 ¥0（未填写）';
});
</script>

<template>
  <div class="fixed inset-0 z-40 flex justify-center bg-slate-900/30 backdrop-blur-sm">
    <div class="w-full max-w-md h-full bg-white flex flex-col shadow-2xl overflow-hidden">
      <!-- 头部 -->
      <div class="px-5 py-3 border-b flex justify-between items-center sticky top-0 z-10 bg-white">
        <button class="w-10 h-10 flex items-center justify-center bg-slate-50 rounded-full text-slate-600" @click="emit('back')">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <h2 class="text-sm font-black tracking-widest uppercase flex-1 text-center">资产详情</h2>
        <div class="w-10"></div>
      </div>

      <div class="flex-1 overflow-y-auto px-5 py-5 space-y-5 no-scrollbar">
        <!-- 头部信息 -->
        <div class="flex items-center gap-3">
          <div class="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-slate-50 border border-slate-100">{{ categoryIcon(a.category) }}</div>
          <div class="flex-1 min-w-0">
            <h3 class="font-bold text-slate-800 truncate">{{ a.name }}</h3>
            <div class="flex items-center gap-1.5 mt-1">
              <span class="text-[10px] font-bold" :class="retired ? 'text-rose-400' : 'text-emerald-500'">
                {{ retired ? '● 已退役' : '● 使用中' }}
              </span>
              <span class="text-[10px] text-slate-400">· {{ a.category }}</span>
            </div>
          </div>
        </div>

        <!-- 关键指标：日均持有成本（始终显示） -->
        <div class="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-4 text-white shadow-xl">
          <span class="text-[10px] font-bold opacity-80 uppercase tracking-widest">{{ bd.label }}</span>
          <div class="flex items-baseline gap-1 mt-0.5">
            <span class="text-[10px] opacity-70">{{ bd.isEstimate ? '≈ ' : '' }}</span>
            <span class="text-3xl font-mono font-black tracking-tighter">{{ fmtMoney(bd.value) }}</span>
            <span class="text-xs opacity-70">/天</span>
          </div>
          <p v-if="showOpp" class="text-[11px] opacity-90 mt-1 font-mono">含机会成本 {{ fmtMoney(bd.opp) }}/天</p>
        </div>

        <!-- 高级模式才显示的次要指标 -->
        <template v-if="advancedMode">
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-slate-50 rounded-2xl p-3">
              <span class="text-[9px] text-slate-400 font-bold uppercase">吃灰指数</span>
              <div class="text-lg font-mono font-black text-slate-800 mt-0.5">{{ hasUsage ? dust : '—' }}</div>
            </div>
            <div class="bg-slate-50 rounded-2xl p-3">
              <span class="text-[9px] text-slate-400 font-bold uppercase">单次使用成本</span>
              <div class="text-lg font-mono font-black text-slate-800 mt-0.5">{{ fmtMoney(perUse) }}</div>
            </div>
          </div>

          <div class="bg-slate-50 rounded-2xl p-3 flex justify-between items-center">
            <span class="text-[10px] text-slate-400 font-bold uppercase">预期总成本（预测演习）</span>
            <span class="text-sm font-mono font-black text-slate-700">{{ fmtMoney(projected) }}</span>
          </div>
        </template>

        <!-- 购买信息 -->
        <div class="bg-white border border-slate-100 rounded-2xl p-4 space-y-1.5 text-xs text-slate-500">
          <p>购买信息：<span class="font-mono font-bold text-slate-700">{{ (a.purchase_date || '').slice(0, 10) }}</span> · 购入 <span class="font-mono font-bold text-slate-700">{{ fmtMoney(a.purchase_price) }}</span></p>
          <p>预期持有：<span class="font-mono font-bold text-slate-700">{{ a.expected_years || 0 }} 年</span> · 机会成本利率：<span class="font-mono font-bold text-slate-700">{{ a.opportunity_rate || 0 }}%</span></p>
          <p>{{ resaleText }}</p>
        </div>

        <!-- 评价（高级模式） -->
        <div v-if="advancedMode" class="bg-white border border-slate-100 rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black uppercase text-slate-400">期待值</span>
            <div class="flex items-center gap-2">
              <span class="text-amber-400 text-lg tracking-tight">{{ expectStars.map((s) => (s ? '★' : '☆')).join('') }}</span>
            </div>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black uppercase text-slate-400">满意度</span>
            <span class="text-amber-400 text-lg tracking-tight">{{ satisStars.map((s) => (s ? '★' : '☆')).join('') }}</span>
          </div>
          <div class="flex items-center justify-between pt-1 border-t border-slate-100">
            <span class="text-[10px] font-black uppercase text-slate-400">幸福指数</span>
            <span class="text-sm font-black px-2 py-0.5 rounded-full" :class="emotion.cls">{{ emotion.label }}</span>
          </div>
        </div>

        <!-- 成本流水（只读） -->
        <div class="border-t border-slate-100 pt-4">
          <CostEntries :asset-id="a.id" :readonly="true" />
        </div>
      </div>

      <!-- 底部操作 -->
      <div class="p-5 border-t flex gap-3 bg-white sticky bottom-0 z-10">
        <button class="flex-1 h-14 rounded-2xl bg-slate-900 text-white font-black text-sm tracking-widest shadow-xl active:scale-95" @click="emit('edit')">
          编辑此资产
        </button>
      </div>
    </div>
  </div>
</template>

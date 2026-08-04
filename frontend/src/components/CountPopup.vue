<script setup>
import { ref, computed } from 'vue';
import { USAGE_UNITS } from '../constants';

const props = defineProps({
  asset: { type: Object, required: true },
});
const emit = defineEmits(['confirm', 'close']);

const delta = ref(1); // 默认累加 1，允许填 0（这周没用）

const current = computed(() => Number(props.asset?.usage_count) || 0);
const unit = computed(() => props.asset?.usage_unit || '次');
const next = computed(() => Math.max(0, current.value + Number(delta.value || 0)));

function ok() {
  emit('confirm', Number(delta.value || 0));
}
</script>

<template>
  <div class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm" @click.self="emit('close')">
    <div class="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl">
      <div class="flex items-center gap-2">
        <span class="text-xl">📊</span>
        <h3 class="font-black text-slate-800">更新 {{ asset?.name }} 使用情况</h3>
      </div>

      <div class="bg-slate-50 rounded-2xl p-3 text-xs text-slate-500 space-y-0.5">
        <p>当前累计：<span class="font-mono font-black text-slate-700">{{ current }} {{ unit }}</span></p>
        <p class="opacity-70">建议每周更新一次</p>
      </div>

      <div class="space-y-1.5">
        <label class="text-[10px] font-black uppercase opacity-40 ml-1">最近这段时间用了多少次？（{{ unit }}）</label>
        <input
          v-model.number="delta"
          type="number"
          min="0"
          step="1"
          class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm font-mono"
        />
      </div>

      <p class="text-xs text-slate-400">
        忘记具体数字？填个大概就行。这次填 <span class="font-mono font-black text-slate-600">{{ delta || 0 }}</span>，
        总数会变成 <span class="font-mono font-black text-slate-600">{{ next }}</span>。
      </p>

      <div class="flex gap-3">
        <button class="flex-1 h-12 rounded-2xl bg-slate-100 text-slate-500 font-black text-sm active:scale-95" @click="emit('close')">取消</button>
        <button class="flex-1 h-12 rounded-2xl bg-blue-600 text-white font-black text-sm shadow-lg active:scale-95" @click="ok">确认累加</button>
      </div>
    </div>
  </div>
</template>

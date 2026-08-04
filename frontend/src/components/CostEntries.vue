<script setup>
import { ref, onMounted, watch } from 'vue';
import dayjs from 'dayjs';
import { usePocketBase } from '../composables/usePocketBase';
import { COST_TYPES } from '../constants';
import { fmtMoney } from '../composables/useCalculations';

const props = defineProps({
  assetId: { type: String, required: true },
  readonly: { type: Boolean, default: false },
});
const emit = defineEmits(['changed']);

const { listCostEntries, saveCostEntry, deleteCostEntry } = usePocketBase();

const entries = ref([]);
const loading = ref(false);
const form = ref({
  occurred_date: dayjs().format('YYYY-MM-DD'),
  type: COST_TYPES[0],
  amount: 0,
  note: '',
});
const error = ref('');

async function load() {
  loading.value = true;
  try {
    entries.value = await listCostEntries(props.assetId);
  } catch (e) {
    error.value = '加载流水失败';
  } finally {
    loading.value = false;
  }
}

async function add() {
  error.value = '';
  const amount = Number(form.value.amount) || 0;
  if (amount <= 0) {
    error.value = '金额必须大于 0';
    return;
  }
  try {
    await saveCostEntry({
      asset_id: props.assetId,
      occurred_date: form.value.occurred_date,
      type: form.value.type,
      amount,
      note: form.value.note || '',
    });
    form.value = {
      occurred_date: dayjs().format('YYYY-MM-DD'),
      type: COST_TYPES[0],
      amount: 0,
      note: '',
    };
    await load();
    emit('changed');
  } catch (e) {
    error.value = '添加失败：' + (e?.message || '');
  }
}

async function remove(id) {
  if (!confirm('删除这条流水？')) return;
  try {
    await deleteCostEntry(id);
    await load();
    emit('changed');
  } catch (e) {
    error.value = '删除失败';
  }
}

onMounted(load);
watch(() => props.assetId, load);

const total = () => entries.value.reduce((s, e) => s + (Number(e.amount) || 0), 0);
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between">
      <h4 class="text-xs font-black uppercase tracking-widest text-slate-400">成本流水（维修 / 配件 / 安装 / 税费）</h4>
      <span class="text-xs font-mono font-black text-slate-700">{{ fmtMoney(total()) }}</span>
    </div>

    <p v-if="error" class="text-xs text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{{ error }}</p>

    <!-- 列表 -->
    <div v-if="loading" class="text-center text-slate-300 text-xs py-4">加载中…</div>
    <div v-else-if="entries.length === 0" class="text-center text-slate-400 text-xs py-4">
      还没有成本流水，在编辑页面添加第一笔
    </div>
    <div v-else class="space-y-2">
      <div v-for="e in entries" :key="e.id" class="flex items-center gap-3 bg-slate-50 rounded-2xl px-4 py-3">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-black text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-full">{{ e.type }}</span>
            <span class="text-[10px] text-slate-400 font-mono">{{ (e.occurred_date || '').slice(0, 10) }}</span>
          </div>
          <p v-if="e.note" class="text-xs text-slate-500 truncate mt-1">{{ e.note }}</p>
        </div>
        <span class="text-sm font-mono font-black text-slate-700">{{ fmtMoney(e.amount) }}</span>
        <button class="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:text-rose-500" @click="remove(e.id)">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>

    <!-- 添加表单（只读模式隐藏） -->
    <div v-if="!readonly" class="bg-white border border-slate-100 rounded-2xl p-4 space-y-3">
      <div class="grid grid-cols-2 gap-3">
        <div class="space-y-1">
          <label class="text-[9px] font-black uppercase opacity-40">日期</label>
          <input v-model="form.occurred_date" type="date" class="w-full bg-slate-50 rounded-xl py-2.5 px-3 outline-none font-bold text-[12px]" />
        </div>
        <div class="space-y-1">
          <label class="text-[9px] font-black uppercase opacity-40">类型</label>
          <select v-model="form.type" class="w-full bg-slate-50 rounded-xl py-2.5 px-3 outline-none font-bold text-[12px]">
            <option v-for="t in COST_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div class="space-y-1">
          <label class="text-[9px] font-black uppercase opacity-40">金额</label>
          <input v-model.number="form.amount" type="number" min="0" step="0.01" class="w-full bg-slate-50 rounded-xl py-2.5 px-3 outline-none font-bold text-[12px]" placeholder="0" />
        </div>
        <div class="space-y-1">
          <label class="text-[9px] font-black uppercase opacity-40">备注</label>
          <input v-model="form.note" type="text" class="w-full bg-slate-50 rounded-xl py-2.5 px-3 outline-none font-bold text-[12px]" placeholder="选填" />
        </div>
      </div>
      <button class="w-full py-3 rounded-xl bg-indigo-600 text-white text-xs font-black tracking-widest active:scale-95" @click="add">
        + 添加一笔流水
      </button>
    </div>
  </div>
</template>

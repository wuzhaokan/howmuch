<script setup>
import { ref, reactive, computed, watch } from 'vue';
import dayjs from 'dayjs';
import { usePocketBase } from '../composables/usePocketBase';
import { CATEGORIES, STATUSES, STATUS_ACTIVE, STATUS_RETIRED, EXPECTED_YEARS_OPTIONS, USAGE_UNITS, emotionLabel } from '../constants';
import { happinessIndex, fmtMoney } from '../composables/useCalculations';
import StarRating from './StarRating.vue';
import CostEntries from './CostEntries.vue';
import CountPopup from './CountPopup.vue';

const props = defineProps({
  asset: { type: Object, default: null }, // null = 新建
});
const emit = defineEmits(['saved', 'close']);

const { saveAsset, deleteAsset, bumpUsage } = usePocketBase();
const saving = ref(false);
const error = ref('');

function blank() {
  return {
    id: null,
    name: '',
    category: CATEGORIES[0],
    status: STATUS_ACTIVE,
    purchase_date: dayjs().format('YYYY-MM-DD'),
    purchase_price: 0,
    expected_years: 3,
    resale_value: 0,
    usage_count: 0,
    usage_unit: USAGE_UNITS[0],
    expectation_score: 0,
    satisfaction_score: 0,
    opportunity_rate: 0,
    retired_date: dayjs().format('YYYY-MM-DD'),
    retired_price: 0,
  };
}

const form = reactive(blank());
const isEdit = computed(() => !!props.asset);

watch(
  () => props.asset,
  (a) => {
    const b = blank();
    if (a) {
      Object.assign(b, {
        id: a.id,
        name: a.name || '',
        category: a.category || CATEGORIES[0],
        status: a.status || STATUS_ACTIVE,
        purchase_date: (a.purchase_date || '').slice(0, 10) || b.purchase_date,
        purchase_price: Number(a.purchase_price) || 0,
        expected_years: Number(a.expected_years) || 0,
        resale_value: Number(a.resale_value) || 0,
        usage_count: Number(a.usage_count) || 0,
        usage_unit: a.usage_unit || USAGE_UNITS[0],
        expectation_score: Math.min(10, Math.max(0, Number(a.expectation_score) || 0)),
        satisfaction_score: Math.min(10, Math.max(0, Number(a.satisfaction_score) || 0)),
        opportunity_rate: Number(a.opportunity_rate) || 0,
        retired_date: (a.retired_date || '').slice(0, 10) || b.retired_date,
        retired_price: Number(a.retired_price) || 0,
      });
    }
    Object.assign(form, b);
    error.value = '';
  },
  { immediate: true }
);

const isRetired = computed(() => form.status === STATUS_RETIRED);
const happiness = computed(() => happinessIndex(form));
const emotion = computed(() => emotionLabel(happiness.value));

// ---- 计数弹窗（仅编辑已有资产时可用） ----
const showCount = ref(false);
async function onCount(delta) {
  showCount.value = false;
  if (!form.id) return;
  try {
    const updated = await bumpUsage(form.id, delta);
    form.usage_count = Number(updated.usage_count) || 0;
  } catch (e) {
    error.value = '更新使用次数失败：' + (e?.message || '');
  }
}

// ---- 退役弹窗 ----
const showRetire = ref(false);
const retireDate = ref(dayjs().format('YYYY-MM-DD'));
const retirePrice = ref(0);
function openRetire() {
  retireDate.value = dayjs().format('YYYY-MM-DD');
  retirePrice.value = 0;
  showRetire.value = true;
}
async function confirmRetire() {
  showRetire.value = false;
  saving.value = true;
  error.value = '';
  const payload = {
    id: form.id,
    name: (form.name || '').trim() || '未命名资产',
    category: form.category,
    status: STATUS_RETIRED,
    purchase_date: form.purchase_date,
    purchase_price: Number(form.purchase_price) || 0,
    expected_years: Number(form.expected_years) || 0,
    resale_value: Number(form.resale_value) || 0,
    usage_count: Math.max(0, Math.floor(Number(form.usage_count) || 0)),
    usage_unit: form.usage_unit,
    expectation_score: Math.min(10, Math.max(1, Math.floor(Number(form.expectation_score) || 1))),
    satisfaction_score: Math.min(10, Math.max(1, Math.floor(Number(form.satisfaction_score) || 1))),
    opportunity_rate: Math.min(100, Math.max(0, Number(form.opportunity_rate) || 0)),
    retired_date: retireDate.value,
    retired_price: Number(retirePrice.value) || 0,
  };
  try {
    await saveAsset(payload);
    emit('saved');
  } catch (e) {
    error.value = '退役失败：' + (e?.message || '');
  } finally {
    saving.value = false;
  }
}

function buildPayload() {
  const willRetire = form.status === STATUS_RETIRED;
  return {
    name: (form.name || '').trim(),
    category: form.category,
    status: form.status,
    purchase_date: form.purchase_date,
    purchase_price: Number(form.purchase_price) || 0,
    expected_years: Number(form.expected_years) || 0,
    resale_value: Number(form.resale_value) || 0,
    usage_count: Math.max(0, Math.floor(Number(form.usage_count) || 0)),
    usage_unit: form.usage_unit,
    expectation_score: Math.min(10, Math.max(1, Math.floor(Number(form.expectation_score) || 1))),
    satisfaction_score: Math.min(10, Math.max(1, Math.floor(Number(form.satisfaction_score) || 1))),
    opportunity_rate: Math.min(100, Math.max(0, Number(form.opportunity_rate) || 0)),
    retired_date: willRetire ? form.retired_date : null,
    retired_price: willRetire ? Number(form.retired_price) || 0 : 0,
  };
}

async function save() {
  error.value = '';
  if (!form.name || !form.name.trim()) {
    error.value = '请填写资产名称';
    return;
  }
  if (!form.category) {
    error.value = '请选择分类';
    return;
  }
  if (isRetired.value && !form.retired_date) {
    error.value = '退役状态请填写退役日期';
    return;
  }
  const payload = buildPayload();
  if (form.id) payload.id = form.id;

  saving.value = true;
  try {
    await saveAsset(payload);
    emit('saved');
  } catch (e) {
    error.value = '保存失败：' + (e?.message || '请检查网络或登录状态');
  } finally {
    saving.value = false;
  }
}

async function remove() {
  if (!form.id) return;
  if (!confirm('确定删除这条资产吗？其下的成本流水也会一并删除。')) return;
  saving.value = true;
  try {
    await deleteAsset(form.id);
    emit('saved');
  } catch (e) {
    error.value = '删除失败：' + (e?.message || '');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex justify-center bg-slate-900/30 backdrop-blur-sm">
    <div class="w-full max-w-md h-full bg-white flex flex-col shadow-2xl overflow-hidden">
      <!-- 头部 -->
      <div class="px-5 py-3 border-b flex justify-between items-center bg-white sticky top-0 z-10">
        <button class="w-10 h-10 flex items-center justify-center bg-slate-50 rounded-full text-slate-600" @click="emit('close')">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <h2 class="text-sm font-black tracking-widest uppercase flex-1 text-center">{{ isEdit ? '编辑资产' : '添加资产' }}</h2>
        <div class="w-10"></div>
      </div>

      <!-- 表单主体 -->
      <div class="flex-1 overflow-y-auto px-5 py-6 space-y-6 no-scrollbar">
        <p v-if="error" class="text-xs text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{{ error }}</p>

        <!-- 基础信息 -->
        <section class="space-y-4">
          <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-400">基础信息</h3>

          <div class="space-y-1.5">
            <label class="text-[10px] font-black uppercase opacity-40 ml-1">资产名称</label>
            <input v-model="form.name" type="text" class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm" placeholder="例如：MacBook Pro" />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label class="text-[10px] font-black uppercase opacity-40 ml-1">分类</label>
              <select v-model="form.category" class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm">
                <option v-for="c in CATEGORIES" :key="c" :value="c">{{ c }}</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label class="text-[10px] font-black uppercase opacity-40 ml-1">购买日期</label>
              <input v-model="form.purchase_date" type="date" class="w-full bg-slate-50 rounded-2xl py-3 px-4 outline-none font-bold text-[13px]" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label class="text-[10px] font-black uppercase opacity-40 ml-1">购入价格</label>
              <input v-model.number="form.purchase_price" type="number" min="0" step="0.01" class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm" placeholder="0" />
              <p class="text-[10px] text-slate-400 ml-1">如果是获赠或抽奖所得，填 0 即可</p>
            </div>
            <div class="space-y-1.5">
              <label class="text-[10px] font-black uppercase opacity-40 ml-1">预期持有年限</label>
              <select v-model.number="form.expected_years" class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm">
                <option v-for="y in EXPECTED_YEARS_OPTIONS" :key="y" :value="y">{{ y }} 年</option>
                <option :value="0">不填</option>
              </select>
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-[10px] font-black uppercase opacity-40 ml-1">预估退役残值</label>
            <p class="text-[10px] text-slate-400 ml-1">用完后大概还值多少钱？不知道填 0</p>
            <input v-model.number="form.resale_value" type="number" min="0" class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm" placeholder="0" />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label class="text-[10px] font-black uppercase opacity-40 ml-1">使用次数（累计）</label>
              <div class="flex gap-2">
                <input v-model.number="form.usage_count" type="number" min="0" step="1" class="flex-1 min-w-0 bg-slate-50 rounded-2xl py-3.5 px-4 outline-none font-bold text-sm font-mono" />
                <button v-if="isEdit" class="px-3 rounded-2xl bg-slate-100 text-lg" title="快捷更新使用次数" @click="showCount = true">📊</button>
              </div>
            </div>
            <div class="space-y-1.5">
              <label class="text-[10px] font-black uppercase opacity-40 ml-1">使用计量单位</label>
              <select v-model="form.usage_unit" class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm">
                <option v-for="u in USAGE_UNITS" :key="u" :value="u">{{ u }}</option>
              </select>
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-[10px] font-black uppercase opacity-40 ml-1">机会成本利率（%，默认 0）</label>
            <input v-model.number="form.opportunity_rate" type="number" min="0" max="100" class="w-full bg-slate-50 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm" placeholder="0" />
          </div>
        </section>

        <!-- 评价 -->
        <section class="space-y-4 border-t border-slate-100 pt-5">
          <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-400">评价</h3>

          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-500">购买前期待值</span>
            <StarRating v-model="form.expectation_score" />
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-500">当前满意度</span>
            <StarRating v-model="form.satisfaction_score" />
          </div>
          <div class="flex items-center justify-between bg-slate-50 rounded-2xl px-4 py-3">
            <span class="text-[10px] font-black uppercase text-slate-400">幸福指数（自动）</span>
            <span class="text-sm font-black px-2 py-0.5 rounded-full" :class="emotion.cls">{{ emotion.label }}</span>
          </div>
        </section>

        <!-- 成本流水管理（仅编辑已有资产） -->
        <section v-if="isEdit" class="border-t border-slate-100 pt-5">
          <CostEntries :asset-id="form.id" @changed="$emit('saved')" />
        </section>

        <!-- 生命周期操作 -->
        <section class="border-t border-slate-100 pt-5 space-y-3">
          <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-400">生命周期操作</h3>
          <button v-if="!isRetired" class="w-full h-12 rounded-2xl bg-amber-50 text-amber-600 font-black text-sm tracking-widest active:scale-95" @click="openRetire">
            退役此资产
          </button>
          <button v-if="isEdit" class="w-full h-12 rounded-2xl bg-rose-50 text-rose-500 font-black text-sm tracking-widest active:scale-95" @click="remove" :disabled="saving">
            删除此资产
          </button>
        </section>
      </div>

      <!-- 底部保存 -->
      <div class="p-5 border-t flex gap-3 bg-white sticky bottom-0 z-10">
        <button class="flex-1 h-14 rounded-2xl bg-slate-900 text-white font-black text-sm tracking-widest shadow-xl active:scale-95 disabled:opacity-50" @click="save" :disabled="saving">
          {{ saving ? '保存中…' : '保存' }}
        </button>
      </div>
    </div>

    <!-- 计数弹窗 -->
    <CountPopup v-if="showCount" :asset="form" @confirm="onCount" @close="showCount = false" />

    <!-- 退役弹窗 -->
    <div v-if="showRetire" class="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm" @click.self="showRetire = false">
      <div class="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl">
        <h3 class="font-black text-slate-800">🛑 退役 {{ form.name }}</h3>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-[10px] font-black uppercase opacity-40 ml-1">退役日期</label>
            <input v-model="retireDate" type="date" class="w-full bg-slate-50 rounded-2xl py-3 px-4 outline-none font-bold text-[13px]" />
          </div>
          <div class="space-y-1.5">
            <label class="text-[10px] font-black uppercase opacity-40 ml-1">实际退役结算金额</label>
            <input v-model.number="retirePrice" type="number" min="0" class="w-full bg-slate-50 rounded-2xl py-3.5 px-4 outline-none font-bold text-sm" placeholder="0" />
          </div>
        </div>
        <div class="flex gap-3">
          <button class="flex-1 h-12 rounded-2xl bg-slate-100 text-slate-500 font-black text-sm active:scale-95" @click="showRetire = false">取消</button>
          <button class="flex-1 h-12 rounded-2xl bg-amber-500 text-white font-black text-sm active:scale-95" @click="confirmRetire">确认退役</button>
        </div>
      </div>
    </div>
  </div>
</template>

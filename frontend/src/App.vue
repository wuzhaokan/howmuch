<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { usePocketBase, isLoggedIn, currentUser } from './composables/usePocketBase';
import { useUi } from './composables/useUi';
import { costMapFromEntries } from './composables/useCalculations';
import LoginPage from './views/LoginPage.vue';
import StatsPanel from './components/StatsPanel.vue';
import AssetsList from './components/AssetsList.vue';
import AssetForm from './components/AssetForm.vue';
import DetailPage from './views/DetailPage.vue';
import CountPopup from './components/CountPopup.vue';
import AdminPanel from './components/AdminPanel.vue';

const { listAssets, listCostEntries, logout, bumpUsage } = usePocketBase();
const { advancedMode, opportunityEnabled, isAdmin, loadRegistrationOpen } = useUi();

const assets = ref([]);
const entries = ref([]);
const loading = ref(false);

const costMap = computed(() => costMapFromEntries(entries.value));

// ---- 视图导航：home / detail / edit ----
const view = ref('home');
const selectedId = ref(null);
const selectedAsset = computed(() => assets.value.find((a) => a.id === selectedId.value) || null);

const showCount = ref(false);
const showAdmin = ref(false);

async function loadData() {
  loading.value = true;
  try {
    const [a, e] = await Promise.all([listAssets(), listCostEntries()]);
    assets.value = a;
    entries.value = e;
  } catch (err) {
    console.error('加载数据失败', err);
  } finally {
    loading.value = false;
  }
}

function refreshCost() {
  listCostEntries().then((e) => (entries.value = e));
}

function openAdd() { selectedId.value = null; view.value = 'edit'; }
function openDetail(id) { selectedId.value = id; view.value = 'detail'; }
function openEdit(id) { selectedId.value = id; view.value = 'edit'; }
function goHome() { view.value = 'home'; selectedId.value = null; }
function openCount(asset) { selectedId.value = asset.id; showCount.value = true; }

async function onCount(delta) {
  const id = selectedId.value;
  showCount.value = false;
  if (!id) return;
  try {
    await bumpUsage(id, delta);
    await loadData();
  } catch (e) {
    console.error('计数失败', e);
  }
}

async function onSaved() {
  // 保存后回到详情页（编辑/新建都落到该资产详情）
  await loadData();
  if (selectedId.value) view.value = 'detail';
  else goHome();
}

function onFormClose() {
  // 编辑页取消 / 关闭：回到上一页
  if (selectedAsset.value) view.value = 'detail';
  else goHome();
}

function doLogout() {
  logout();
  assets.value = [];
  entries.value = [];
  goHome();
}

watch(isLoggedIn, (v) => {
  if (v) {
    loadData();
    loadRegistrationOpen();
  }
});

onMounted(() => {
  loadRegistrationOpen(); // 公开读取，登录前也加载（决定注册入口是否可见）
  if (isLoggedIn.value) {
    loadData();
  }
});
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
    <!-- 未登录 -->
    <LoginPage v-if="!isLoggedIn" @authenticated="loadData" />

    <!-- 已登录 -->
    <template v-else>
      <header class="bg-white sticky top-0 z-30 border-b border-slate-100 shadow-sm">
        <div class="max-w-5xl mx-auto px-4 py-2.5 flex justify-between items-center gap-2">
          <div class="flex items-center gap-2">
            <h1 class="text-base font-black tracking-tight">HowMuch</h1>
          </div>

          <div class="flex items-center gap-2">
            <!-- 模式切换：简洁 / 高级 -->
            <div class="flex items-center bg-slate-100 rounded-full p-0.5 text-[11px] font-black">
              <button
                class="px-2.5 py-1 rounded-full transition-all"
                :class="!advancedMode ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400'"
                @click="advancedMode = false"
              >简洁</button>
              <button
                class="px-2.5 py-1 rounded-full transition-all"
                :class="advancedMode ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400'"
                @click="advancedMode = true"
              >高级</button>
            </div>

            <!-- 机会成本开关（仅高级模式显示） -->
            <button
              v-if="advancedMode"
              type="button"
              class="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-black transition-all"
              :class="opportunityEnabled ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-400'"
              title="把机会成本计入日均成本"
              @click="opportunityEnabled = !opportunityEnabled"
            >
              <span>机会成本</span>
              <span class="w-4 h-4 rounded-full bg-white/80 flex items-center justify-center text-[8px]">{{ opportunityEnabled ? '✓' : '' }}</span>
            </button>

            <span class="text-xs text-slate-400 truncate max-w-[28vw] hidden sm:inline">{{ currentUser?.email }}</span>

            <!-- 管理员入口 -->
            <button v-if="isAdmin" class="w-9 h-9 flex items-center justify-center rounded-xl bg-amber-50 text-amber-500 hover:text-amber-600" title="用户管理" @click="showAdmin = true">
              🔧
            </button>

            <button class="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:text-slate-600" title="退出登录" @click="doLogout">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>
            </button>
          </div>
        </div>
      </header>

      <main class="max-w-5xl mx-auto p-4 space-y-4">
        <StatsPanel :assets="assets" :cost-map="costMap" :advanced-mode="advancedMode" :opportunity-enabled="opportunityEnabled" />

        <p v-if="loading" class="text-center text-slate-300 text-sm py-8">加载中…</p>
        <AssetsList
          :assets="assets"
          :cost-map="costMap"
          :advanced-mode="advancedMode"
          :opportunity-enabled="opportunityEnabled"
          @add="openAdd"
          @select="openDetail"
          @edit="openEdit"
          @count="openCount"
        />

        <button class="w-full h-14 rounded-2xl bg-slate-900 text-white font-black text-sm tracking-widest shadow-xl active:scale-95" @click="openAdd">
          + 新拥有
        </button>
      </main>

      <!-- 详情页（只读） -->
      <DetailPage
        v-if="view === 'detail' && selectedAsset"
        :asset="selectedAsset"
        :cost-map="costMap"
        @edit="openEdit(selectedAsset.id)"
        @back="goHome"
        @count="openCount"
      />

      <!-- 编辑页（新建 / 编辑 / 退役 / 删除） -->
      <AssetForm
        v-if="view === 'edit'"
        :asset="selectedAsset"
        @saved="onSaved"
        @close="onFormClose"
      />

      <!-- 计数弹窗 -->
      <CountPopup v-if="showCount && selectedAsset" :asset="selectedAsset" @confirm="onCount" @close="showCount = false" />

      <!-- 管理员面板 -->
      <AdminPanel :open="showAdmin" @close="showAdmin = false" @changed="loadRegistrationOpen" />
    </template>
  </div>
</template>

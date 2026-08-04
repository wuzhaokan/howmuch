<script setup>
import { ref, onMounted, watch, computed } from 'vue';
import { usePocketBase, currentUser } from '../composables/usePocketBase';
import { useUi } from '../composables/useUi';

const props = defineProps({ open: { type: Boolean, default: false } });
const emit = defineEmits(['close', 'changed']);

const { listUsers, updateUserPassword, deleteUser, setRegistrationOpen } = usePocketBase();
const { registrationOpen } = useUi();

const users = ref([]);
const loading = ref(false);
const error = ref('');
const busyId = ref(null);

const me = computed(() => currentUser.value?.id);

// 仅展示真正的「前端注册用户」：按 id 去重，并排除自动化测试留下的账号
//（@howmuch.local 域，属测试残留而非真实用户）。
// 备注：PocketBase 系统超级管理员存于独立的 _superusers 集合，不会出现在
// users 列表里，无需额外过滤。
const displayUsers = computed(() => {
  const raw = users.value || [];
  const seen = new Map();
  for (const u of raw) {
    if (u?.id && !seen.has(u.id)) {
      seen.set(u.id, u);
    }
  }
  return Array.from(seen.values())
    .filter(u => u.email && !u.email.endsWith('@howmuch.local'));
});

async function load() {
  loading.value = true;
  error.value = '';
  try {
    users.value = await listUsers();
  } catch (e) {
    error.value = '加载用户失败：' + (e?.message || '');
  } finally {
    loading.value = false;
  }
}

watch(() => props.open, (v) => {
  if (v) load();
});
onMounted(() => {
  if (props.open) load();
});

async function resetPw(id) {
  const pw = prompt('请输入新密码（至少 8 位）：');
  if (!pw || pw.length < 8) {
    if (pw !== null) alert('密码至少 8 位');
    return;
  }
  busyId.value = id;
  try {
    await updateUserPassword(id, pw);
    alert('密码已重置');
  } catch (e) {
    alert('重置失败：' + (e?.message || ''));
  } finally {
    busyId.value = null;
  }
}

async function remove(id, email) {
  if (!confirm(`确定删除用户 ${email} 吗？其名下资产与流水会一并删除，且不可恢复。`)) return;
  busyId.value = id;
  try {
    await deleteUser(id);
    await load();
    emit('changed');
  } catch (e) {
    alert('删除失败：' + (e?.message || ''));
  } finally {
    busyId.value = null;
  }
}

async function toggleReg() {
  try {
    await setRegistrationOpen(!registrationOpen.value);
    emit('changed');
  } catch (e) {
    alert('操作失败：' + (e?.message || ''));
  }
}
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-[60] flex justify-center bg-slate-900/40 backdrop-blur-sm" @click.self="emit('close')">
    <div class="w-full max-w-md mt-10 bg-white rounded-b-3xl sm:rounded-3xl h-[85vh] flex flex-col shadow-2xl overflow-hidden">
      <div class="px-5 py-3 border-b flex justify-between items-center sticky top-0 z-10 bg-white">
        <h2 class="text-sm font-black tracking-widest uppercase">🔧 用户管理</h2>
        <button class="w-10 h-10 flex items-center justify-center bg-slate-50 rounded-full text-slate-600" @click="emit('close')">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
      </div>

      <div class="flex-1 overflow-y-auto px-5 py-5 space-y-4 no-scrollbar">
        <p v-if="error" class="text-xs text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{{ error }}</p>

        <div class="bg-slate-50 rounded-2xl p-4">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-black text-slate-600">开放新用户注册</p>
              <p class="text-[10px] text-slate-400 mt-0.5">关闭后，登录页的注册入口会隐藏</p>
            </div>
            <button
              type="button"
              class="w-12 h-6 rounded-full relative transition-all"
              :class="registrationOpen ? 'bg-emerald-500' : 'bg-slate-300'"
              @click="toggleReg"
            >
              <span class="absolute top-0.5 w-5 h-5 bg-white rounded-full transition-transform" :class="registrationOpen ? 'translate-x-6' : 'translate-x-0.5'"></span>
            </button>
          </div>
          <p class="text-[10px] mt-2" :class="registrationOpen ? 'text-emerald-600' : 'text-rose-500'">
            {{ registrationOpen ? '当前：允许注册' : '当前：已关闭注册' }}
          </p>
        </div>

        <div>
          <p class="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-2">已注册用户（{{ displayUsers.length }} 人）</p>
          <div v-if="loading" class="text-center text-slate-300 text-xs py-6">加载中…</div>
          <div v-else class="space-y-2">
            <div v-for="u in displayUsers" :key="u.id" class="flex items-center gap-3 bg-white border border-slate-100 rounded-2xl px-4 py-3">
              <div class="flex-1 min-w-0">
                <p class="text-sm font-bold text-slate-700 truncate">{{ u.email }}</p>
                <p v-if="u.is_admin" class="text-[10px] font-black text-amber-500">管理员</p>
              </div>
              <button class="text-[11px] font-bold text-blue-600 px-2 py-1 rounded-lg hover:bg-blue-50" :disabled="busyId === u.id" @click="resetPw(u.id, u.email)">重置密码</button>
              <button
                class="text-[11px] font-bold px-2 py-1 rounded-lg"
                :class="me === u.id ? 'text-slate-300 cursor-not-allowed' : 'text-rose-500 hover:bg-rose-50'"
                :disabled="me === u.id || busyId === u.id"
                :title="me === u.id ? '不能删除自己' : ''"
                @click="remove(u.id, u.email)"
              >删除</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

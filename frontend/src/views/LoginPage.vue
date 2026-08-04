<script setup>
import { ref } from 'vue';
import { usePocketBase } from '../composables/usePocketBase';
import { useUi } from '../composables/useUi';

const emit = defineEmits(['authenticated']);
const { login, register } = usePocketBase();
const { registrationOpen } = useUi();

const mode = ref('login'); // 'login' | 'register'
const email = ref('');
const password = ref('');
const loading = ref(false);
const error = ref('');

async function submit() {
  error.value = '';
  if (!email.value || !password.value) {
    error.value = '请填写邮箱和密码';
    return;
  }
  loading.value = true;
  try {
    if (mode.value === 'login') {
      await login(email.value, password.value);
    } else {
      if (password.value.length < 8) {
        error.value = '密码至少 8 位';
        loading.value = false;
        return;
      }
      await register(email.value, password.value);
    }
    emit('authenticated');
  } catch (e) {
    // PocketBase 返回 400 通常是邮箱已注册 / 密码太弱 / 凭证错误
    error.value = mode.value === 'login' ? '登录失败，邮箱或密码错误' : '注册失败：' + (e?.message || '邮箱可能已被注册');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex flex-col items-center justify-center p-8 text-center bg-slate-50">
    <div class="w-20 h-20 bg-blue-600 rounded-[2rem] shadow-xl shadow-blue-200 flex items-center justify-center mb-6">
      <span class="text-2xl font-black text-white tracking-tight">H</span>
    </div>
    <h2 class="text-xl font-black text-slate-800 mb-1 tracking-tight">HowMuch</h2>
    <p class="text-xs text-slate-400 mb-8">理解拥有的代价</p>

    <div class="w-full max-w-xs space-y-3">
      <input v-model="email" type="email" placeholder="邮箱" class="w-full bg-white border border-slate-100 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm text-center" />
      <input v-model="password" @keyup.enter="submit" type="password" placeholder="密码（至少 8 位）" class="w-full bg-white border border-slate-100 rounded-2xl py-3.5 px-5 outline-none font-bold text-sm text-center" />

      <p v-if="error" class="text-xs text-rose-600">{{ error }}</p>

      <button
        class="w-full h-14 bg-slate-900 text-white rounded-2xl font-black shadow-xl active:scale-95 transition-all disabled:opacity-50"
        @click="submit"
        :disabled="loading"
      >
        {{ loading ? '处理中…' : mode === 'login' ? '登录' : '注册并进入' }}
      </button>

      <button v-if="registrationOpen" class="w-full text-xs font-bold text-slate-400 mt-2" @click="mode = mode === 'login' ? 'register' : 'login'">
        {{ mode === 'login' ? '没有账号？点此注册' : '已有账号？去登录' }}
      </button>
      <p v-else class="w-full text-center text-xs text-slate-400 mt-2">注册已关闭，请联系管理员</p>
    </div>
  </div>
</template>

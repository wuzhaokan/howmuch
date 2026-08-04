import { ref, computed, watch } from 'vue';
import { pb, currentUser, SETTINGS_ID } from './usePocketBase';

// ============================================================================
//  全局 UI 状态（简洁/高级模式、机会成本开关）— 持久化到 localStorage，
//  刷新或下次登录都自动恢复。模式切换会同步影响首页与详情页。
// ============================================================================

const ADV_KEY = 'hm_advanced_mode';
const OPP_KEY = 'hm_opportunity';

const advancedMode = ref(localStorage.getItem(ADV_KEY) === '1');
const opportunityEnabled = ref(localStorage.getItem(OPP_KEY) === '1');

watch(advancedMode, (v) => localStorage.setItem(ADV_KEY, v ? '1' : '0'));
watch(opportunityEnabled, (v) => localStorage.setItem(OPP_KEY, v ? '1' : '0'));

// 注册开关（来自 settings 单例，公开可读）
const registrationOpen = ref(true);

const isAdmin = computed(() => !!currentUser.value?.is_admin);

/** 登录后调用：拉取注册开关 */
async function loadRegistrationOpen() {
  try {
    const s = await pb.collection('settings').getOne(SETTINGS_ID);
    registrationOpen.value = s.registration_open !== false;
  } catch {
    registrationOpen.value = true; // 单例不存在时默认开放
  }
}

export function useUi() {
  return {
    advancedMode,
    opportunityEnabled,
    registrationOpen,
    isAdmin,
    loadRegistrationOpen,
  };
}

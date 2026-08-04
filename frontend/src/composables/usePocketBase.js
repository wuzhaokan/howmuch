import PocketBase from 'pocketbase';
import { ref } from 'vue';

// 生产环境：页面由 PocketBase 自身托管，前端与 /api 同源，用 '/' 即可。
// 开发环境：vite 把 /api、/_/ 代理到 127.0.0.1:9001，同样用 '/' 也能通。
// 如需指向别的地址，设置环境变量 VITE_PB_URL（如 http://192.168.1.10:9001）。
export const pb = new PocketBase(import.meta.env.VITE_PB_URL || '/');

// 登录态：用响应式 ref 镜像 authStore，组件里直接读 isLoggedIn / currentUser 即可。
export const isLoggedIn = ref(pb.authStore.isValid);
export const currentUser = ref(pb.authStore.record ?? pb.authStore.model ?? null);

pb.authStore.onChange((token, model) => {
  isLoggedIn.value = pb.authStore.isValid;
  currentUser.value = model ?? pb.authStore.record ?? pb.authStore.model ?? null;
});

function userId() {
  const u = currentUser.value;
  if (!u) throw new Error('未登录');
  return u.id;
}

// settings 单例。PocketBase 的 id 字段格式为「15 位小写字母+数字」（如自动生成的记录 id），
// 不能含下划线，且恰好 15 字符。"howmuchsetting0" 符合要求。
// 首个用户注册时由前端（游客身份）创建；之后所有读写都按这个固定 id 定位同一条记录。
export const SETTINGS_ID = 'howmuchsetting0';

export function usePocketBase() {
  return {
    pb,

    // ---------- 账户 ----------
    /**
     * 注册。逻辑：
     *  - 读取注册开关（settings.registration_open，公开可读）。已关闭则直接拒绝。
     *  - 若 settings 单例还不存在 → 说明这是「第一个注册用户」，
     *    注册后自动标记为管理员（is_admin=true），并创建 settings 单例。
     *  - 否则为普通用户（is_admin=false）。
     */
    async register(email, password) {
      // 1) 确认 settings 单例存在（首次注册时创建，返回是否刚创建）
      const boot = await ensureSettingsRecord();
      // 2) 注册开关校验
      if (boot.record && boot.record.registration_open === false) {
        throw new Error('注册已关闭，请联系管理员开放');
      }
      // 3) 首个用户自动成为管理员
      const isFirstUser = boot.justCreated;
      await pb.collection('users').create({
        email,
        password,
        passwordConfirm: password,
        is_admin: isFirstUser,
        // 让管理员能在用户面板看到该邮箱：PocketBase auth 集合的 email 字段硬编码仅
        // 本人可见，需每条记录 emailVisibility=true 才对其它已登录用户可见。由于
        // listRule 仅管理员可列、viewRule 仅本人/管理员可看，此设置实际只暴露给管理员。
        emailVisibility: true,
      });
      // 4) 注册后自动登录，拿到 token 持久化到 localStorage
      await pb.collection('users').authWithPassword(email, password);

      // 加固：确保首个用户的 is_admin 已落到认证上下文。
      // 个别环境下 create 回显了 is_admin=true，但 token 上下文未即时带上，
      // 导致登录后看不到 🔧。users.updateRule 允许本人改自己，因此可安全补置；
      // 随后一律 authRefresh 重新签发带最新字段（含 is_admin）的 token，
      // 保证 currentUser（经由 authStore.onChange）拿到最新 record。
      if (isFirstUser) {
        if (!pb.authStore.record?.is_admin) {
          try {
            await pb.collection('users').update(pb.authStore.record.id, { is_admin: true });
          } catch (e) {
            console.warn('首用户 is_admin 补置失败（已忽略）', e);
          }
        }
        try {
          await pb.collection('users').authRefresh();
        } catch (e) {
          console.warn('首用户 authRefresh 失败（已忽略）', e);
        }
      }
      // 兜底：无论如何，把 currentUser 显式同步为最新 record，
      // 避免任何情况下 App.vue 用「旧 record」判断 is_admin（🔧 入口依赖它）。
      currentUser.value = pb.authStore.record ?? pb.authStore.model ?? null;
      return { isAdmin: isFirstUser };
    },

    async login(email, password) {
      await pb.collection('users').authWithPassword(email, password);
      // 登录后再 authRefresh 一次，确保 is_admin 等最新字段进入认证上下文，
      // 避免用旧 record 判断管理员权限（🔧 入口依赖 is_admin）。
      try {
        await pb.collection('users').authRefresh();
      } catch (e) {
        console.warn('登录后 authRefresh 失败（已忽略）', e);
      }
      // 兜底：显式同步 currentUser 为最新 record。
      currentUser.value = pb.authStore.record ?? pb.authStore.model ?? null;
    },

    logout() {
      pb.authStore.clear();
    },

    // ---------- settings（注册开关） ----------
    async ensureSettingsRecord() {
      return ensureSettingsRecord();
    },

    async getSettings() {
      try {
        return await pb.collection('settings').getOne(SETTINGS_ID);
      } catch {
        return null;
      }
    },

    async setRegistrationOpen(open) {
      // 单例不存在则先建；管理员才有权（updateRule 已限制）
      const rec = await ensureSettingsRecord();
      return pb.collection('settings').update(rec.record.id, { registration_open: !!open });
    },

    // ---------- 管理员面板 ----------
    async listUsers() {
      // 仅管理员可见（users.listRule = @request.auth.is_admin = true）
      return pb.collection('users').getFullList({ sort: '-created' });
    },

    async updateUserPassword(id, newPassword) {
      // 管理员重置他人密码（updateRule 允许 is_admin）
      return pb.collection('users').update(id, {
        password: newPassword,
        passwordConfirm: newPassword,
      });
    },

    async deleteUser(id) {
      // 仅管理员（deleteRule = @request.auth.is_admin = true）
      return pb.collection('users').delete(id);
    },

    // ---------- 资产 ----------
    async listAssets() {
      // getFullList 会分页拉取全部；API 规则已按 user_id 过滤，只返回自己的。
      return pb.collection('assets').getFullList({ sort: '-created' });
    },

    async getAsset(id) {
      return pb.collection('assets').getOne(id);
    },

    async saveAsset(data) {
      const id = data.id;
      const payload = { ...data };
      if (!id) payload.user_id = userId(); // 新建时绑定归属，规则才放行
      return id
        ? pb.collection('assets').update(id, payload)
        : pb.collection('assets').create(payload);
    },

    /** 快捷累加使用次数（计数弹窗用）：usage_count += delta */
    async bumpUsage(id, delta) {
      const a = await pb.collection('assets').getOne(id);
      const next = Math.max(0, (Number(a.usage_count) || 0) + Number(delta));
      return pb.collection('assets').update(id, { usage_count: next });
    },

    async deleteAsset(id) {
      return pb.collection('assets').delete(id);
    },

    // ---------- 成本流水 ----------
    async listCostEntries(assetId) {
      const filter = assetId ? `asset_id = "${assetId}"` : '';
      return pb.collection('cost_entries').getFullList({
        filter: filter || undefined,
        sort: '-occurred_date',
      });
    },

    async saveCostEntry(data) {
      const id = data.id;
      const payload = { ...data };
      if (!id) payload.user_id = userId();
      return id
        ? pb.collection('cost_entries').update(id, payload)
        : pb.collection('cost_entries').create(payload);
    },

    async deleteCostEntry(id) {
      return pb.collection('cost_entries').delete(id);
    },
  };
}

// 模块级私有：确保 settings 单例存在，返回 { record, justCreated }
async function ensureSettingsRecord() {
  try {
    const rec = await pb.collection('settings').getOne(SETTINGS_ID);
    return { record: rec, justCreated: false };
  } catch {
    // 不存在则创建（首个用户注册时走到这里，justCreated=true）
    try {
      const rec = await pb.collection('settings').create({
        id: SETTINGS_ID,
        registration_open: true,
      });
      return { record: rec, justCreated: true };
    } catch {
      // 并发创建导致冲突，再读一次
      const rec = await pb.collection('settings').getOne(SETTINGS_ID);
      return { record: rec, justCreated: false };
    }
  }
}

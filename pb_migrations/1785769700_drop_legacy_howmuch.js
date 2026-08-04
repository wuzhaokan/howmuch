/// <reference path="../pb_data/types.d.ts" />

/**
 * M0-1：废弃旧的 howmuch 集合
 *
 * 背景：旧集合的 listRule / viewRule 都是空字符串。
 * 在 PocketBase 里，空字符串规则的含义是「任何人都可以访问」（包括未登录的游客），
 * 而不是「禁止访问」。这是一个 P0 级别的数据公开漏洞。
 *
 * 用户已确认旧数据无保留价值，因此这里直接删除整个集合，
 * 让新的 assets / cost_entries 从一个干净、安全的状态开始，不留历史包袱。
 *
 * 本迁移是幂等的：全新数据库里本就没有 howmuch，会静默跳过。
 */
migrate((app) => {
  try {
    const legacy = app.findCollectionByNameOrId("howmuch");
    app.delete(legacy);
    console.log("[migration] 已删除旧集合 howmuch（含其全部旧数据）");
  } catch (err) {
    // 集合不存在 —— 全新数据库的正常情况，不是错误
    console.log("[migration] 未发现旧集合 howmuch，跳过");
  }
}, (app) => {
  // 不提供回滚：旧集合已明确废弃，且旧数据不保留。
  // 若强行回滚本迁移，howmuch 不会被重建（这是有意为之）。
});

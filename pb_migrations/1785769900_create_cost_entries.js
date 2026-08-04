/// <reference path="../pb_data/types.d.ts" />

/**
 * M0-3：创建成本流水子表 cost_entries
 *
 * 用途：记录资产在持有期内追加的花费（维修 / 配件 / 税费 / 其他）。
 * 这些流水会被计入日均持有成本，是「拥有的代价」区别于「买入价」的关键。
 *
 * 越权防护（比原规格多加的一层）：
 *   基础规则 user_id = @request.auth.id 只能保证「这条流水是我创建的」，
 *   但挡不住用户拿到别人的 asset_id、把流水挂到别人的资产下面去污染数据。
 *   因此这里额外加了 asset_id.user_id = @request.auth.id，
 *   要求「流水的归属人」和「资产的归属人」必须同时是当前登录用户。
 */
migrate((app) => {
  // asset_id 关联字段需要目标集合的真实 ID（不是名字），运行时查出来
  const assets = app.findCollectionByNameOrId("assets");

  // 两个条件缺一不可：流水是我的 && 挂载的资产也是我的
  const rule = "user_id = @request.auth.id && asset_id.user_id = @request.auth.id";

  const collection = new Collection({
    type: "base",
    name: "cost_entries",

    listRule:   rule,
    viewRule:   rule,
    createRule: rule,
    updateRule: rule,
    deleteRule: rule,

    fields: [
      {
        name: "asset_id",
        type: "relation",
        required: true,
        collectionId: assets.id,
        cascadeDelete: true, // 资产被删除时，其名下流水一并删除，不留孤儿记录
        maxSelect: 1,
        minSelect: 0,
      },
      {
        name: "occurred_date",
        type: "date",
        required: true,
      },
      {
        // 维修 / 配件 / 税费 / 其他
        name: "type",
        type: "text",
        required: true,
        max: 20,
      },
      {
        // 花费金额（正数）。同样注意：required 的 number 不接受 0，
        // 但 0 元的成本流水本身没有记录意义，这里不构成问题。
        name: "amount",
        type: "number",
        required: true,
        min: 0,
      },
      {
        name: "note",
        type: "text",
        required: false,
        max: 200,
      },

      // ---------- 多用户隔离 ----------
      {
        name: "user_id",
        type: "relation",
        required: true,
        collectionId: "_pb_users_auth_",
        cascadeDelete: true,
        maxSelect: 1,
        minSelect: 0,
      },

      // ---------- 系统时间戳 ----------
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],

    indexes: [
      // 资产详情页要按 asset_id 拉全部流水
      "CREATE INDEX `idx_cost_entries_asset` ON `cost_entries` (`asset_id`)",
      // 看板要按用户汇总总维修支出
      "CREATE INDEX `idx_cost_entries_user` ON `cost_entries` (`user_id`)",
    ],
  });

  app.save(collection);
  console.log("[migration] 已创建集合 cost_entries（含 asset_id 越权防护）");
}, (app) => {
  const collection = app.findCollectionByNameOrId("cost_entries");
  app.delete(collection);
});

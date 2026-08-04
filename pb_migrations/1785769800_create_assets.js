/// <reference path="../pb_data/types.d.ts" />

/**
 * M0-2：创建资产主表 assets
 *
 * 设计原则（来自产品规格 v1）：
 *   数据库只存「原始事实」，不存「计算结果」。
 *   日均持有成本、机会成本、后悔指数等派生指标一律在前端 computed 中实时计算，
 *   因为它们依赖「今天是几号」，存进库里第二天就过期了。
 *
 * 安全模型：
 *   五条规则全部为 user_id = @request.auth.id，从第一行起就是隔离的。
 *   PocketBase 的 API 规则同时也是记录过滤器，因此：
 *     - 未登录访问列表 → 规则退化为 user_id = ""，匹配不到任何记录 → 返回 200 空数组
 *     - 登录用户访问列表 → 只能看到自己的记录
 *   注意：超级管理员（superuser）会绕过全部规则，这是 PocketBase 的设计。
 *         因此在 Admin 后台里是看得到所有数据的，这不代表规则失效。
 */
migrate((app) => {
  const collection = new Collection({
    type: "base",
    name: "assets",

    // ---- 访问规则：全部按 user_id 隔离 ----
    listRule:   "user_id = @request.auth.id",
    viewRule:   "user_id = @request.auth.id",
    createRule: "user_id = @request.auth.id",
    updateRule: "user_id = @request.auth.id",
    deleteRule: "user_id = @request.auth.id",

    fields: [
      // 说明：id 主键字段由 PocketBase 自动注入，无需在此声明。

      // ---------- 核心身份 ----------
      {
        name: "name",
        type: "text",
        required: true,
        min: 1,
        max: 200,
        presentable: true, // 在关联选择器里用这个字段代表整条记录
      },
      {
        // 数码 / 服饰 / 食品 / 交通工具 / 家居 / 其他
        // 有意用 text 而非 select：以后加新分类不用改数据库结构
        name: "category",
        type: "text",
        required: true,
        max: 50,
      },
      {
        // 使用中 / 已退役
        name: "status",
        type: "text",
        required: true,
        max: 20,
      },

      // ---------- 购入事实 ----------
      {
        name: "purchase_date",
        type: "date",
        required: true,
      },
      {
        // 买入总价（含税）。
        //
        // 这里刻意用 required: false，和规格文档的「必填 ✅」看似不符，原因如下：
        // PocketBase 的 required number 语义是「值不能为 0」，实测传 0 会被
        // validation_required 拒绝。而规格的真实意图是「用户必须填这个格子」，
        // 不是「价格不能为零」—— 朋友送的、抽奖得的 0 元资产恰恰最值得算持有成本
        // （车是白送的，保险和维修照样花钱）。
        //
        // 因此：DB 层放开 0，前端表单负责强制用户填写（可以填 0）。
        // PocketBase 的 number 列默认值为 0，即使不传也读回 0，前端不会拿到 null。
        name: "purchase_price",
        type: "number",
        required: false,
        min: 0,
      },

      // ---------- 持有预期（可选，前端负责兜底默认值） ----------
      {
        // 预期持有年限，前端默认填 3
        name: "expected_years",
        type: "number",
        required: false,
        min: 0,
        max: 100,
      },
      {
        // 当前预估残值，前端默认填 0
        name: "resale_value",
        type: "number",
        required: false,
        min: 0,
      },
      {
        // 累计使用次数，前端默认 0。「最吃灰」排序的核心依据之一
        name: "usage_count",
        type: "number",
        required: false,
        min: 0,
        onlyInt: true,
      },

      // ---------- 主观评分（后悔指数 = expectation - satisfaction） ----------
      {
        name: "expectation_score",
        type: "number",
        required: false,
        min: 1,
        max: 10,
        onlyInt: true,
      },
      {
        name: "satisfaction_score",
        type: "number",
        required: false,
        min: 1,
        max: 10,
        onlyInt: true,
      },

      // ---------- 机会成本 ----------
      {
        // 年化机会成本利率（百分数），前端默认 5
        name: "opportunity_rate",
        type: "number",
        required: false,
        min: 0,
        max: 100,
      },

      // ---------- 退役结算 ----------
      // 注意：PocketBase 不支持「条件必填」（status=已退役 时才必填），
      // 这两个字段的必填校验只能放在前端表单里做。
      {
        name: "retired_date",
        type: "date",
        required: false,
      },
      {
        // 退役结算金额：卖出得款；遗失/报废填 0
        name: "retired_price",
        type: "number",
        required: false,
        min: 0,
      },

      // ---------- 多用户隔离 ----------
      {
        name: "user_id",
        type: "relation",
        required: true,
        collectionId: "_pb_users_auth_", // PocketBase 内置 users 集合的固定 ID
        cascadeDelete: true,             // 用户被删除时，其资产一并删除
        maxSelect: 1,
        minSelect: 0,                    // 单选关联由 required 保证非空，此处与 PB 自动生成的迁移保持一致
      },

      // ---------- 万能扩展口袋 ----------
      {
        // 未来任何新属性先存这里，验证有价值后再升级为正式字段，
        // 这样绝大多数需求变更都不需要写数据库迁移。
        name: "meta_json",
        type: "json",
        required: false,
        maxSize: 2000000,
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
      // 每次列表查询都会带 user_id 过滤，这个索引是刚需
      "CREATE INDEX `idx_assets_user` ON `assets` (`user_id`)",
      // 看板要频繁按「使用中 / 已退役」分组统计
      "CREATE INDEX `idx_assets_user_status` ON `assets` (`user_id`, `status`)",
    ],
  });

  app.save(collection);
  console.log("[migration] 已创建集合 assets（含 user_id 隔离规则）");
}, (app) => {
  const collection = app.findCollectionByNameOrId("assets");
  app.delete(collection);
});

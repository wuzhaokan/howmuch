/// <reference path="../pb_data/types.d.ts" />

/**
 * M2：为「界面重构 + 体验优化」补的数据库字段与集合。
 *
 * 改动清单：
 *   1. assets 增加 usage_unit（计量单位：次/小时/公里/张/页），默认 "次"。
 *   2. users 增加 is_admin（布尔，默认 false），并改写 users 的 5 条规则：
 *      - listRule   仅管理员可见全部用户（支撑管理员面板）
 *      - viewRule   仅本人
 *      - createRule 保持 ""（开放注册，沿用 M0 决策）
 *      - updateRule 本人 或 管理员（支撑管理员重置他人密码）
 *      - deleteRule 仅管理员（支撑管理员删除用户）
 *   3. 新建 settings 集合（单例，id="main"）：
 *      - registration_open（布尔，默认 true）：控制是否允许新用户注册
 *      - listRule   ""  （公开可读，无 PII，仅一个布尔开关）
 *      - viewRule   ""
 *      - createRule ""  （首个用户注册时由前端创建该单例）
 *      - updateRule "@request.auth.is_admin = true"
 *                   ↑ 只有管理员能改注册开关，普通用户无法重新开放。
 *      - deleteRule null（仅超级管理员）
 *
 * 注意：规格 §十把 is_admin 误列在 assets 下；is_admin 属于用户身份，
 *      正确位置是 users 集合，本迁移已修正。
 */

migrate((app) => {
  // ---------- 1. assets.usage_unit ----------
  const assets = app.findCollectionByNameOrId("assets");
  const hasUnit = assets.fields.find((f) => f.name === "usage_unit");
  if (!hasUnit) {
    assets.fields.push(new Field({
      name: "usage_unit",
      type: "text",
      required: false,
      max: 10,
    }));
    app.save(assets);
  }

  // ---------- 2. users.is_admin + 规则 ----------
  const users = app.findCollectionByNameOrId("users");
  const hasAdmin = users.fields.find((f) => f.name === "is_admin");
  if (!hasAdmin) {
    users.fields.push(new Field({
      name: "is_admin",
      type: "bool",
      required: false,
    }));
  }
  // 改写规则（M0 原文没建 users 集合，这里是 PocketBase 自动生成的默认值的安全覆盖）
  users.listRule = "@request.auth.is_admin = true";
  users.viewRule = "id = @request.auth.id || @request.auth.is_admin = true";
  users.createRule = ""; // 开放注册
  users.updateRule = "id = @request.auth.id || @request.auth.is_admin = true";
  users.deleteRule = "@request.auth.is_admin = true";
  // 让管理员能看到其它用户的邮箱：
  // PocketBase 的 auth 集合 email 字段【硬编码仅本人可见】，field.visible 属性被忽略
  // （迁移与 API PATCH 都无法改变），故不能用 field.visible 暴露 email。
  // 正确的机制是每条记录自带的 emailVisibility 布尔：为 true 时，其它已登录用户可见
  // 该邮箱。由于本应用 listRule 仅管理员可列用户、viewRule 仅本人/管理员可查看，
  // 把 emailVisibility 置 true 实际上只对外暴露给管理员。
  // 注册流程（前端 usePocketBase.register + verify-m2 的 registerUser）在创建用户时
  // 传入 emailVisibility:true，无需迁移/钩子。
  app.save(users);

  // ---------- 3. settings 集合（注册开关单例） ----------
  // 幂等：已存在（哪怕是空壳）就补字段 + 规则，不存在才新建。
  let settings = null;
  try {
    settings = app.findCollectionByNameOrId("settings");
  } catch (e) {
    settings = null;
  }
  if (!settings) {
    settings = new Collection({
      type: "base",
      name: "settings",

      listRule: "",
      viewRule: "",
      createRule: "",
      updateRule: "@request.auth.is_admin = true",
      deleteRule: null,

      fields: [
        {
          name: "registration_open",
          type: "bool",
          required: false,
        },
      ],
    });
    app.save(settings);
  } else {
    const hasReg = settings.fields.find((f) => f.name === "registration_open");
    if (!hasReg) {
      settings.fields.push(new Field({
        name: "registration_open",
        type: "bool",
        required: false,
      }));
    }
    settings.listRule = "";
    settings.viewRule = "";
    settings.createRule = "";
    settings.updateRule = "@request.auth.is_admin = true";
    settings.deleteRule = null;
    app.save(settings);
  }

  console.log("[migration] M2：assets.usage_unit / users.is_admin / settings 集合 已就绪");
}, (app) => {
  // 回滚：删除 settings 集合、users.is_admin 字段、assets.usage_unit 字段
  try {
    const settings = app.findCollectionByNameOrId("settings");
    app.delete(settings);
  } catch (e) {
    console.log("[migration rollback] settings 不存在，跳过");
  }

  try {
    const users = app.findCollectionByNameOrId("users");
    const adminField = users.fields.find((f) => f.name === "is_admin");
    if (adminField) {
      users.fields = users.fields.filter((f) => f.name !== "is_admin");
      // 还原为安全的默认规则
      users.listRule = "id = @request.auth.id";
      users.viewRule = "id = @request.auth.id";
      users.createRule = "";
      users.updateRule = "id = @request.auth.id";
      users.deleteRule = "id = @request.auth.id";
      // email 本身不可改可见性，无需还原；删除镜像字段 pub_email
      users.fields = users.fields.filter((f) => f.name !== "pub_email");
      app.save(users);
    }
  } catch (e) {
    console.log("[migration rollback] users 不存在，跳过");
  }

  try {
    const assets = app.findCollectionByNameOrId("assets");
    const unitField = assets.fields.find((f) => f.name === "usage_unit");
    if (unitField) {
      assets.fields = assets.fields.filter((f) => f.name !== "usage_unit");
      app.save(assets);
    }
  } catch (e) {
    console.log("[migration rollback] assets 不存在，跳过");
  }
});

// ============================================================================
//  所有「派生指标」都在这里算，数据库只存原始事实，绝不存计算结果。
//  这些是纯函数：同样的输入永远得到同样的输出，方便单测和复用。
//  公式来源：M2 执行指令「四、核心计算逻辑（完整版，含机会成本）」。
// ============================================================================

const DAY = 24 * 60 * 60 * 1000;

/** 转成 Date，容错非法值 */
function toDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * 持有天数
 *  - 使用中：today - purchase_date
 *  - 已退役：(retired_date ?? today) - purchase_date
 *  最少按 1 天算，避免除以 0。
 */
export function daysHeld(asset, today = new Date()) {
  const start = toDate(asset.purchase_date);
  if (!start) return 1;
  const end =
    asset.status === '已退役' ? toDate(asset.retired_date) || today : today;
  return Math.max(1, Math.round((end - start) / DAY));
}

/** 累计维修 / 配件费（来自 cost_entries 流水） */
export function repairTotal(costEntries) {
  return (costEntries || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
}

/**
 * 基础净成本（不含机会成本）
 *  - 使用中：买入价 − 预估残值 + 累计维修费
 *  - 已退役：买入价 + 累计维修费 − 实际退役结算价
 */
export function baseNetCost(asset, repairs = 0) {
  const price = Number(asset.purchase_price) || 0;
  let net;
  if (asset.status === '已退役') {
    const retired = Number(asset.retired_price) || 0;
    net = price + repairs - retired; // retired_price 替换 resale_value 参与计算
  } else {
    const resale = Number(asset.resale_value) || 0;
    net = price - resale + repairs;
  }
  // 持有成本下限为 0：若卖出/预估高于持有总支出（即「赚了」），视为持有成本为 0，
  // 而不是显示成负数，避免「负成本」的困惑。盈利是意外之财，不是负的成本。
  return Math.max(0, net);
}

// 兼容别名（M1 的旧名字）
export const baseTotalCost = baseNetCost;

/** 每日机会成本 = 买入价 × 机会利率% ÷ 365（使用时，按当前价估算） */
export function opportunityDaily(asset) {
  const price = Number(asset.purchase_price) || 0;
  const rate = Number(asset.opportunity_rate) || 0;
  return (price * (rate / 100)) / 365;
}

/** 历史机会成本总额 = 买入价 × 机会利率% × (持有天数 ÷ 365)（已退役时按实际持有天数核算） */
export function opportunityTotal(asset, days) {
  const price = Number(asset.purchase_price) || 0;
  const rate = Number(asset.opportunity_rate) || 0;
  return price * (rate / 100) * (days / 365);
}

/**
 * 日均成本（兼容旧调用）。includeOpp=false 时只返回基础日均。
 */
export function dailyCost(asset, repairs = 0, includeOpp = false, today = new Date()) {
  return dailyCostBreakdown(asset, repairs, includeOpp, today).value;
}

/**
 * 日均成本拆解 —— UI 展示用的核心函数。
 * 返回：
 *  {
 *    value,         // 最终展示的日均成本（是否已含机会成本由 includeOpp 决定）
 *    base,          // 基础日均（不含机会成本）
 *    opp,           // 日均机会成本（或历史机会成本折算到每日）
 *    retired,       // 是否已退役
 *    isEstimate,    // 残值是否为「预估」（使用中=true，已退役=false）
 *    label,         // 展示前缀："日均持有成本" / "最终持有成本"
 *  }
 */
export function dailyCostBreakdown(asset, repairs = 0, includeOpp = false, today = new Date()) {
  const retired = asset.status === '已退役';
  const days = daysHeld(asset, today);
  const baseNet = baseNetCost(asset, repairs);
  const base = baseNet / days;

  // 机会成本：使用中按「每日估算」；已退役按「历史总额 ÷ 天数」
  const opp = retired
    ? opportunityTotal(asset, days) / days
    : opportunityDaily(asset);

  const value = includeOpp ? base + opp : base;

  return {
    value,
    base,
    opp,
    retired,
    isEstimate: !retired, // 使用中时残值是预估，已退役时退役结算价是实际
    label: retired ? '最终持有成本' : '日均持有成本',
  };
}

/** 单次使用成本 = 买入价 ÷ max(1, 使用次数) */
export function perUseCost(asset) {
  const price = Number(asset.purchase_price) || 0;
  const uses = Math.max(1, Number(asset.usage_count) || 0);
  return price / uses;
}

/**
 * 吃灰指数 = 持有天数 ÷ max(1, 使用次数)
 * 数值越大越吃灰，用于「最吃灰」排序。
 */
export function dustIndex(asset, today = new Date()) {
  const days = daysHeld(asset, today);
  const uses = Math.max(1, Number(asset.usage_count) || 0);
  return days / uses;
}

/** 幸福指数 = 满意度 − 期待值（正=幸福，负=不幸福，0=符合预期） */
export function happinessIndex(asset) {
  return (Number(asset.satisfaction_score) || 0) - (Number(asset.expectation_score) || 0);
}

/**
 * 预期总成本（预测演习）
 *  = 买入价 + 累计维修费 + 买入价 × 机会利率% × 预期持有年限
 *  不包含残值扣除。
 */
export function projectedTotalCost(asset, repairs = 0) {
  const price = Number(asset.purchase_price) || 0;
  const rate = Number(asset.opportunity_rate) || 0;
  const years = Number(asset.expected_years) || 0;
  return price + repairs + price * (rate / 100) * years;
}

/**
 * 总成本（卡片右下角 / 统计面板口径）
 *  = 买入价 + 累计维修费 + 机会成本总额（按实际持有天数核算，仅 includeOpp 时计入）
 *  不含残值扣除。
 *  includeOpp 与机会成本开关一致：关闭时只算「买入价 + 维修费」，
 *  与日均成本（dailyCostBreakdown 的 includeOpp）口径完全统一。
 */
export function totalCost(asset, repairs = 0, includeOpp = false, today = new Date()) {
  const price = Number(asset.purchase_price) || 0;
  const days = daysHeld(asset, today);
  const opp = includeOpp ? opportunityTotal(asset, days) : 0;
  return price + repairs + opp;
}

/**
 * 吃灰定性标签（基于吃灰指数）
 *  使用次数 = 0                → 极少使用（不填则 M2 不显示此标签）
 *  吃灰指数 ≤ 3（每 3 天用 1 次）→ 重度使用
 *  吃灰指数 ≤ 14               → 经常使用
 *  吃灰指数 ≤ 60               → 偶尔使用
 *  > 60                       → 极少使用
 */
export function dustLabel(asset, today = new Date()) {
  const uses = Number(asset.usage_count) || 0;
  if (uses <= 0) return '极少使用';
  const idx = dustIndex(asset, today);
  if (idx <= 3) return '重度使用';
  if (idx <= 14) return '经常使用';
  if (idx <= 60) return '偶尔使用';
  return '极少使用';
}

/** 金额格式化：¥1,234.56 */
export function fmtMoney(n) {
  const v = Number(n) || 0;
  return '¥' + v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 一个资产对象关联的全部成本流水金额之和 */
export function costMapFromEntries(entries) {
  const map = {};
  for (const e of entries || []) {
    if (!e.asset_id) continue;
    map[e.asset_id] = (map[e.asset_id] || 0) + (Number(e.amount) || 0);
  }
  return map;
}

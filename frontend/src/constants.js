// 分类 → emoji 图标，按 M1 规格自动匹配（不用原来的 lucide 图标选择器）。
export const categoryIcons = {
  数码: '💻',
  服饰: '👔',
  交通工具: '🚗',
  家居: '🏠',
  其他: '❓',
};

export const CATEGORIES = Object.keys(categoryIcons);

export function categoryIcon(category) {
  return categoryIcons[category] || '❓';
}

// 资产状态枚举（与数据库 text 字段值保持一致）
export const STATUS_ACTIVE = '使用中';
export const STATUS_RETIRED = '已退役';
export const STATUSES = [STATUS_ACTIVE, STATUS_RETIRED];

// 成本流水类型
export const COST_TYPES = ['维修', '配件', '安装', '税费', '其他'];

// 使用计量单位
export const USAGE_UNITS = ['次', '小时', '公里', '张', '页'];

// 预期持有年限快捷选项
export const EXPECTED_YEARS_OPTIONS = [1, 2, 3, 5, 10];

// ---------------------------------------------------------------------------
//  五星制评价（数据库存 1-10 分，前端展示 1-5 星）
//  映射：1-2→1星，3-4→2星，5-6→3星，7-8→4星，9-10→5星
// ---------------------------------------------------------------------------

/** 1-10 分 → 星数（1-5）；0 或非法值视为未评分 → 0 颗星（空心） */
export function scoreToStars(score) {
  const s = Number(score) || 0;
  if (s <= 0) return 0;
  return Math.min(5, Math.ceil(s / 2));
}

/** 星数（1-5）→ 1-10 分（取中点：1→2, 2→4, 3→6, 4→8, 5→10） */
export function starsToScore(stars) {
  const n = Math.min(5, Math.max(1, Number(stars) || 1));
  return n * 2;
}

/** 渲染用：返回长度为 5 的布尔数组，true=实心星 */
export function renderStars(score) {
  const filled = scoreToStars(score);
  return [0, 1, 2, 3, 4].map((i) => i < filled);
}

// ---------------------------------------------------------------------------
//  幸福指数 → 情绪标签
//  幸福指数 = 满意度 − 期待值（正数=幸福，负数=不幸福，0=符合预期）
// ---------------------------------------------------------------------------
export const EMOTIONS = [
  { min: 5, label: '🤩 远超预期！', cls: 'text-amber-500 bg-amber-50 animate-pulse' },
  { min: 3, label: '😊 超预期', cls: 'text-amber-500 bg-amber-50' },
  { min: 1, label: '🙂 略超预期', cls: 'text-emerald-500 bg-emerald-50' },
  { min: 0, label: '✅ 符合预期', cls: 'text-emerald-500 bg-emerald-50' },
  { min: -2, label: '😐 略逊预期', cls: 'text-orange-500 bg-orange-50' },
  { min: -4, label: '😞 比预期差', cls: 'text-rose-500 bg-rose-50' },
  { min: -99, label: '😰 比预期差太多', cls: 'text-rose-600 bg-rose-50' },
];

/** 幸福指数 → { label, cls } */
export function emotionLabel(value) {
  const r = Number(value) || 0;
  for (const e of EMOTIONS) {
    if (r >= e.min) return e;
  }
  return EMOTIONS[EMOTIONS.length - 1];
}

// 選手成長タイプ定義（超早熟・早熟・普通・晩成・大器晩成）
window.HAKONE_DATA = window.HAKONE_DATA || {};

window.HAKONE_DATA.GROWTH_TYPES = [
  {
    id: 'super_early',
    name: '超早熟',
    shortDesc: '1年目から即戦力。4年連続出走・連続区間賞狙いに最適',
    initialStatRange: [32, 38],
    yearMultipliers: { 1: 1.35, 2: 0.95, 3: 0.65, 4: 0.50 },
    weight: 12,
    color: '#f43f5e'
  },
  {
    id: 'early',
    name: '早熟',
    shortDesc: '1〜2年目から頭角を現し、早期にチームの主力へ定着',
    initialStatRange: [27, 33],
    yearMultipliers: { 1: 1.20, 2: 1.05, 3: 0.80, 4: 0.65 },
    weight: 22,
    color: '#fb923c'
  },
  {
    id: 'normal',
    name: '普通',
    shortDesc: '4年間クセなく安定して伸びる王道バランス型',
    initialStatRange: [22, 29],
    yearMultipliers: { 1: 1.00, 2: 1.00, 3: 1.00, 4: 1.00 },
    weight: 32,
    color: '#38bdf8'
  },
  {
    id: 'late',
    name: '晩成',
    shortDesc: '3〜4年目に急成長し、上級生で記録更新を狙える後半型',
    initialStatRange: [19, 25],
    yearMultipliers: { 1: 0.75, 2: 1.00, 3: 1.30, 4: 1.60 },
    weight: 22,
    color: '#a855f7'
  },
  {
    id: 'super_late',
    name: '大器晩成',
    shortDesc: '序盤は試練だが3〜4年目の覚醒で最終到達値は最強クラス',
    initialStatRange: [16, 22],
    yearMultipliers: { 1: 0.60, 2: 0.90, 3: 1.50, 4: 2.00 },
    weight: 12,
    color: '#eab308'
  }
];

window.HAKONE_DATA.GROWTH_TYPE_MAP = window.HAKONE_DATA.GROWTH_TYPES.reduce((acc, g) => {
  acc[g.id] = g;
  return acc;
}, {});

window.HAKONE_DATA.pickRandomGrowthType = function pickRandomGrowthType() {
  const list = window.HAKONE_DATA.GROWTH_TYPES;
  const total = list.reduce((s, g) => s + (g.weight || 10), 0);
  let r = Math.random() * total;
  for (const g of list) {
    r -= (g.weight || 10);
    if (r <= 0) return g;
  }
  return list[2];
};

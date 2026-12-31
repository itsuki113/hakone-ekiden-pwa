// 練習メニュー定義（JSON互換データ）
window.HAKONE_DATA = window.HAKONE_DATA || {};

window.HAKONE_DATA.STAT_META = [
  { key: 'speed', label: 'スピード', short: 'SP', color: '#ef4444' },
  { key: 'stamina', label: 'スタミナ', short: 'ST', color: '#3b82f6' },
  { key: 'speedEndurance', label: 'スピード持久力', short: 'SE', color: '#f59e0b' },
  { key: 'physical', label: 'フィジカル', short: 'PH', color: '#10b981' },
  { key: 'raceIQ', label: 'レースIQ', short: 'IQ', color: '#a855f7' }
];

window.HAKONE_DATA.SUMMER_CAMP_MODIFIERS = {
  statMultiplier: 1.5,
  fatigueIncreaseMultiplier: 1.3
};

window.HAKONE_DATA.TRAININGS = [
  {
    id: 'repetition',
    name: 'レペテーション',
    shortDesc: '最高速度と切れ味を磨く高強度メニュー',
    category: 'training',
    fatigueDelta: 16,
    expGain: 12,
    statGains: {
      speed: [1.2, 1.5],
      speedEndurance: 0.6
    },
    accent: '#ef4444'
  },
  {
    id: 'interval',
    name: 'インターバル',
    shortDesc: 'レースペースでの粘りとVO2maxを強化',
    category: 'training',
    fatigueDelta: 14,
    expGain: 12,
    statGains: {
      speedEndurance: [1.2, 1.5],
      speed: 0.6,
      stamina: 0.3
    },
    accent: '#f59e0b'
  },
  {
    id: 'long_run',
    name: 'ロングラン',
    shortDesc: '距離を踏んで20kmを押し切る脚づくり',
    category: 'training',
    fatigueDelta: 12,
    expGain: 10,
    statGains: {
      stamina: [1.2, 1.5],
      physical: 0.6
    },
    accent: '#3b82f6'
  },
  {
    id: 'threshold',
    name: '閾値走',
    shortDesc: 'LTペースで効率よく持久力を底上げ',
    category: 'training',
    fatigueDelta: 10,
    expGain: 10,
    statGains: {
      speedEndurance: 1.0,
      stamina: 0.6,
      speed: 0.3
    },
    accent: '#eab308'
  },
  {
    id: 'weight',
    name: 'ウェイトトレーニング',
    shortDesc: '坂と終盤のフォーム維持に効く筋力強化',
    category: 'training',
    fatigueDelta: 9,
    expGain: 8,
    statGains: {
      physical: [1.2, 1.5],
      speed: 0.3
    },
    accent: '#10b981'
  },
  {
    id: 'easy_jog',
    name: 'イージージョグ',
    shortDesc: '低負荷で繋ぎつつ有酸素ベースを整える',
    category: 'training',
    fatigueDelta: 2,
    expGain: 6,
    statGains: {
      stamina: 0.5,
      raceIQ: 0.3
    },
    accent: '#06b6d4'
  },
  {
    id: 'race_watch',
    name: 'レース観戦',
    shortDesc: '名勝負を研究し疲労を抜きながら戦術眼を養う',
    category: 'training',
    fatigueDelta: -8,
    expGain: 18,
    statGains: {
      raceIQ: [1.2, 1.5]
    },
    accent: '#a855f7'
  },
  {
    id: 'rest',
    name: '休む（完全休養）',
    shortDesc: 'しっかり体を休めて疲労を大きく回復する',
    category: 'rest',
    fatigueDelta: -28,
    expGain: 4,
    statGains: {},
    accent: '#64748b'
  }
];

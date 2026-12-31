// 特殊能力マスター（通常能力・初期才能・条件獲得型上位能力）
window.HAKONE_DATA = window.HAKONE_DATA || {};

window.HAKONE_DATA.TALENT_RATE = 0.10;
window.HAKONE_DATA.TALENT_IDS = [
  'talent_mountain_up',
  'talent_mountain_down',
  'talent_starter'
];

const SPECIALIST_ABILITIES = [1, 2, 3, 4, 5, 6].map((sec) => ({
  id: `specialist_sec_${sec}`,
  name: `${sec}区のスペシャリスト`,
  category: 'special',
  specialistGroup: true,
  specialistSection: sec,
  costExp: null,
  bonusSec: 40,
  trigger: { ekidenSections: [sec] },
  scaleByDistance: true,
  conditionText: `同一年度の三大駅伝（出雲・全日本・箱根）すべてで${sec}区を走り区間賞`,
  description: `三大駅伝すべての${sec}区で圧倒的な強さを発揮しタイム -40秒（距離補正あり）`
}));

window.HAKONE_DATA.ABILITIES = [
  // 1. 経験値消費で獲得（通常能力：全取得できないコストバランス）
  {
    id: 'uphill',
    name: '上り',
    category: 'normal',
    costExp: 150,
    bonusSec: 8,
    trigger: { tags: ['uphill'] },
    scaleByDistance: true,
    description: '上り区間でタイム -8秒（短い区間は距離補正）'
  },
  {
    id: 'downhill',
    name: '下り',
    category: 'normal',
    costExp: 150,
    bonusSec: 8,
    trigger: { tags: ['downhill'] },
    scaleByDistance: true,
    description: '下り区間でタイム -8秒（短い区間は距離補正）'
  },
  {
    id: 'up_down',
    name: 'アップダウン',
    category: 'normal',
    costExp: 170,
    bonusSec: 10,
    trigger: { tags: ['up_down'] },
    scaleByDistance: true,
    description: '起伏の激しい区間でタイム -10秒（短い区間は距離補正）'
  },
  {
    id: 'mountain',
    name: '山',
    category: 'normal',
    costExp: 220,
    bonusSec: 12,
    trigger: { courseIds: ['hakone_5', 'hakone_6'] },
    scaleByDistance: false,
    description: '箱根5区・6区でタイム -12秒（上り・下りと重複可）'
  },
  {
    id: 'race_master',
    name: 'レース巧者',
    category: 'normal',
    costExp: 200,
    bonusSec: 10,
    badVarianceMultiplier: 0.5,
    trigger: { allRaces: true },
    scaleByDistance: true,
    description: '全レースで大崩れ（悪化ブレ）を半減＋タイム -10秒'
  },
  {
    id: 'spurt',
    name: 'スパート',
    category: 'normal',
    costExp: 180,
    bonusSec: 12,
    trigger: { allRaces: true },
    scaleByDistance: true,
    description: '終盤の切り替えが鋭くなり全レースでタイム -12秒'
  },
  {
    id: 'solo_run',
    name: '単独走',
    category: 'normal',
    costExp: 150,
    bonusSec: 12,
    trigger: { tags: ['solo_run'] },
    scaleByDistance: true,
    description: '箱根7〜10区などの単独走になりやすい区間で -12秒'
  },
  {
    id: 'front_race',
    name: 'フロントレース',
    category: 'normal',
    costExp: 180,
    bonusSec: 15,
    trigger: { tags: ['front_race'] },
    scaleByDistance: true,
    description: '先頭集団や1〜2区などの主導権争いでタイム -15秒'
  },
  {
    id: 'giant_killer',
    name: '対格上',
    category: 'normal',
    costExp: 190,
    bonusSec: 22,
    trigger: { special: 'giant_killer' },
    scaleByDistance: true,
    description: '格上の選手と戦うレースで能力アップ（実力差に応じ -16〜-28秒・距離補正）'
  },
  {
    id: 'mood_swinger',
    name: '気分屋',
    category: 'normal',
    costExp: 120,
    bonusSec: 0,
    trigger: { special: 'mood_swinger' },
    scaleByDistance: false,
    description: 'レースごとに気分で実力が75%〜125%の間で変化する一発逆転の能力'
  },

  // 2. 生まれ持った「才能」（入部時に合計10%で3種のうち最大1つのみ付与）
  {
    id: 'talent_mountain_up',
    name: '山登り〇',
    category: 'talent',
    costExp: null,
    bonusSec: 10,
    courseBonusSec: { hakone_5: 34 },
    trigger: { courseIds: ['hakone_5'], tags: ['uphill'] },
    scaleByDistance: true,
    conditionText: '入部時の才能抽選（3種合計10%・いずれか1つのみ）',
    description: '生まれ持った登坂の才。箱根5区で -34秒（その他上り区間で -10秒・距離補正）'
  },
  {
    id: 'talent_mountain_down',
    name: '山下り〇',
    category: 'talent',
    costExp: null,
    bonusSec: 10,
    courseBonusSec: { hakone_6: 17 },
    trigger: { courseIds: ['hakone_6'], tags: ['downhill'] },
    scaleByDistance: true,
    conditionText: '入部時の才能抽選（3種合計10%・いずれか1つのみ）',
    description: '生まれ持った下りの才。箱根6区で -17秒（その他下り区間で -10秒・距離補正）'
  },
  {
    id: 'talent_starter',
    name: 'スターター〇',
    category: 'talent',
    costExp: null,
    bonusSec: 16,
    trigger: { ekidenSections: [1] },
    scaleByDistance: true,
    conditionText: '入部時の才能抽選（3種合計10%・いずれか1つのみ）',
    description: '生まれ持った1区の才。全駅伝（出雲・全日本・箱根）の1区で能力上昇・タイム -16秒（距離補正）'
  },

  // 3. 条件を満たした時に自動獲得（上位能力）
  {
    id: 'god_of_mountain',
    name: '山の神',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_5'] },
    scaleByDistance: false,
    conditionText: '箱根5区で「区間賞かつ2位と2分差以上」または「4分差以上からの逆転」',
    description: '箱根5区で圧倒的な走りを発揮しタイム -50秒'
  },
  {
    id: 'demon_of_totsuka',
    name: '戸塚の鬼',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_2'] },
    scaleByDistance: false,
    conditionText: '箱根2区で「区間賞かつ2位と2分差以上」または「4分差以上からの逆転」',
    description: '花の2区で鬼気迫る快走を見せタイム -50秒'
  },
  {
    id: 'god_of_shonan',
    name: '湘南の神',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_3'] },
    scaleByDistance: false,
    conditionText: '箱根3区で「2年連続区間賞」「区間記録を55秒以上更新」「2分45秒以上差からの逆転」のいずれか',
    description: '海風を切り裂く箱根3区でタイム -50秒'
  },
  {
    id: 'god_of_downhill',
    name: '下りの神',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_6'] },
    scaleByDistance: false,
    conditionText: '箱根6区で「2年連続区間賞」「区間記録を60秒以上更新」「3分以上差からの逆転」のいずれか',
    description: '山下りの箱根6区で異次元のスピードを発揮し -50秒'
  },
  {
    id: 'ekiden_man',
    name: '駅伝男',
    category: 'special',
    costExp: null,
    bonusSec: 30,
    trigger: { ekidenOnly: true },
    scaleByDistance: true,
    conditionText: '同一年度の出雲・全日本・箱根すべてで区間賞 かつ 1つ以上の区間新',
    description: '三大駅伝すべてで真価を発揮し、全駅伝でタイム -30秒（距離補正あり）'
  },
  {
    id: 'beloved_by_hakone',
    name: '箱根に愛されし男',
    category: 'special',
    costExp: null,
    bonusSec: 45,
    trigger: { ekidenTypes: ['hakone'] },
    scaleByDistance: false,
    conditionText: '箱根駅伝で4年連続区間賞を獲得',
    description: '箱根路の申し子。箱根駅伝の全区間でタイム -45秒'
  },
  {
    id: 'star_of_hakone',
    name: '箱根のスター',
    category: 'special',
    costExp: null,
    bonusSec: 25,
    trigger: { ekidenTypes: ['hakone'] },
    scaleByDistance: false,
    conditionText: '箱根駅伝に4年連続出走 かつ 2年連続以上の区間賞を獲得',
    description: '正月の主役として輝き続け、箱根駅伝の全区間でタイム -25秒'
  },
  {
    id: 'prince_of_otemachi',
    name: '大手町の貴公子',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_10'] },
    scaleByDistance: false,
    conditionText: '箱根10区で「トップでゴールかつ2位と1分差以上の区間賞」または「3分15秒以上差からの逆転」',
    description: '栄光のフィニッシュを飾るアンカーの極み。箱根10区でタイム -50秒'
  },
  {
    id: 'darling_of_yugyoji',
    name: '遊行寺のいとし子',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_8'] },
    scaleByDistance: false,
    conditionText: '箱根8区で「区間賞かつ2位と1分30秒差以上」または「3分30秒以上差からの逆転」',
    description: '遊行寺の坂を味方につける無双の走り。箱根8区でタイム -50秒'
  },
  {
    id: 'maverick_of_tsurumi',
    name: '鶴見の風雲児',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_1'] },
    scaleByDistance: false,
    conditionText: '箱根1区で「2年連続区間賞」「区間記録を55秒以上更新」「2位と1分15秒差以上の独走区間賞」のいずれか',
    description: '序盤から流れを支配する圧倒的スタートダッシュ。箱根1区でタイム -50秒'
  },
  {
    id: 'gale_of_odawara',
    name: '小田原の疾風',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_4'] },
    scaleByDistance: false,
    conditionText: '箱根4区で「2年連続区間賞」「区間記録を50秒以上更新」「2分30秒以上差からの逆転」のいずれか',
    description: '山へ勢いを叩き込む準エースの極み。箱根4区でタイム -50秒'
  },
  {
    id: 'ironman_of_hiratsuka',
    name: '平塚の鉄人',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_7'] },
    scaleByDistance: false,
    conditionText: '箱根7区で「2年連続区間賞」「区間記録を65秒以上更新」「3分以上差からの逆転」のいずれか',
    description: '寒暖差と単独走を涼しい顔で押し切る強靭さ。箱根7区でタイム -50秒'
  },
  {
    id: 'emperor_of_fukuro',
    name: '復路の帝王',
    category: 'special',
    costExp: null,
    bonusSec: 50,
    trigger: { courseIds: ['hakone_9'] },
    scaleByDistance: false,
    conditionText: '箱根9区で「区間賞かつ2位と2分差以上」「4分以上差からの逆転」「区間記録を50秒以上更新」のいずれか',
    description: '復路最長エース区間で他校をねじ伏せる圧倒的貫禄。箱根9区でタイム -50秒'
  },
  {
    id: 'conqueror_of_hakone_mountain',
    name: '箱根の山を制しもの',
    category: 'special',
    costExp: null,
    bonusSec: 55,
    trigger: { courseIds: ['hakone_5', 'hakone_6'] },
    scaleByDistance: false,
    conditionText: '箱根駅伝の5区と6区の両方で区間賞を獲得',
    description: '往路の山上り・復路の山下りを完全制覇した伝説。箱根5区・6区でタイム -55秒'
  },
  ...SPECIALIST_ABILITIES
];

window.HAKONE_DATA.ABILITY_MAP = window.HAKONE_DATA.ABILITIES.reduce((acc, ab) => {
  acc[ab.id] = ab;
  return acc;
}, {});

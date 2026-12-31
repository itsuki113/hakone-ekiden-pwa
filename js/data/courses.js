// コース・種目別の基準タイム、最大短縮幅、重み付け、特性定義
window.HAKONE_DATA = window.HAKONE_DATA || {};

const W_5000 = { speed: 0.30, stamina: 0.15, speedEndurance: 0.30, physical: 0.10, raceIQ: 0.15 };
const W_10000_HALF = { speed: 0.15, stamina: 0.30, speedEndurance: 0.25, physical: 0.15, raceIQ: 0.15 };
const W_HAKONE_1 = { speed: 0.25, stamina: 0.20, speedEndurance: 0.20, physical: 0.10, raceIQ: 0.25 };
const W_HAKONE_2 = { speed: 0.20, stamina: 0.25, speedEndurance: 0.25, physical: 0.20, raceIQ: 0.10 };
const W_HAKONE_3_4 = { speed: 0.25, stamina: 0.20, speedEndurance: 0.25, physical: 0.15, raceIQ: 0.15 };
const W_HAKONE_5 = { speed: 0.10, stamina: 0.25, speedEndurance: 0.15, physical: 0.35, raceIQ: 0.15 };
const W_HAKONE_6 = { speed: 0.25, stamina: 0.15, speedEndurance: 0.15, physical: 0.30, raceIQ: 0.15 };
const W_HAKONE_7_10 = { speed: 0.15, stamina: 0.30, speedEndurance: 0.20, physical: 0.15, raceIQ: 0.20 };

window.HAKONE_DATA.COURSES = {
  // トラック・ロード個人種目（最速目安：5000m 13:08 / 10000m 27:06 / ハーフ 59:30）
  m5000: {
    id: 'm5000',
    name: '5000m',
    pbKey: 'm5000',
    distanceKm: 5.0,
    baseTimeSec: 930,        // 15:30.0
    maxReductionSec: 152,    // 4年特化最速目安 13:08前後
    weights: W_5000,
    tags: ['track', 'front_race'],
    isEkiden: false,
    description: 'スピードとスピード持久力が問われるトラック中長距離。'
  },
  m10000: {
    id: 'm10000',
    name: '10000m',
    pbKey: 'm10000',
    distanceKm: 10.0,
    baseTimeSec: 1920,       // 32:00.0
    maxReductionSec: 308,    // 4年特化最速目安 27:06前後
    weights: W_10000_HALF,
    tags: ['track'],
    isEkiden: false,
    description: '大学駅伝の主力指標となるトラック長距離種目。'
  },
  half: {
    id: 'half',
    name: '日本学生ハーフマラソン',
    pbKey: 'half',
    distanceKm: 21.1,
    baseTimeSec: 4080,       // 68:00.0
    maxReductionSec: 572,    // 3年2月〜4年最速目安 59:30前後
    weights: W_10000_HALF,
    tags: ['road', 'solo_run'],
    isEkiden: false,
    description: '21.0975kmのロード決戦。スタミナとペース配分が鍵。'
  },
  all_japan_qualifier: {
    id: 'all_japan_qualifier',
    name: '全日本大学駅伝 予選会（10000m）',
    pbKey: 'm10000',
    distanceKm: 10.0,
    baseTimeSec: 1920,
    maxReductionSec: 308,
    weights: W_10000_HALF,
    tags: ['track', 'front_race'],
    isEkiden: false,
    description: '4組の合計タイムで本戦切符を争う10000m勝負。'
  },
  hakone_qualifier: {
    id: 'hakone_qualifier',
    name: '箱根駅伝 予選会（ハーフ）',
    pbKey: 'half',
    distanceKm: 21.1,
    baseTimeSec: 4080,
    maxReductionSec: 572,
    weights: W_10000_HALF,
    tags: ['road', 'up_down', 'solo_run'],
    isEkiden: false,
    description: '駐屯地と公園のアップダウンを駆け抜ける過酷なハーフ。'
  },

  // 出雲駅伝（1〜6区）
  izumo_1: {
    id: 'izumo_1',
    name: '出雲駅伝 1区',
    sectionNumber: 1,
    distanceKm: 8.0,
    baseTimeSec: 1515,
    maxReductionSec: 205,
    sectionRecordSec: 1325,  // 22:05
    weights: W_HAKONE_1,
    tags: ['front_race'],
    isEkiden: true,
    ekidenType: 'izumo',
    description: '出雲大社から飛び出すスピードスター区間。'
  },
  izumo_2: {
    id: 'izumo_2',
    name: '出雲駅伝 2区',
    sectionNumber: 2,
    distanceKm: 5.8,
    baseTimeSec: 1085,
    maxReductionSec: 152,
    sectionRecordSec: 942,   // 15:42
    weights: W_5000,
    tags: ['front_race'],
    isEkiden: true,
    ekidenType: 'izumo',
    description: '最短5.8kmの超高速スプリント駅伝区間。'
  },
  izumo_3: {
    id: 'izumo_3',
    name: '出雲駅伝 3区',
    sectionNumber: 3,
    distanceKm: 8.5,
    baseTimeSec: 1625,
    maxReductionSec: 225,
    sectionRecordSec: 1412,  // 23:32
    weights: W_HAKONE_2,
    tags: ['up_down'],
    isEkiden: true,
    ekidenType: 'izumo',
    description: 'エースが集結する中盤の勝負所。'
  },
  izumo_4: {
    id: 'izumo_4',
    name: '出雲駅伝 4区',
    sectionNumber: 4,
    distanceKm: 6.2,
    baseTimeSec: 1175,
    maxReductionSec: 162,
    sectionRecordSec: 1022,  // 17:02
    weights: W_HAKONE_3_4,
    tags: ['solo_run'],
    isEkiden: true,
    ekidenType: 'izumo',
    description: '短い距離で確実に流れを繋ぐつなぎ区間。'
  },
  izumo_5: {
    id: 'izumo_5',
    name: '出雲駅伝 5区',
    sectionNumber: 5,
    distanceKm: 6.4,
    baseTimeSec: 1220,
    maxReductionSec: 168,
    sectionRecordSec: 1060,  // 17:40
    weights: W_HAKONE_3_4,
    tags: ['up_down', 'solo_run'],
    isEkiden: true,
    ekidenType: 'izumo',
    description: '向かい風と細かい起伏を耐え抜くアンカー前。'
  },
  izumo_6: {
    id: 'izumo_6',
    name: '出雲駅伝 6区',
    sectionNumber: 6,
    distanceKm: 10.2,
    baseTimeSec: 1970,
    maxReductionSec: 272,
    sectionRecordSec: 1708,  // 28:28
    weights: W_10000_HALF,
    tags: ['up_down', 'solo_run'],
    isEkiden: true,
    ekidenType: 'izumo',
    description: '出雲最長10.2kmのアンカー決戦。'
  },

  // 全日本大学駅伝（1〜8区）
  alljapan_1: {
    id: 'alljapan_1',
    name: '全日本大学駅伝 1区',
    sectionNumber: 1,
    distanceKm: 9.5,
    baseTimeSec: 1810,
    maxReductionSec: 245,
    sectionRecordSec: 1575,  // 26:15
    weights: W_HAKONE_1,
    tags: ['front_race'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: '熱田神宮から一気に流れを作る9.5km。'
  },
  alljapan_2: {
    id: 'alljapan_2',
    name: '全日本大学駅伝 2区',
    sectionNumber: 2,
    distanceKm: 11.1,
    baseTimeSec: 2115,
    maxReductionSec: 282,
    sectionRecordSec: 1842,  // 30:42
    weights: W_HAKONE_2,
    tags: ['front_race'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: '各校のスピードエースが激突する11.1km。'
  },
  alljapan_3: {
    id: 'alljapan_3',
    name: '全日本大学駅伝 3区',
    sectionNumber: 3,
    distanceKm: 11.9,
    baseTimeSec: 2280,
    maxReductionSec: 302,
    sectionRecordSec: 1985,  // 33:05
    weights: W_HAKONE_3_4,
    tags: ['up_down'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: '橋のアップダウンが続く前半の要所。'
  },
  alljapan_4: {
    id: 'alljapan_4',
    name: '全日本大学駅伝 4区',
    sectionNumber: 4,
    distanceKm: 11.8,
    baseTimeSec: 2260,
    maxReductionSec: 298,
    sectionRecordSec: 1970,  // 32:50
    weights: W_HAKONE_3_4,
    tags: ['solo_run'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: '中盤の主導権を握る11.8km。'
  },
  alljapan_5: {
    id: 'alljapan_5',
    name: '全日本大学駅伝 5区',
    sectionNumber: 5,
    distanceKm: 12.4,
    baseTimeSec: 2380,
    maxReductionSec: 312,
    sectionRecordSec: 2075,  // 34:35
    weights: W_HAKONE_7_10,
    tags: ['solo_run'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: '後半の長距離区間へ勢いを繋ぐ12.4km。'
  },
  alljapan_6: {
    id: 'alljapan_6',
    name: '全日本大学駅伝 6区',
    sectionNumber: 6,
    distanceKm: 12.8,
    baseTimeSec: 2460,
    maxReductionSec: 322,
    sectionRecordSec: 2145,  // 35:45
    weights: W_HAKONE_7_10,
    tags: ['up_down', 'solo_run'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: '準エースが担う12.8kmの勝負区間。'
  },
  alljapan_7: {
    id: 'alljapan_7',
    name: '全日本大学駅伝 7区',
    sectionNumber: 7,
    distanceKm: 17.6,
    baseTimeSec: 3410,
    maxReductionSec: 445,
    sectionRecordSec: 2975,  // 49:35
    weights: W_HAKONE_2,
    tags: ['up_down', 'solo_run'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: 'エースが激走する17.6kmの長距離区間。'
  },
  alljapan_8: {
    id: 'alljapan_8',
    name: '全日本大学駅伝 8区',
    sectionNumber: 8,
    distanceKm: 19.7,
    baseTimeSec: 3840,
    maxReductionSec: 495,
    sectionRecordSec: 3355,  // 55:55
    weights: W_10000_HALF,
    tags: ['up_down', 'solo_run'],
    isEkiden: true,
    ekidenType: 'allJapan',
    description: '伊勢神宮へ飛び込む最長19.7kmのアンカー決戦。'
  },

  // 箱根駅伝（1〜10区）
  hakone_1: {
    id: 'hakone_1',
    name: '箱根駅伝 1区',
    sectionNumber: 1,
    distanceKm: 21.3,
    baseTimeSec: 4110,       // 68:30
    maxReductionSec: 515,    // 到達目安 59:55
    sectionRecordSec: 3628,  // 60:28
    weights: W_HAKONE_1,
    tags: ['front_race'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'maverick_of_tsurumi',
    shortProfile: '大手町〜鶴見・集団牽制とラストスパート',
    description: '全チーム一斉スタート。位置取りと終盤の切り替えが問われる。'
  },
  hakone_2: {
    id: 'hakone_2',
    name: '箱根駅伝 2区',
    sectionNumber: 2,
    distanceKm: 23.1,
    baseTimeSec: 4520,       // 75:20
    maxReductionSec: 630,    // 到達目安 64:50
    sectionRecordSec: 3909,  // 65:09
    weights: W_HAKONE_2,
    tags: ['front_race', 'up_down', 'uphill'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'demon_of_totsuka',
    shortProfile: '花の2区・権太坂と戸塚の壁（23.1km）',
    description: '各校のエースが集う最長クラス区間。終盤の急坂がランナーを試す。'
  },
  hakone_3: {
    id: 'hakone_3',
    name: '箱根駅伝 3区',
    sectionNumber: 3,
    distanceKm: 21.4,
    baseTimeSec: 4130,       // 68:50
    maxReductionSec: 590,    // 到達目安 59:00（30秒更新58:55狙い可）
    sectionRecordSec: 3565,  // 59:25
    weights: W_HAKONE_3_4,
    tags: ['downhill', 'up_down'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'god_of_shonan',
    shortProfile: '湘南海岸・序盤下りと強烈な海風',
    description: '遊行寺の下りから湘南海岸へ抜ける高速ロード区間。'
  },
  hakone_4: {
    id: 'hakone_4',
    name: '箱根駅伝 4区',
    sectionNumber: 4,
    distanceKm: 20.9,
    baseTimeSec: 4060,       // 67:40
    maxReductionSec: 500,    // 到達目安 59:20
    sectionRecordSec: 3600,  // 60:00
    weights: W_HAKONE_3_4,
    tags: ['up_down'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'gale_of_odawara',
    shortProfile: '平塚〜小田原・細かなアップダウンの準エース区間',
    description: '山上りへ繋ぐ重要区間。緩やかな起伏が脚を削る。'
  },
  hakone_5: {
    id: 'hakone_5',
    name: '箱根駅伝 5区',
    sectionNumber: 5,
    distanceKm: 20.8,
    baseTimeSec: 4680,       // 78:00
    maxReductionSec: 650,    // 到達目安 67:10
    sectionRecordSec: 4036,  // 67:16
    weights: W_HAKONE_5,
    tags: ['uphill', 'mountain'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'god_of_mountain',
    shortProfile: '天下の険・標高差864mの山上り',
    description: '箱根最大の難所。圧倒的なフィジカルと登坂力が勝敗を分ける。'
  },
  hakone_6: {
    id: 'hakone_6',
    name: '箱根駅伝 6区',
    sectionNumber: 6,
    distanceKm: 20.8,
    baseTimeSec: 3900,       // 65:00
    maxReductionSec: 530,    // 到達目安 56:10（30秒更新56:17狙い可）
    sectionRecordSec: 3407,  // 56:47
    weights: W_HAKONE_6,
    tags: ['downhill', 'mountain'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'god_of_downhill',
    shortProfile: '芦ノ湖〜小田原・命知らずの山下り',
    description: '凍てつく朝の急降下。脚の耐久力と下りのスピード技術が不可欠。'
  },
  hakone_7: {
    id: 'hakone_7',
    name: '箱根駅伝 7区',
    sectionNumber: 7,
    distanceKm: 21.3,
    baseTimeSec: 4140,       // 69:00
    maxReductionSec: 515,    // 到達目安 60:25
    sectionRecordSec: 3643,  // 60:43
    weights: W_HAKONE_7_10,
    tags: ['up_down', 'solo_run'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'ironman_of_hiratsuka',
    shortProfile: '小田原〜平塚・気温変化と単独走の忍耐',
    description: '復路の流れを左右する単独走区間。冷静なレース運びが光る。'
  },
  hakone_8: {
    id: 'hakone_8',
    name: '箱根駅伝 8区',
    sectionNumber: 8,
    distanceKm: 21.4,
    baseTimeSec: 4220,       // 70:20
    maxReductionSec: 405,    // 到達目安 63:35
    sectionRecordSec: 3825,  // 63:45
    weights: W_HAKONE_7_10,
    tags: ['uphill', 'up_down', 'solo_run'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'darling_of_yugyoji',
    shortProfile: '平塚〜戸塚・終盤に待ち受ける遊行寺の坂',
    description: '海沿いから後半の急坂へ。スタミナと単独走の強さが活きる。'
  },
  hakone_9: {
    id: 'hakone_9',
    name: '箱根駅伝 9区',
    sectionNumber: 9,
    distanceKm: 23.1,
    baseTimeSec: 4510,       // 75:10
    maxReductionSec: 510,    // 到達目安 66:40
    sectionRecordSec: 4035,  // 67:15
    weights: W_HAKONE_7_10,
    tags: ['downhill', 'solo_run'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'emperor_of_fukuro',
    shortProfile: '復路のエース区間・下り基調の23.1km',
    description: 'シード権争い・優勝争いが大きく動く復路最長区間。'
  },
  hakone_10: {
    id: 'hakone_10',
    name: '箱根駅伝 10区',
    sectionNumber: 10,
    distanceKm: 23.0,
    baseTimeSec: 4480,       // 74:40
    maxReductionSec: 490,    // 到達目安 66:30
    sectionRecordSec: 4051,  // 67:31
    weights: W_HAKONE_7_10,
    tags: ['solo_run'],
    isEkiden: true,
    ekidenType: 'hakone',
    specialAbilityId: 'prince_of_otemachi',
    shortProfile: '鶴見〜大手町・栄光のフィニッシュを託されるアンカー',
    description: '都会のビル風と極限のプレッシャーを受け止める23.0km。'
  }
};

window.HAKONE_DATA.HAKONE_SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
  (n) => window.HAKONE_DATA.COURSES[`hakone_${n}`]
);
window.HAKONE_DATA.IZUMO_SECTIONS = [1, 2, 3, 4, 5, 6].map(
  (n) => window.HAKONE_DATA.COURSES[`izumo_${n}`]
);
window.HAKONE_DATA.ALL_JAPAN_SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8].map(
  (n) => window.HAKONE_DATA.COURSES[`alljapan_${n}`]
);

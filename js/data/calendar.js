// 年間カレンダー定義（4月〜3月、各月4週固定、1年4月1週〜4年1月1週 計181ターン）
window.HAKONE_DATA = window.HAKONE_DATA || {};

// 年度内の月順序（4月始まり、翌年3月終わり）
window.HAKONE_DATA.ACADEMIC_MONTH_ORDER = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];

window.HAKONE_DATA.TOTAL_TURNS = 181;

// month -> week(1..4) のスケジュール定義
window.HAKONE_DATA.CALENDAR = {
  4: {
    1: { label: '新学期・通常練習', canEnterMeet: false, isSummerCamp: false, eventType: null },
    2: { label: '通常練習', canEnterMeet: false, isSummerCamp: false, eventType: null },
    3: { label: '通常練習', canEnterMeet: false, isSummerCamp: false, eventType: null },
    4: { label: '通常練習', canEnterMeet: false, isSummerCamp: false, eventType: null }
  },
  5: {
    1: { label: 'トラックシーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    2: { label: 'トラックシーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    3: { label: '関東インカレ', canEnterMeet: false, isSummerCamp: false, eventType: 'kanto_ic' },
    4: { label: 'トラックシーズン', canEnterMeet: true, isSummerCamp: false, eventType: null }
  },
  6: {
    1: { label: 'トラックシーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    2: { label: 'トラックシーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    3: { label: '全日本大学駅伝 予選会', canEnterMeet: false, isSummerCamp: false, eventType: 'all_japan_qualifier', skipIfSeed: 'allJapan' },
    4: { label: 'トラックシーズン', canEnterMeet: true, isSummerCamp: false, eventType: null }
  },
  7: {
    1: { label: '夏前記録会シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    2: { label: '夏前記録会シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    3: { label: '夏前記録会シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    4: { label: '夏前記録会シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null }
  },
  8: {
    1: { label: '夏合宿（第1次）', canEnterMeet: false, isSummerCamp: true, eventType: null },
    2: { label: '夏合宿（第2次）', canEnterMeet: false, isSummerCamp: true, eventType: null },
    3: { label: '夏合宿（第3次）', canEnterMeet: false, isSummerCamp: true, eventType: null },
    4: { label: '夏合宿（仕上げ）', canEnterMeet: false, isSummerCamp: true, eventType: null }
  },
  9: {
    1: { label: '秋シーズン開幕', canEnterMeet: true, isSummerCamp: false, eventType: null },
    2: { label: '秋シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    3: { label: '秋シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    4: { label: '秋シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null }
  },
  10: {
    1: { label: '駅伝シーズン直前', canEnterMeet: true, isSummerCamp: false, eventType: null },
    2: { label: '出雲駅伝', canEnterMeet: false, isSummerCamp: false, eventType: 'izumo' },
    3: { label: '通常調整', canEnterMeet: false, isSummerCamp: false, eventType: null },
    4: { label: '箱根駅伝 予選会', canEnterMeet: false, isSummerCamp: false, eventType: 'hakone_qualifier', skipIfSeed: 'hakone' }
  },
  11: {
    1: { label: '全日本大学駅伝', canEnterMeet: false, isSummerCamp: false, eventType: 'all_japan' },
    2: { label: '箱根選考シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    3: { label: '箱根選考シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null },
    4: { label: '箱根選考シーズン', canEnterMeet: true, isSummerCamp: false, eventType: null }
  },
  12: {
    1: { label: '箱根最終アピール', canEnterMeet: true, isSummerCamp: false, eventType: null },
    2: { label: '箱根エントリー締切', canEnterMeet: true, isSummerCamp: false, eventType: null, promptHakoneSectionAfter: true },
    3: { label: '箱根調整', canEnterMeet: false, isSummerCamp: false, eventType: null },
    4: { label: '箱根直前調整', canEnterMeet: false, isSummerCamp: false, eventType: null }
  },
  1: {
    1: { label: '箱根駅伝', canEnterMeet: false, isSummerCamp: false, eventType: 'hakone' },
    2: { label: '新チーム始動', canEnterMeet: false, isSummerCamp: false, eventType: null },
    3: { label: '冬季ベース作り', canEnterMeet: false, isSummerCamp: false, eventType: null },
    4: { label: '冬季ベース作り', canEnterMeet: false, isSummerCamp: false, eventType: null }
  },
  2: {
    1: { label: '冬季ロード練習', canEnterMeet: false, isSummerCamp: false, eventType: null },
    2: { label: 'ハーフ直前調整', canEnterMeet: false, isSummerCamp: false, eventType: null },
    3: { label: '日本学生ハーフマラソン', canEnterMeet: false, isSummerCamp: false, eventType: 'student_half' },
    4: { label: '春季合宿準備', canEnterMeet: false, isSummerCamp: false, eventType: null }
  },
  3: {
    1: { label: '春季強化練習', canEnterMeet: false, isSummerCamp: false, eventType: null },
    2: { label: '春季強化練習', canEnterMeet: false, isSummerCamp: false, eventType: null },
    3: { label: 'トラック移行期', canEnterMeet: false, isSummerCamp: false, eventType: null },
    4: { label: '年度末まとめ', canEnterMeet: false, isSummerCamp: false, eventType: null }
  }
};

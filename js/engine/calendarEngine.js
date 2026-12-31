// カレンダー＆ターン進行エンジン（1年4月1週〜4年1月1週 計181ターン）
window.HAKONE_ENGINE = window.HAKONE_ENGINE || {};

window.HAKONE_ENGINE.Calendar = (() => {
  function getTurnNumber(turn) {
    const order = window.HAKONE_DATA.ACADEMIC_MONTH_ORDER;
    const monthIdx = order.indexOf(turn.month);
    if (monthIdx === -1) return 1;
    return (turn.year - 1) * 48 + monthIdx * 4 + turn.week;
  }

  function getTurnFromNumber(turnNum) {
    const clamped = Math.max(1, Math.min(window.HAKONE_DATA.TOTAL_TURNS, turnNum));
    const zeroBased = clamped - 1;
    const year = Math.floor(zeroBased / 48) + 1;
    const rem = zeroBased % 48;
    const monthIdx = Math.floor(rem / 4);
    const week = (rem % 4) + 1;
    return {
      year,
      month: window.HAKONE_DATA.ACADEMIC_MONTH_ORDER[monthIdx],
      week
    };
  }

  function isFinalTurn(turn) {
    return getTurnNumber(turn) >= window.HAKONE_DATA.TOTAL_TURNS;
  }

  function advanceTurn(save) {
    const currentNum = getTurnNumber(save.turn);
    if (currentNum >= window.HAKONE_DATA.TOTAL_TURNS) {
      return { finished: true, yearChanged: false };
    }

    const prevYear = save.turn.year;
    const nextTurn = getTurnFromNumber(currentNum + 1);
    save.turn = nextTurn;

    let yearChanged = false;
    if (nextTurn.year > prevYear) {
      yearChanged = true;
      save.seasonRecords = window.HAKONE_ENGINE.Storage.createEmptySeasonRecords(nextTurn.year);
      save.qualified = {
        allJapan: Boolean(save.seeds.allJapan),
        hakone: Boolean(save.seeds.hakone)
      };
      save.preferredHakoneSection = null;
    }

    return { finished: false, yearChanged };
  }

  function getRawWeekDef(turn) {
    const cal = window.HAKONE_DATA.CALENDAR;
    return (cal[turn.month] && cal[turn.month][turn.week]) || {
      label: '通常練習',
      canEnterMeet: false,
      isSummerCamp: false,
      eventType: null
    };
  }

  // 関東インカレ参加標準記録（5000m 14:10 / 10000m 29:00 / ハーフ 65:00 or 10000m 30:30）
  const KANTO_IC_STANDARDS = {
    m5000: { maxSec: 850, label: '5000m 14:10.0以内' },
    m10000: { maxSec: 1740, label: '10000m 29:00.0以内' },
    half: { maxHalfSec: 3900, max10000Sec: 1830, label: 'ハーフ 65:00.0以内 または 10000m 30:30.0以内' }
  };

  function getKantoICEligibility(save) {
    const pb = save?.personalBests || {};
    const m5000 = pb.m5000 !== null && pb.m5000 !== undefined && pb.m5000 <= KANTO_IC_STANDARDS.m5000.maxSec;
    const m10000 = pb.m10000 !== null && pb.m10000 !== undefined && pb.m10000 <= KANTO_IC_STANDARDS.m10000.maxSec;
    const half = (pb.half !== null && pb.half !== undefined && pb.half <= KANTO_IC_STANDARDS.half.maxHalfSec)
      || (pb.m10000 !== null && pb.m10000 !== undefined && pb.m10000 <= KANTO_IC_STANDARDS.half.max10000Sec);
    return {
      m5000,
      m10000,
      half,
      anyEligible: m5000 || m10000 || half,
      standards: KANTO_IC_STANDARDS
    };
  }

  function getWeekSchedule(save) {
    const raw = getRawWeekDef(save.turn);
    const schedule = {
      ...raw,
      effectiveEventType: raw.eventType,
      displayLabel: raw.label,
      statusNote: null
    };

    // 関東インカレ：参加標準記録を1種目も切っていない場合は出場不可（通常練習）
    if (raw.eventType === 'kanto_ic') {
      const elig = getKantoICEligibility(save);
      if (!elig.anyEligible) {
        schedule.effectiveEventType = null;
        schedule.displayLabel = '通常練習（関東IC標準未突破）';
        schedule.statusNote = '参加標準記録（5000m 14:10 / 10000m 29:00 / ハーフ 65:00・10000m 30:30）未突破のため出場不可';
      }
    }

    // 出雲駅伝：箱根シード権を保持していない場合は出場不可
    if (raw.eventType === 'izumo' && !save.seeds.hakone) {
      schedule.effectiveEventType = null;
      schedule.displayLabel = '通常練習（箱根シードなし・出雲不出場）';
      schedule.statusNote = '前年度の箱根シード権がないため出雲駅伝は出場不可';
    }

    // シード権による予選会免除
    if (raw.skipIfSeed && save.seeds[raw.skipIfSeed]) {
      schedule.effectiveEventType = null;
      schedule.displayLabel = raw.skipIfSeed === 'hakone'
        ? '通常練習（箱根シード免除）'
        : '通常練習（全日本シード免除）';
      schedule.statusNote = 'シード権保持のため予選会免除';
    }

    // 全日本大学駅伝：シードなし＆予選未通過
    if (raw.eventType === 'all_japan' && !save.seeds.allJapan && !save.qualified.allJapan) {
      schedule.effectiveEventType = null;
      schedule.displayLabel = '通常練習（全日本予選敗退）';
      schedule.statusNote = '予選会敗退のため本戦不出場';
    }

    // 箱根駅伝：シードなし＆予選未通過
    if (raw.eventType === 'hakone' && !save.seeds.hakone && !save.qualified.hakone) {
      if (save.turn.year === 4) {
        // 4年1月1週は本戦不出場でもキャリア終了イベントとして処理する
        schedule.effectiveEventType = 'hakone_missed_final';
        schedule.displayLabel = '箱根駅伝（不出場・大学最終週）';
        schedule.statusNote = '予選敗退により本戦出場ならず';
      } else {
        schedule.effectiveEventType = null;
        schedule.displayLabel = '通常練習（箱根予選敗退）';
        schedule.statusNote = '予選会敗退のため本戦不出場';
      }
    }

    return schedule;
  }

  function shouldPromptHakoneSection(save, completedTurn) {
    // 12月2週終了時、箱根出場権（シードまたは予選通過）がある場合
    const isDecWeek2 = completedTurn.month === 12 && completedTurn.week === 2;
    const hasHakoneTicket = Boolean(save.seeds.hakone || save.qualified.hakone);
    return isDecWeek2 && hasHakoneTicket;
  }

  return {
    KANTO_IC_STANDARDS,
    getKantoICEligibility,
    getTurnNumber,
    getTurnFromNumber,
    isFinalTurn,
    advanceTurn,
    getWeekSchedule,
    shouldPromptHakoneSection
  };
})();

// レース計算・メンバー選考・特殊能力発動・条件獲得判定エンジン
window.HAKONE_ENGINE = window.HAKONE_ENGINE || {};

window.HAKONE_ENGINE.Race = (() => {
  const { round1, clamp, getFatigueRacePenaltyRate, getGrowthInfo, getScenarioInfo } = window.HAKONE_ENGINE.Training;

  // 試合完走時の実戦ステータス成長（練習1回分より確実に多く伸びる設定）
  function applyRaceStatGrowth(save, course, baseTotalPoints, rank) {
    const { multiplier: growthMult, scenario } = getGrowthInfo(save);
    const raceMult = scenario.raceStatMultiplier || 1.0;
    const rankBonus = rank === 1 ? 0.9 : rank <= 3 ? 0.6 : rank <= 8 ? 0.3 : 0;
    const totalBudget = (baseTotalPoints + rankBonus) * raceMult * growthMult;
    const statDeltas = {};

    Object.entries(course.weights).forEach(([k, w]) => {
      if (typeof save.stats[k] !== 'number') return;
      const gain = round1(totalBudget * w);
      if (gain <= 0) return;
      const before = save.stats[k];
      save.stats[k] = round1(clamp(before + gain, 0, 100));
      statDeltas[k] = round1(save.stats[k] - before);
    });

    return statDeltas;
  }

  function calcWeightedScore(stats, weights) {
    let total = 0;
    Object.keys(weights).forEach((k) => {
      total += (stats[k] || 0) * weights[k];
    });
    return round1(clamp(total, 0, 100));
  }

  function getDistanceScale(course) {
    // 21km（箱根標準）を1.0として短距離は短縮秒数をスケール調整
    return Math.min(1.0, Math.max(0.25, course.distanceKm / 21.0));
  }

  function evaluateAbilities(abilityIds, course) {
    const map = window.HAKONE_DATA.ABILITY_MAP;
    const scale = getDistanceScale(course);
    const triggered = [];
    let totalBonusSec = 0;
    let badVarianceMultiplier = 1.0;

    (abilityIds || []).forEach((id) => {
      const ab = map[id];
      if (!ab) return;
      const t = ab.trigger || {};
      let active = false;

      if (t.allRaces) active = true;
      if (!active && t.ekidenOnly && course.isEkiden) active = true;
      if (!active && t.ekidenTypes && course.ekidenType && t.ekidenTypes.includes(course.ekidenType)) active = true;
      if (!active && t.ekidenSections && course.isEkiden && t.ekidenSections.includes(course.sectionNumber)) active = true;
      if (!active && t.courseIds && t.courseIds.includes(course.id)) active = true;
      if (!active && t.tags && course.tags && t.tags.some((tag) => course.tags.includes(tag))) active = true;

      if (active) {
        const specificBonus = ab.courseBonusSec && typeof ab.courseBonusSec[course.id] === 'number'
          ? ab.courseBonusSec[course.id]
          : null;
        const appliedSec = specificBonus !== null
          ? round1(specificBonus)
          : round1(ab.scaleByDistance ? ab.bonusSec * scale : ab.bonusSec);
        totalBonusSec = round1(totalBonusSec + appliedSec);
        if (ab.badVarianceMultiplier) {
          badVarianceMultiplier *= ab.badVarianceMultiplier;
        }
        triggered.push({
          id: ab.id,
          name: ab.name,
          category: ab.category,
          bonusSec: appliedSec
        });
      }
    });

    return { triggered, totalBonusSec, badVarianceMultiplier };
  }

  function simulateRun(stats, abilityIds, fatigue, course, options = {}) {
    const weightedScore = calcWeightedScore(stats, course.weights);
    const abResult = evaluateAbilities(abilityIds, course);
    const base = course.baseTimeSec;
    const distScale = getDistanceScale(course);

    // 気分屋：気分によって実力が 75%〜125% の間で変化
    let moodFactor = 1.0;
    let moodPercent = null;
    if ((abilityIds || []).includes('mood_swinger') && !options.deterministic) {
      moodFactor = Math.round((0.75 + Math.random() * 0.50) * 100) / 100; // 0.75〜1.25
      moodPercent = Math.round(moodFactor * 100);
      abResult.triggered.push({
        id: 'mood_swinger',
        name: '気分屋',
        category: 'normal',
        bonusSec: 0,
        labelOverride: `気分屋 (実力${moodPercent}%)`
      });
    }

    // 対格上：自分より実力スコアが高い格上ライバルがいるレースで能力アップ
    let giantKillerBonus = 0;
    if ((abilityIds || []).includes('giant_killer') && Array.isArray(options.rivals) && options.rivals.length > 0) {
      const topScores = options.rivals.slice(0, 3).map((rv) => rv.score);
      const topRivalAvg = topScores.reduce((a, b) => a + b, 0) / topScores.length;
      const gap = topRivalAvg - weightedScore;
      if (gap > 0) {
        giantKillerBonus = round1(clamp(16 + gap * 0.55, 16, 28) * distScale);
        abResult.totalBonusSec = round1(abResult.totalBonusSec + giantKillerBonus);
        abResult.triggered.push({
          id: 'giant_killer',
          name: '対格上',
          category: 'normal',
          bonusSec: giantKillerBonus
        });
      }
    }

    const effectiveScore = weightedScore * moodFactor;
    const statReduction = course.maxReductionSec * (effectiveScore / 100);
    const fatiguePenaltyRate = getFatigueRacePenaltyRate(fatigue);
    const fatiguePenaltySec = round1(base * fatiguePenaltyRate);

    // 展開・調子ブレ：基準タイムの -0.5% 〜 +0.8%
    // raceIQが高いほどタイム悪化側（+0.8%側＝大崩れ）を縮小
    const minVar = -0.005 * base;
    const iqShrink = 1 - 0.65 * (clamp(stats.raceIQ || 0, 0, 100) / 100);
    const maxBadVar = 0.008 * base * iqShrink * abResult.badVarianceMultiplier;
    const varianceSec = options.deterministic
      ? 0
      : round1(minVar + Math.random() * (maxBadVar - minVar));

    const finalTimeSec = round1(
      base - statReduction - abResult.totalBonusSec + fatiguePenaltySec + varianceSec
    );

    return {
      weightedScore,
      effectiveScore: round1(effectiveScore),
      moodPercent,
      finalTimeSec,
      baseTimeSec: base,
      statReductionSec: round1(statReduction),
      abilityBonusSec: abResult.totalBonusSec,
      triggeredAbilities: abResult.triggered,
      fatiguePenaltySec,
      varianceSec
    };
  }

  // 直近2ヶ月（8週）以内の記録会ボーナス計算
  function calcRecentMeetBonus(save) {
    const currentTurnNum = window.HAKONE_ENGINE.Calendar.getTurnNumber(save.turn);
    const valid = (save.recentRecords || []).filter((r) => {
      const recNum = window.HAKONE_ENGINE.Calendar.getTurnNumber({
        year: r.year,
        month: r.month,
        week: r.week
      });
      return currentTurnNum - recNum >= 0 && currentTurnNum - recNum <= 8;
    });

    if (valid.length === 0) return { bonus: 0, count: 0 };

    // 記録の質に応じて最大12点
    let bestBonus = 0;
    valid.forEach((rec) => {
      const course = window.HAKONE_DATA.COURSES[rec.type];
      if (!course) return;
      const ratio = clamp((course.baseTimeSec - rec.timeSec) / course.maxReductionSec, 0, 1.1);
      const b = round1(3 + ratio * 9);
      if (b > bestBonus) bestBonus = b;
    });

    return { bonus: bestBonus, count: valid.length };
  }

  function evaluateSelection(save, course, baseBorderScore) {
    const scenario = getScenarioInfo(save);
    const borderScore = baseBorderScore > 0
      ? Math.max(10, baseBorderScore + (scenario.selectionBorderOffset || 0))
      : 0;

    if (save.injuryWeeks > 0) {
      return {
        selected: false,
        reason: `怪我離脱中（復帰まであと${save.injuryWeeks}週）のため自動落選`,
        selectionScore: 0,
        borderScore,
        weightedScore: calcWeightedScore(save.stats, course.weights),
        meetBonus: 0,
        fatiguePenaltyPts: 0
      };
    }

    const weightedScore = calcWeightedScore(save.stats, course.weights);
    const abResult = evaluateAbilities(save.abilities, course);
    const abilityPts = round1(abResult.totalBonusSec * 0.12);
    const { bonus: meetBonus } = calcRecentMeetBonus(save);
    const fatiguePenaltyPts = round1(getFatigueRacePenaltyRate(save.fatigue) * 400);
    const selectionScore = round1(weightedScore + abilityPts + meetBonus - fatiguePenaltyPts);

    const selected = selectionScore >= borderScore;
    return {
      selected,
      reason: selected
        ? `選考ポイント ${selectionScore.toFixed(1)}（${scenario.schoolTier || ''}基準 ${borderScore}）で代表入り！`
        : `選考ポイント ${selectionScore.toFixed(1)}（${scenario.schoolTier || ''}基準 ${borderScore} に届かず落選）`,
      selectionScore,
      borderScore,
      weightedScore,
      abilityPts,
      meetBonus,
      fatiguePenaltyPts
    };
  }

  function pickBestSection(save, sections) {
    let best = sections[0];
    let bestVal = -Infinity;
    sections.forEach((sec) => {
      const sim = simulateRun(save.stats, save.abilities, 0, sec, { deterministic: true });
      // 区間記録（または基準タイム）に対する優位度で最も適した区間を判定
      const refTime = sec.sectionRecordSec || (sec.baseTimeSec - sec.maxReductionSec * 0.85);
      const relativeGain = (refTime - sim.finalTimeSec) / sec.maxReductionSec;
      if (relativeGain > bestVal) {
        bestVal = relativeGain;
        best = sec;
      }
    });
    return best;
  }

  function generateRivalTimes(course, count, levelConfig) {
    const { meanScore, spread, topAceBoost, aceAbilityBonusSec = 0 } = levelConfig;
    const distScale = getDistanceScale(course);
    // その年のライバル層の当たり年・手薄年ブレ（±5.5点）
    const yearShift = (Math.random() - 0.5) * 11;
    const rivals = [];
    for (let i = 0; i < count; i++) {
      const u = (Math.random() + Math.random()) / 2;
      let score = meanScore + yearShift + (u - 0.5) * 2 * spread;
      let rivalAbBonus = 0;

      if (i === 0) {
        // 他校の超高校級・留学生エース枠（年によって強弱あり）
        score += topAceBoost * (0.65 + Math.random() * 0.65);
        rivalAbBonus = aceAbilityBonusSec * (0.4 + Math.random() * 0.85) * distScale;
      } else if (i === 1) {
        score += topAceBoost * (0.35 + Math.random() * 0.5);
        rivalAbBonus = aceAbilityBonusSec * (0.25 + Math.random() * 0.6) * distScale;
      } else if (i === 2) {
        score += topAceBoost * (0.15 + Math.random() * 0.4);
        rivalAbBonus = aceAbilityBonusSec * (0.15 + Math.random() * 0.45) * distScale;
      }
      score = clamp(score, 22, 99);

      const rivalTime = round1(
        course.baseTimeSec
        - course.maxReductionSec * (score / 100)
        - rivalAbBonus
        + (Math.random() - 0.45) * 0.014 * course.baseTimeSec
      );
      rivals.push({ timeSec: rivalTime, score });
    }
    rivals.sort((a, b) => a.timeSec - b.timeSec);
    return rivals;
  }

  function updatePersonalBest(save, course, timeSec) {
    const key = course.pbKey;
    if (!key) return { updated: false, prevSec: null };
    const prev = save.personalBests[key];
    if (prev === null || timeSec < prev) {
      save.personalBests[key] = timeSec;
      return { updated: true, prevSec: prev };
    }
    return { updated: false, prevSec: prev };
  }

  // 任意の記録会（5000m / 10000m）
  function runTrackMeet(save, courseId) {
    const course = window.HAKONE_DATA.COURSES[courseId];
    if (!course) throw new Error(`Unknown course: ${courseId}`);

    const rivals = generateRivalTimes(course, 19, { meanScore: 54, spread: 24, topAceBoost: 10 });
    const run = simulateRun(save.stats, save.abilities, save.fatigue, course, { rivals });
    const rank = rivals.filter((r) => r.timeSec < run.finalTimeSec).length + 1;
    const pb = updatePersonalBest(save, course, run.finalTimeSec);

    // 記録会出場による疲労+12、実戦ステ成長、EXP獲得（調整後）、直近記録保存
    const scenario = getScenarioInfo(save);
    save.fatigue = clamp(save.fatigue + 12, 0, 100);
    const rawExp = 6 + (pb.updated ? 4 : 0) + (rank <= 3 ? 3 : rank <= 8 ? 2 : 0);
    const expGain = Math.round(rawExp * (scenario.raceExpMultiplier || 1.0));
    save.exp += expGain;
    const raceStatDeltas = applyRaceStatGrowth(save, course, 2.4, rank);

    save.recentRecords.push({
      type: course.id,
      timeSec: run.finalTimeSec,
      year: save.turn.year,
      month: save.turn.month,
      week: save.turn.week
    });
    // 古い記録を整理（直近10件保持）
    if (save.recentRecords.length > 10) {
      save.recentRecords = save.recentRecords.slice(-10);
    }

    if (pb.updated) {
      save.careerHighlights.push(
        `${save.turn.year}年${save.turn.month}月 ${course.name} 自己ベスト更新（${window.HAKONE_UI.Formatters.formatTime(run.finalTimeSec)}）`
      );
    }

    save.lastLog = `${course.name}記録会：${window.HAKONE_UI.Formatters.formatTime(run.finalTimeSec)}（${rank}位${pb.updated ? '・PB更新!' : ''} / EXP+${expGain}）`;

    return {
      eventTitle: `${course.name} 記録会`,
      selected: true,
      course,
      run,
      rank,
      totalRunners: 20,
      pb,
      expGain,
      raceStatDeltas,
      fatigueDelta: 12,
      newSpecialAbilities: [],
      teamResult: null
    };
  }

  // カレンダー固定の大会を実行
  function runScheduledRace(save, eventType, options = {}) {
    const F = window.HAKONE_UI.Formatters;
    let course;
    let eventTitle;
    let borderScore = 0;
    let rivalConfig = { meanScore: 60, spread: 24, topAceBoost: 12 };
    let fatigueCost = 14;

    if (eventType === 'kanto_ic') {
      const choice = ['m5000', 'm10000', 'half'].includes(options.distanceId) ? options.distanceId : 'm5000';
      course = window.HAKONE_DATA.COURSES[choice];
      eventTitle = `関東インカレ（${choice === 'half' ? 'ハーフマラソン' : course.name}）`;
      borderScore = 38;
      rivalConfig = { meanScore: 64, spread: 24, topAceBoost: 18, aceAbilityBonusSec: 28 };
      fatigueCost = choice === 'half' ? 16 : 14;

      // 関東インカレ参加標準記録チェック
      const elig = window.HAKONE_ENGINE.Calendar.getKantoICEligibility(save);
      if (!elig[choice]) {
        const stdLabel = elig.standards[choice].label;
        save.exp += 2;
        save.lastLog = `${eventTitle}は参加標準記録（${stdLabel}）未突破のため出場不可。`;
        return {
          eventTitle,
          selected: false,
          selection: {
            selected: false,
            reason: `参加標準記録（${stdLabel}）を突破していないため出場できません。`
          },
          course,
          run: null,
          rank: null,
          totalRunners: 20,
          pb: { updated: false },
          expGain: 2,
          raceStatDeltas: {},
          fatigueDelta: 0,
          newSpecialAbilities: [],
          teamResult: null
        };
      }
    } else if (eventType === 'all_japan_qualifier') {
      course = window.HAKONE_DATA.COURSES.all_japan_qualifier;
      eventTitle = '全日本大学駅伝 予選会';
      borderScore = 34;
      rivalConfig = { meanScore: 58, spread: 22, topAceBoost: 14, aceAbilityBonusSec: 18 };
      fatigueCost = 15;
    } else if (eventType === 'izumo') {
      const picked = options.sectionNumber && window.HAKONE_DATA.COURSES[`izumo_${options.sectionNumber}`];
      course = picked || pickBestSection(save, window.HAKONE_DATA.IZUMO_SECTIONS);
      eventTitle = `出雲駅伝（${course.sectionNumber}区）`;
      borderScore = 42;
      rivalConfig = { meanScore: 66, spread: 23, topAceBoost: 16, aceAbilityBonusSec: 34 };
      fatigueCost = 14;
    } else if (eventType === 'hakone_qualifier') {
      course = window.HAKONE_DATA.COURSES.hakone_qualifier;
      eventTitle = '箱根駅伝 予選会';
      borderScore = 35;
      rivalConfig = { meanScore: 59, spread: 22, topAceBoost: 15, aceAbilityBonusSec: 20 };
      fatigueCost = 18;
    } else if (eventType === 'all_japan') {
      const picked = options.sectionNumber && window.HAKONE_DATA.COURSES[`alljapan_${options.sectionNumber}`];
      course = picked || pickBestSection(save, window.HAKONE_DATA.ALL_JAPAN_SECTIONS);
      eventTitle = `全日本大学駅伝（${course.sectionNumber}区）`;
      borderScore = 44;
      rivalConfig = { meanScore: 67, spread: 23, topAceBoost: 16, aceAbilityBonusSec: 36 };
      fatigueCost = 16;
    } else if (eventType === 'hakone') {
      const pref = save.preferredHakoneSection;
      course = (pref && window.HAKONE_DATA.COURSES[`hakone_${pref}`])
        ? window.HAKONE_DATA.COURSES[`hakone_${pref}`]
        : pickBestSection(save, window.HAKONE_DATA.HAKONE_SECTIONS);
      eventTitle = `箱根駅伝（${course.sectionNumber}区）`;
      borderScore = 45;
      rivalConfig = { meanScore: 67, spread: 25, topAceBoost: 17, aceAbilityBonusSec: 38 };
      fatigueCost = 20;
    } else if (eventType === 'student_half') {
      course = window.HAKONE_DATA.COURSES.half;
      eventTitle = '日本学生ハーフマラソン';
      borderScore = 0; // 怪我中でなければ出場可
      rivalConfig = { meanScore: 62, spread: 24, topAceBoost: 17, aceAbilityBonusSec: 24 };
      fatigueCost = 16;
    } else if (eventType === 'hakone_missed_final') {
      // 4年目に箱根予選落ちした際のキャリア締めくくり
      save.careerHighlights.push('4年 箱根駅伝 予選会敗退により本戦出場ならず');
      return {
        eventTitle: '第100回 箱根駅伝（予選敗退）',
        selected: false,
        selection: {
          selected: false,
          reason: '予選会を突破できず、4年目の箱根路に立つことは叶わなかった。悔しさを胸に大学陸上を終える。'
        },
        course: window.HAKONE_DATA.COURSES.hakone_1,
        run: null,
        expGain: 10,
        fatigueDelta: 0,
        newSpecialAbilities: [],
        teamResult: { summary: '箱根駅伝 本戦不出場' }
      };
    }

    const selection = evaluateSelection(save, course, borderScore);

    const scenario = getScenarioInfo(save);
    const tBase = scenario.teamBaseRank || { allJapanQual: 6, hakoneQual: 7, allJapan: 10, hakone: 11 };

    // 落選時もチーム結果（予選会・全日本・箱根）はシナリオの学校地力に応じて簡易シミュレートする
    if (!selection.selected) {
      let teamResult = null;
      const jitter = Math.floor(Math.random() * 5) - 2; // -2..+2
      if (eventType === 'all_japan_qualifier') {
        const teamRank = clamp(tBase.allJapanQual + jitter, 1, 20);
        const passed = teamRank <= 7;
        save.qualified.allJapan = passed;
        teamResult = {
          teamRank,
          passed,
          summary: passed
            ? `チームは総合${teamRank}位で予選突破！（本戦出場権獲得）`
            : `チームは総合${teamRank}位で予選敗退…`
        };
      } else if (eventType === 'hakone_qualifier') {
        const teamRank = clamp(tBase.hakoneQual + jitter, 1, 20);
        const passed = teamRank <= 10;
        save.qualified.hakone = passed;
        teamResult = {
          teamRank,
          passed,
          summary: passed
            ? `チームは総合${teamRank}位で箱根予選会突破！`
            : `チームは総合${teamRank}位で箱根予選会敗退…`
        };
      } else if (eventType === 'all_japan') {
        const teamRank = clamp(tBase.allJapan + jitter, 1, 20);
        const seeded = teamRank <= 8;
        save.seeds.allJapan = seeded;
        teamResult = {
          teamRank,
          seeded,
          summary: seeded
            ? `チーム総合${teamRank}位！翌年の全日本シード権を獲得！`
            : `チーム総合${teamRank}位（シード圏外）`
        };
      } else if (eventType === 'hakone') {
        const teamRank = clamp(tBase.hakone + jitter, 1, 20);
        const seeded = teamRank <= 10;
        save.seeds.hakone = seeded;
        teamResult = {
          teamRank,
          seeded,
          summary: seeded
            ? `チーム総合${teamRank}位！翌年の箱根シード権を獲得！`
            : `チーム総合${teamRank}位（シード獲得ならず）`
        };
      }

      const benchExp = scenario.id === 'scenario_02' ? 4 : 2;
      save.exp += benchExp;
      save.lastLog = `${eventTitle}は代表落選。スタンドから仲間を応援した（EXP+${benchExp}）。`;

      return {
        eventTitle,
        selected: false,
        selection,
        course,
        run: null,
        rank: null,
        totalRunners: 20,
        pb: { updated: false },
        expGain: benchExp,
        raceStatDeltas: {},
        fatigueDelta: 0,
        newSpecialAbilities: [],
        teamResult
      };
    }

    // 代表入りして出走！
    const rivals = generateRivalTimes(course, 19, rivalConfig);
    const run = simulateRun(save.stats, save.abilities, save.fatigue, course, { rivals });
    const rank = rivals.filter((r) => r.timeSec < run.finalTimeSec).length + 1;
    const secondTimeSec = rank === 1 ? rivals[0].timeSec : null;
    const marginOverSecondSec = rank === 1 ? round1(secondTimeSec - run.finalTimeSec) : 0;
    const isSectionRecord = Boolean(course.sectionRecordSec && run.finalTimeSec < course.sectionRecordSec);

    // 駅伝の中継時タイム差・逆転ドラマ簡易シミュレート
    let handoffGapSec = 0;
    let handoffRank = 1;
    let finishTeamPos = rank;
    let overtookToFirst = false;

    if (course.isEkiden) {
      if (course.sectionNumber === 1) {
        handoffGapSec = 0;
        handoffRank = 1;
        finishTeamPos = rank;
      } else {
        // タスキ受け取り時の先頭との差（0〜320秒程度）
        const baseTeamGap = save.seeds.hakone ? 115 : 190;
        handoffGapSec = Math.max(0, Math.round(baseTeamGap + (Math.random() - 0.35) * 260));
        handoffRank = handoffGapSec === 0 ? 1 : clamp(Math.round(1 + handoffGapSec / 26), 2, 20);
        // 現先頭チームの当該区間走者タイム（中位〜上位ライバル＋稀に箱根特有のブレーキ展開）
        const leaderIdx = Math.min(rivals.length - 1, Math.floor(Math.random() * 8) + 4);
        const isMountain5 = course.id === 'hakone_5';
        const brakeProb = isMountain5 ? 0.28 : 0.20;
        const leaderBrakeSec = Math.random() < brakeProb
          ? Math.round((isMountain5 ? 130 : 100) + Math.random() * (isMountain5 ? 130 : 110))
          : 0;
        const currentLeaderSectionTime = rivals[leaderIdx].timeSec + leaderBrakeSec;
        const gapAfter = round1(handoffGapSec + (run.finalTimeSec - currentLeaderSectionTime));
        if (gapAfter <= 0 && handoffGapSec > 0) {
          overtookToFirst = true;
          finishTeamPos = 1;
        } else if (gapAfter <= 0) {
          finishTeamPos = 1;
        } else {
          finishTeamPos = clamp(Math.round(1 + gapAfter / 26), 2, 20);
        }
      }
    }

    const pb = updatePersonalBest(save, course, run.finalTimeSec);
    save.fatigue = clamp(save.fatigue + fatigueCost, 0, 100);
    const rawExp = 8 + (rank === 1 ? 10 : rank <= 3 ? 6 : rank <= 8 ? 3 : 1) + (isSectionRecord ? 6 : 0);
    const expGain = Math.round(rawExp * (scenario.raceExpMultiplier || 1.0));
    save.exp += expGain;
    const baseRacePoints = course.isEkiden ? 4.2 : 3.2;
    const raceStatDeltas = applyRaceStatGrowth(save, course, baseRacePoints, rank);

    // チーム結果とシード・予選通過判定（シナリオの学校地力＋個人貢献）
    let teamResult = null;
    const contribScale = scenario.id === 'scenario_04' ? 0.65 : 0.45;
    const teamContrib = Math.round((10 - rank) * contribScale);

    if (eventType === 'all_japan_qualifier') {
      const teamRank = clamp(tBase.allJapanQual - teamContrib + Math.floor(Math.random() * 3) - 1, 1, 20);
      const passed = teamRank <= 7;
      save.qualified.allJapan = passed;
      teamResult = {
        teamRank,
        passed,
        summary: passed
          ? `チーム総合${teamRank}位で全日本大学駅伝 予選突破！`
          : `チーム総合${teamRank}位で予選敗退（7位以内ならず）`
      };
    } else if (eventType === 'hakone_qualifier') {
      const teamRank = clamp(tBase.hakoneQual - teamContrib + Math.floor(Math.random() * 3) - 1, 1, 20);
      const passed = teamRank <= 10;
      save.qualified.hakone = passed;
      teamResult = {
        teamRank,
        passed,
        summary: passed
          ? `チーム総合${teamRank}位で箱根駅伝 予選会突破！本戦出場決定！`
          : `チーム総合${teamRank}位で箱根予選会敗退（10位以内ならず）`
      };
    } else if (eventType === 'all_japan') {
      const teamRank = clamp(tBase.allJapan - teamContrib + Math.floor(Math.random() * 3) - 1, 1, 20);
      const seeded = teamRank <= 8;
      save.seeds.allJapan = seeded;
      teamResult = {
        teamRank,
        seeded,
        summary: seeded
          ? `チーム総合${teamRank}位！来年度の全日本シード権を獲得！`
          : `チーム総合${teamRank}位（シード権は8位以内）`
      };
    } else if (eventType === 'hakone') {
      const teamRank = clamp(tBase.hakone - teamContrib + Math.floor(Math.random() * 3) - 1, 1, 20);
      const seeded = teamRank <= 10;
      save.seeds.hakone = seeded;
      teamResult = {
        teamRank,
        seeded,
        summary: seeded
          ? `チーム総合${teamRank}位！${save.turn.year < 4 ? '来年度の箱根シード権を獲得！' : 'シード権を後輩へ繋いだ！'}`
          : `チーム総合${teamRank}位（シード権は10位以内）`
      };
    }

    // seasonRecords & 条件獲得型特殊能力判定
    const newSpecialAbilities = [];
    if (course.isEkiden && course.ekidenType) {
      const rec = save.seasonRecords[course.ekidenType];
      if (rec) {
        if (rank === 1) {
          rec.wonSectionPrize = true;
          rec.wonSectionNumber = course.sectionNumber;
        }
        if (isSectionRecord) rec.isSectionRecord = true;
      }

      // 箱根各区間の連続区間賞＆4年間箱根履歴の記録
      if (!save.hakoneSectionWinStreak) save.hakoneSectionWinStreak = {};
      if (!save.hakoneWonSections) save.hakoneWonSections = [];
      if (!save.hakoneCareerHistory) {
        save.hakoneCareerHistory = { appearances: [], sectionPrizeYears: [] };
      }
      let consecutiveSectionWins = 0;
      if (course.ekidenType === 'hakone') {
        const yr = save.turn.year;
        if (!save.hakoneCareerHistory.appearances.includes(yr)) {
          save.hakoneCareerHistory.appearances.push(yr);
        }
        const prevStreak = save.hakoneSectionWinStreak[course.id];
        if (rank === 1) {
          if (!save.hakoneCareerHistory.sectionPrizeYears.includes(yr)) {
            save.hakoneCareerHistory.sectionPrizeYears.push(yr);
          }
          if (!save.hakoneWonSections.includes(course.sectionNumber)) {
            save.hakoneWonSections.push(course.sectionNumber);
          }
          consecutiveSectionWins = (prevStreak && prevStreak.lastYear === yr - 1)
            ? prevStreak.count + 1
            : 1;
          save.hakoneSectionWinStreak[course.id] = {
            lastYear: yr,
            count: consecutiveSectionWins
          };
        } else {
          save.hakoneSectionWinStreak[course.id] = {
            lastYear: yr,
            count: 0
          };
        }
      }

      // 箱根区間特化の上位能力（全10区間コンプリート）
      if (course.specialAbilityId && !save.abilities.includes(course.specialAbilityId)) {
        const ab = window.HAKONE_DATA.ABILITY_MAP[course.specialAbilityId];
        const recordImproveSec = course.sectionRecordSec
          ? round1(course.sectionRecordSec - run.finalTimeSec)
          : 0;

        if (course.id === 'hakone_1') {
          // 1区（鶴見の風雲児）：2年連続区間賞 / 区間記録55秒以上更新 / 2位と75秒差以上の独走区間賞
          const condConsecutive = consecutiveSectionWins >= 2;
          const condRecord = recordImproveSec >= 55;
          const condSoloBreak = rank === 1 && marginOverSecondSec >= 75;
          if (condConsecutive || condRecord || condSoloBreak) {
            save.abilities.push(course.specialAbilityId);
            const reason = condRecord
              ? `1区区間記録を${recordImproveSec.toFixed(1)}秒更新する超高速スタート！`
              : condSoloBreak
                ? `2位に${F.formatDurationJp(marginOverSecondSec)}差をつける圧巻の独走区間賞！`
                : `${course.name}で圧巻の2年連続区間賞を達成！`;
            newSpecialAbilities.push({ ability: ab, reason });
          }
        } else if (course.id === 'hakone_3' || course.id === 'hakone_4' || course.id === 'hakone_6' || course.id === 'hakone_7') {
          // 3区・4区・6区・7区：区間ごとの引き上げ後しきい値
          const thresholds = {
            hakone_3: { recSec: 55, comebackSec: 165 },
            hakone_4: { recSec: 50, comebackSec: 150 },
            hakone_6: { recSec: 60, comebackSec: 180 },
            hakone_7: { recSec: 65, comebackSec: 180 }
          }[course.id];
          const condConsecutive = consecutiveSectionWins >= 2;
          const condRecord = recordImproveSec >= thresholds.recSec;
          const condComeback = handoffGapSec >= thresholds.comebackSec && overtookToFirst;

          if (condConsecutive || condRecord || condComeback) {
            save.abilities.push(course.specialAbilityId);
            const reason = condRecord
              ? `区間記録を${recordImproveSec.toFixed(1)}秒更新する異次元の快走！`
              : condComeback
                ? `${F.formatDurationJp(handoffGapSec)}差からの劇的な大逆転で先頭奪取！`
                : `${course.name}で圧巻の2年連続区間賞を達成！`;
            newSpecialAbilities.push({ ability: ab, reason });
          }
        } else if (course.id === 'hakone_8') {
          // 8区（遊行寺のいとし子）：トップ通過要件なし、2位と1分30秒差以上の区間賞 / 3分30秒以上差からの逆転
          const condMargin = rank === 1 && marginOverSecondSec >= 90;
          const condComeback = handoffGapSec >= 210 && overtookToFirst;
          if (condMargin || condComeback) {
            save.abilities.push(course.specialAbilityId);
            newSpecialAbilities.push({
              ability: ab,
              reason: condMargin
                ? `2位に${F.formatDurationJp(marginOverSecondSec)}の大差をつける圧巻の区間賞！`
                : `${F.formatDurationJp(handoffGapSec)}差からの歴史的大逆転で先頭奪取！`
            });
          }
        } else if (course.id === 'hakone_10') {
          // 10区（大手町の貴公子）：トップでゴールかつ2位と1分差以上の区間賞 / 3分15秒以上差からの逆転
          const condTopAndMargin = finishTeamPos === 1 && rank === 1 && marginOverSecondSec >= 60;
          const condComeback = handoffGapSec >= 195 && overtookToFirst;
          if (condTopAndMargin || condComeback) {
            save.abilities.push(course.specialAbilityId);
            newSpecialAbilities.push({
              ability: ab,
              reason: condTopAndMargin
                ? `トップでゴールしつつ2位に${F.formatDurationJp(marginOverSecondSec)}差をつける圧巻の区間賞！`
                : `${F.formatDurationJp(handoffGapSec)}差からの劇的大逆転でトップゴール！`
            });
          }
        } else if (course.id === 'hakone_9') {
          // 9区（復路の帝王）：2分差以上の区間賞 / 4分以上差からの逆転 / 区間記録50秒以上更新
          const condMargin = rank === 1 && marginOverSecondSec >= 120;
          const condComeback = handoffGapSec >= 240 && overtookToFirst;
          const condRecord = recordImproveSec >= 50;
          if (condMargin || condComeback || condRecord) {
            save.abilities.push(course.specialAbilityId);
            const reason = condRecord
              ? `復路最長区間の記録を${recordImproveSec.toFixed(1)}秒更新する圧巻の走り！`
              : condMargin
                ? `2位に${F.formatDurationJp(marginOverSecondSec)}の大差をつける圧巻の区間賞！`
                : `${F.formatDurationJp(handoffGapSec)}差からの歴史的大逆転で先頭奪取！`;
            newSpecialAbilities.push({ ability: ab, reason });
          }
        } else {
          // 2区（戸塚の鬼）・5区（山の神）：
          // 区間賞かつ2位と2分差以上 / 4分差以上からの逆転
          const condMargin = rank === 1 && marginOverSecondSec >= 120;
          const condComeback = handoffGapSec >= 240 && overtookToFirst;
          if (condMargin || condComeback) {
            save.abilities.push(course.specialAbilityId);
            newSpecialAbilities.push({
              ability: ab,
              reason: condMargin
                ? `2位に${F.formatDurationJp(marginOverSecondSec)}の大差をつける圧巻の区間賞！`
                : `${F.formatDurationJp(handoffGapSec)}差からの歴史的大逆転で先頭奪取！`
            });
          }
        }
      }

      // 箱根4年キャリア系の上位能力（箱根のスター・箱根に愛されし男）
      if (course.ekidenType === 'hakone') {
        const apps = save.hakoneCareerHistory.appearances;
        const wins = save.hakoneCareerHistory.sectionPrizeYears;
        const all4Apps = [1, 2, 3, 4].every((y) => apps.includes(y));
        const all4Wins = [1, 2, 3, 4].every((y) => wins.includes(y));
        const hasConsec2Wins = [1, 2, 3].some((y) => wins.includes(y) && wins.includes(y + 1));

        if (all4Apps && hasConsec2Wins && !save.abilities.includes('star_of_hakone')) {
          save.abilities.push('star_of_hakone');
          newSpecialAbilities.push({
            ability: window.HAKONE_DATA.ABILITY_MAP.star_of_hakone,
            reason: '箱根駅伝4年連続出走＆2年連続以上の区間賞の偉業を達成！'
          });
        }
        if (all4Wins && !save.abilities.includes('beloved_by_hakone')) {
          save.abilities.push('beloved_by_hakone');
          newSpecialAbilities.push({
            ability: window.HAKONE_DATA.ABILITY_MAP.beloved_by_hakone,
            reason: '大学4年間すべてで箱根駅伝区間賞！伝説の4年連続区間賞を達成！'
          });
        }

        // 箱根の山を制しもの（5区と6区の両方で区間賞）
        const won5And6 = save.hakoneWonSections.includes(5) && save.hakoneWonSections.includes(6);
        if (won5And6 && !save.abilities.includes('conqueror_of_hakone_mountain')) {
          save.abilities.push('conqueror_of_hakone_mountain');
          newSpecialAbilities.push({
            ability: window.HAKONE_DATA.ABILITY_MAP.conqueror_of_hakone_mountain,
            reason: '箱根5区（山上り）と6区（山下り）の両方で区間賞を獲得する偉業を達成！'
          });
        }
      }

      // 駅伝男（同一年度の出雲・全日本・箱根すべてで区間賞 かつ 1つ以上の区間新）
      const sr = save.seasonRecords;
      const allThreeWon = sr.izumo.wonSectionPrize && sr.allJapan.wonSectionPrize && sr.hakone.wonSectionPrize;
      const anyRecord = sr.izumo.isSectionRecord || sr.allJapan.isSectionRecord || sr.hakone.isSectionRecord;
      if (allThreeWon && anyRecord && !save.abilities.includes('ekiden_man')) {
        save.abilities.push('ekiden_man');
        newSpecialAbilities.push({
          ability: window.HAKONE_DATA.ABILITY_MAP.ekiden_man,
          reason: '同一年度の出雲・全日本・箱根すべてで区間賞＆区間新の偉業を達成！'
        });
      }

      // 〇区のスペシャリスト（同一年度の三大駅伝すべてで同じ区間1〜6区で区間賞）
      if (allThreeWon) {
        const izSec = sr.izumo.wonSectionNumber;
        const ajSec = sr.allJapan.wonSectionNumber;
        const hkSec = sr.hakone.wonSectionNumber;
        if (izSec && izSec === ajSec && ajSec === hkSec && izSec >= 1 && izSec <= 6) {
          const specId = `specialist_sec_${izSec}`;
          if (!save.abilities.includes(specId) && window.HAKONE_DATA.ABILITY_MAP[specId]) {
            save.abilities.push(specId);
            newSpecialAbilities.push({
              ability: window.HAKONE_DATA.ABILITY_MAP[specId],
              reason: `同一年度の出雲・全日本・箱根すべてで${izSec}区区間賞の完全制覇！`
            });
          }
        }
      }
    }

    // キャリアハイライト記録
    if (rank === 1 || eventType === 'hakone' || newSpecialAbilities.length > 0 || isSectionRecord) {
      const badges = [];
      if (rank === 1) badges.push(course.isEkiden ? '区間賞' : '優勝');
      else badges.push(`${rank}位`);
      if (isSectionRecord) badges.push('区間新');
      newSpecialAbilities.forEach((n) => badges.push(`【${n.ability.name}】獲得`));
      save.careerHighlights.push(
        `${save.turn.year}年 ${eventTitle} ${F.formatTime(run.finalTimeSec)}（${badges.join('・')}）`
      );
    }

    save.lastLog = `${eventTitle}：${F.formatTime(run.finalTimeSec)}（${course.isEkiden ? '区間' : ''}${rank}位${isSectionRecord ? '・区間新!' : ''} / EXP+${expGain}）`;

    return {
      eventTitle,
      playerName: save.name,
      selected: true,
      selection,
      course,
      run,
      rivals,
      rank,
      totalRunners: 20,
      marginOverSecondSec,
      isSectionRecord,
      handoffGapSec,
      handoffRank,
      finishTeamPos,
      overtookToFirst,
      pb,
      expGain,
      raceStatDeltas,
      fatigueDelta: fatigueCost,
      newSpecialAbilities,
      teamResult
    };
  }

  return {
    calcWeightedScore,
    evaluateAbilities,
    simulateRun,
    calcRecentMeetBonus,
    evaluateSelection,
    pickBestSection,
    runTrackMeet,
    runScheduledRace
  };
})();

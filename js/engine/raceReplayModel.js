// 箱根駅伝レースリプレイ・空間位置＆距離連動勾配シミュレーションモデル（描画・カメラ非依存）
// 全ライバルをプレイヤーとの相対距離(startRel -> endRel)の単調補間で管理するため、
// スタート(t=0)からゴール(t=end)の全フレームでタスキ受渡順位(handoffRank)〜通過順位(finishTeamPos)と
// 100%矛盾なく推移する。5区・6区は実コース準拠の距離別勾配（平均5.5%・最大13.4%、5km切替）を保持。
window.HAKONE_ENGINE = window.HAKONE_ENGINE || {};

window.HAKONE_ENGINE.RaceReplayModel = (() => {
  const RIVAL_PALETTES = [
    { jersey: '#1e3a8a', tasuki: '#ffffff', shorts: '#172554', bibStripe: '#dc2626' },
    { jersey: '#b91c1c', tasuki: '#fef08a', shorts: '#7f1d1d', bibStripe: '#1d4ed8' },
    { jersey: '#047857', tasuki: '#ffffff', shorts: '#064e3b', bibStripe: '#f59e0b' },
    { jersey: '#5b21b6', tasuki: '#fde68a', shorts: '#3b0764', bibStripe: '#ef4444' },
    { jersey: '#c2410c', tasuki: '#ffffff', shorts: '#7c2d12', bibStripe: '#2563eb' },
    { jersey: '#0369a1', tasuki: '#facc15', shorts: '#0c4a6e', bibStripe: '#dc2626' },
    { jersey: '#9f1239', tasuki: '#f1f5f9', shorts: '#4c0519', bibStripe: '#f59e0b' },
    { jersey: '#115e59', tasuki: '#fef3c7', shorts: '#134e4a', bibStripe: '#ef4444' },
    { jersey: '#3730a3', tasuki: '#f59e0b', shorts: '#1e1b4b', bibStripe: '#38bdf8' },
    { jersey: '#92400e', tasuki: '#ffffff', shorts: '#451a03', bibStripe: '#ef4444' }
  ];

  // 箱根5区（20.8km）実コース準拠の距離別勾配プロファイル（単位: %）
  // ・0.0〜15.8km：上り区間（平均傾斜 +5.50% / 最大傾斜 +13.4% @ 10.2km）
  // ・15.8km：国道1号最高地点（0.0% 頂上クレスト）
  // ・15.8〜20.8km（後半5km）：下り区間（最大 -6.2%）
  // 箱根6区（20.8km）はこの完全逆コース（0〜5.0km 上り → 5.0〜20.8km 平均 -5.50%・最大 -13.4% 下り）
  const SEC5_TOTAL_KM = 20.8;
  const SEC5_GRADE_KNOTS = [
    [0.0, 1.4],
    [2.5, 2.4],
    [4.2, 4.0],
    [6.0, 6.2],
    [8.2, 8.6],
    [9.4, 9.6],
    [10.2, 13.4],
    [11.2, 7.2],
    [13.0, 5.2],
    [14.8, 3.5],
    [15.8, 0.0],
    [16.8, -5.2],
    [18.0, -6.2],
    [19.5, -3.4],
    [20.8, -1.6]
  ];

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function sampleSec5Grade(distKm) {
    const d = clamp(distKm, 0, SEC5_TOTAL_KM);
    for (let i = 0; i < SEC5_GRADE_KNOTS.length - 1; i++) {
      const [x0, y0] = SEC5_GRADE_KNOTS[i];
      const [x1, y1] = SEC5_GRADE_KNOTS[i + 1];
      if (d <= x1 || i === SEC5_GRADE_KNOTS.length - 2) {
        const span = Math.max(0.0001, x1 - x0);
        const t = clamp((d - x0) / span, 0, 1);
        // コサイン補間：平均勾配の積分値を保ちつつ滑らかな起伏を生成
        const mu = (1 - Math.cos(t * Math.PI)) * 0.5;
        return y0 + (y1 - y0) * mu;
      }
    }
    return 0;
  }

  function getGradePercent(secNum, distKm) {
    if (secNum === 5) return sampleSec5Grade(distKm);
    if (secNum === 6) return -sampleSec5Grade(SEC5_TOTAL_KM - clamp(distKm, 0, SEC5_TOTAL_KM));
    return 0;
  }

  function getVisualScrollRateForGrade(gradePercent) {
    if (gradePercent >= 0) {
      // 上り：0%で18.0 m/s → +13.4%の激登で重厚な10.5 m/s
      return 18.0 - 7.5 * Math.pow(clamp(gradePercent / 13.4, 0, 1), 0.85);
    }
    // 下り：0%で18.0 m/s → -13.4%の激下りで猛烈な34.0 m/s
    return 18.0 + 16.0 * Math.pow(clamp(-gradePercent / 13.4, 0, 1), 0.82);
  }

  function getCadenceMultForGrade(gradePercent) {
    if (gradePercent >= 0) {
      // 上り：重厚で力強いピッチ（最大 0.74x）
      return 1.0 - 0.26 * Math.pow(clamp(gradePercent / 13.4, 0, 1), 0.85);
    }
    // 下り：回転数の上がる軽快ピッチ（最大 1.20x）
    return 1.0 + 0.20 * Math.pow(clamp(-gradePercent / 13.4, 0, 1), 0.85);
  }

  function progressCurve(s, kick) {
    if (s <= 0) return 0;
    if (s >= 1) return 1;
    return s + kick * s * (s - 1);
  }

  function speedFactorCurve(s, kick) {
    const c = clamp(s, 0, 1);
    return Math.max(0.75, 1 + kick * (2 * c - 1));
  }

  function pickBoostAbility(triggeredAbilities) {
    if (!Array.isArray(triggeredAbilities) || triggeredAbilities.length === 0) return null;
    return triggeredAbilities.find((a) => a.category === 'special')
      || triggeredAbilities.find((a) => a.category === 'talent')
      || triggeredAbilities.find((a) => a.id === 'spurt')
      || triggeredAbilities[0];
  }

  function create(raceResult) {
    const course = raceResult.course;
    const run = raceResult.run;
    const totalDistM = Math.round(course.distanceKm * 1000);
    const playerFinalTime = run.finalTimeSec;
    const avgSpeed = totalDistM / playerFinalTime;
    const secNum = course.sectionNumber || 1;
    const isMassStart = secNum === 1;
    const hasMountainProfile = secNum === 5 || secNum === 6;

    // 従来の2倍速を標準速度（1x）に設定：5区・6区(20.8km)＝約30秒
    const durationSec = Math.round(course.distanceKm * 1.442);

    const triggered = run.triggeredAbilities || [];
    const primaryAbility = pickBoostAbility(triggered);
    const secondaryAbility = triggered.find(
      (a) => a !== primaryAbility && (a.id === 'spurt' || a.category === 'special' || a.category === 'talent')
    ) || null;

    const playerKick = primaryAbility ? 0.11 : 0.06;

    const boostWindows = [];
    if (secondaryAbility) {
      boostWindows.push({ start: 0.38, end: 0.56, ability: secondaryAbility });
    }
    if (primaryAbility) {
      boostWindows.push({ start: 0.70, end: 0.96, ability: primaryAbility });
    } else if (raceResult.rank <= 5) {
      boostWindows.push({ start: 0.76, end: 0.96, ability: { name: 'ラストスパート', category: 'normal' } });
    }

    // 勾配に応じた連続スクロール＆連続ストライド位相の事前積分テーブル（300分割）
    // 勾配変化や能力発動の瞬間でもフレーム飛びが一切発生しない
    const LUT_STEPS = 300;
    const scrollLut = new Float64Array(LUT_STEPS + 1);
    const cadenceLut = new Float64Array(LUT_STEPS + 1);
    const dtLut = durationSec / LUT_STEPS;
    for (let i = 1; i <= LUT_STEPS; i++) {
      const midP = (i - 0.5) / LUT_STEPS;
      const distKm = (totalDistM * progressCurve(midP, playerKick)) / 1000;
      const grade = getGradePercent(secNum, distKm);
      const isBoostMid = boostWindows.some((w) => midP >= w.start && midP <= w.end);
      const baseRate = getVisualScrollRateForGrade(grade);
      const boostRate = isBoostMid ? (grade < -1 ? 9.0 : 6.5) : 0;
      scrollLut[i] = scrollLut[i - 1] + (baseRate + boostRate) * dtLut;

      const cMult = getCadenceMultForGrade(grade) * (isBoostMid ? 1.14 : 1.0);
      cadenceLut[i] = cadenceLut[i - 1] + cMult * dtLut;
    }

    function sampleLut(lut, progress) {
      const f = clamp(progress, 0, 1) * LUT_STEPS;
      const idx = Math.min(LUT_STEPS - 1, Math.floor(f));
      const frac = f - idx;
      return lut[idx] + (lut[idx + 1] - lut[idx]) * frac;
    }

    const totalRunners = 20;
    const startRank = isMassStart ? 1 : clamp(raceResult.handoffRank || 1, 1, totalRunners);
    const endRank = isMassStart
      ? clamp(raceResult.rank || 1, 1, totalRunners)
      : clamp(raceResult.finishTeamPos || raceResult.rank || 1, 1, totalRunners);
    const handoffGapSec = isMassStart ? 0 : Math.max(0, raceResult.handoffGapSec || 0);

    const aheadStartCount = startRank - 1;
    const aheadEndCount = endRank - 1;

    const stayAheadCount = Math.min(aheadStartCount, aheadEndCount);
    const overtakenCount = Math.max(0, aheadStartCount - aheadEndCount);
    const overtakesCount = Math.max(0, aheadEndCount - aheadStartCount);
    const stayBehindCount = (totalRunners - 1) - stayAheadCount - overtakenCount - overtakesCount;

    const laneSlots = [-0.28, 0.16, -0.18, 0.28, -0.34, 0.08];
    const runners = [];

    runners.push({
      id: 'player',
      name: raceResult.playerName || '選手',
      isPlayer: true,
      startRel: 0,
      endRel: 0,
      easePower: 1.0,
      baseLane: 0.04,
      passSide: 0,
      phaseOffset: 0,
      cadenceHz: 3.15,
      palette: { jersey: '#0ea5e9', tasuki: '#f59e0b', shorts: '#0f172a', bibStripe: '#ef4444' }
    });

    const maxAheadStartM = Math.max(
      aheadStartCount * 18,
      handoffGapSec > 0 ? handoffGapSec * avgSpeed : aheadStartCount * 22
    );

    let rivalIdx = 0;
    function pushRival(startRel, endRel, easePower = 1.0) {
      const palette = RIVAL_PALETTES[rivalIdx % RIVAL_PALETTES.length];
      const baseLane = laneSlots[rivalIdx % laneSlots.length];
      const passSide = baseLane < 0 ? -1 : 1;
      runners.push({
        id: `rival_${rivalIdx + 1}`,
        name: `ライバル${rivalIdx + 1}`,
        isPlayer: false,
        startRel,
        endRel,
        easePower,
        baseLane,
        passSide,
        phaseOffset: (rivalIdx * 1.17) % (Math.PI * 2),
        cadenceHz: 3.05 + (rivalIdx % 4) * 0.07,
        palette
      });
      rivalIdx++;
    }

    if (isMassStart) {
      for (let i = 0; i < aheadEndCount; i++) {
        pushRival(0, 14 + (aheadEndCount - i) * 20, 0.9 + (i % 3) * 0.12);
      }
      const behindEndCount = (totalRunners - 1) - aheadEndCount;
      for (let i = 0; i < behindEndCount; i++) {
        pushRival(0, -(14 + (i + 1) * 18), 0.95 + (i % 3) * 0.12);
      }
    } else {
      for (let i = 0; i < stayAheadCount; i++) {
        const frac = stayAheadCount === 1 ? 1.0 : (0.40 + 0.60 * ((i + 1) / stayAheadCount));
        const sRel = Math.max(20, maxAheadStartM * frac);
        const eRel = Math.max(16, sRel * (0.65 + (i % 3) * 0.12));
        pushRival(sRel, eRel, 1.0);
      }

      for (let i = 0; i < overtakenCount; i++) {
        const passAt = 0.14 + 0.78 * ((i + 0.5) / overtakenCount);
        const sRel = (stayAheadCount === 0 && i === overtakenCount - 1)
          ? Math.min(maxAheadStartM, 260)
          : Math.min(maxAheadStartM * 0.9, 24 + i * 32);
        const eRel = -Math.max(12, sRel * ((1 - passAt) / passAt));
        pushRival(sRel, eRel, 1.0);
      }

      for (let i = 0; i < overtakesCount; i++) {
        const passAt = 0.18 + 0.72 * ((i + 0.5) / overtakesCount);
        const sRel = -(22 + i * 28);
        const eRel = Math.max(12, Math.abs(sRel) * ((1 - passAt) / passAt));
        pushRival(sRel, eRel, 1.0);
      }

      for (let i = 0; i < stayBehindCount; i++) {
        const sRel = -(20 + (overtakesCount + i + 1) * 24);
        const eRel = -(22 + (overtakenCount + i + 1) * 24);
        pushRival(sRel, eRel, 1.0);
      }
    }

    let lastRank = startRank;
    let lastOvertakeNotice = null;
    let lastOvertakeSimTime = -10;

    function getFrameState(simTimeSec) {
      const clampedSim = clamp(simTimeSec, 0, durationSec);
      const progress = clampedSim / durationSec;

      const activeWindow = boostWindows.find((w) => progress >= w.start && progress <= w.end) || null;
      const isBoosting = Boolean(activeWindow);

      const playerDist = totalDistM * progressCurve(progress, playerKick);
      const playerDistKm = playerDist / 1000;
      const playerSpeedMps = Math.max(3.5, avgSpeed * speedFactorCurve(progress, playerKick));

      const gradePercent = getGradePercent(secNum, playerDistKm);
      const lookaheadGradePercent = getGradePercent(secNum, Math.min(course.distanceKm, playerDistKm + 0.35));
      const slopeType = gradePercent > 0.3 ? 'uphill' : gradePercent < -0.3 ? 'downhill' : 'flat';

      const integralCadenceSec = sampleLut(cadenceLut, progress);
      const visualScrollM = sampleLut(scrollLut, progress);

      const snapshots = runners.map((r) => {
        let distance;
        let speedMps;
        if (r.isPlayer) {
          distance = playerDist;
          speedMps = playerSpeedMps;
        } else {
          const tEase = r.easePower === 1.0 ? progress : Math.pow(progress, r.easePower);
          const relDist = r.startRel + (r.endRel - r.startRel) * tEase;
          distance = playerDist + relDist;
          speedMps = playerSpeedMps;
        }

        const stridePhase = (integralCadenceSec * r.cadenceHz * Math.PI) + r.phaseOffset;

        return {
          id: r.id,
          name: r.name,
          isPlayer: r.isPlayer,
          distance,
          lane: r.baseLane,
          baseLane: r.baseLane,
          passSide: r.passSide,
          speedMps,
          stridePhase,
          palette: r.palette
        };
      });

      const playerSnap = snapshots[0];

      snapshots.forEach((sn) => {
        if (sn.isPlayer) return;
        const relDist = sn.distance - playerSnap.distance;
        if (relDist > -10 && relDist < 36) {
          const proximity = 1 - Math.max(0, relDist + 10) / 46;
          const eased = proximity * proximity;
          sn.lane = sn.baseLane + sn.passSide * eased * 0.72;
        }
      });

      const ranked = [...snapshots].sort((a, b) => {
        if (Math.abs(b.distance - a.distance) > 0.0001) return b.distance - a.distance;
        return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
      });

      const playerIdx = ranked.findIndex((x) => x.isPlayer);
      const currentRank = progress <= 0.0001
        ? startRank
        : progress >= 0.9999
          ? endRank
          : (playerIdx + 1);

      const ahead = playerIdx > 0 ? ranked[playerIdx - 1] : null;
      const behind = playerIdx < ranked.length - 1 ? ranked[playerIdx + 1] : null;
      const aheadGapSec = ahead ? Math.max(0, (ahead.distance - playerSnap.distance) / playerSpeedMps) : null;
      const behindGapSec = behind ? Math.max(0, (playerSnap.distance - behind.distance) / playerSpeedMps) : null;

      if (progress > 0.01 && progress < 0.995 && currentRank < lastRank) {
        const gained = lastRank - currentRank;
        lastOvertakeNotice = gained > 1
          ? `🔥 ${gained}人抜き！現在 ${currentRank}位`
          : `🔥 追い抜き！現在 ${currentRank}位`;
        lastOvertakeSimTime = clampedSim;
      }
      lastRank = currentRank;

      const overtakeBanner = (clampedSim - lastOvertakeSimTime) <= 1.8 ? lastOvertakeNotice : null;

      const remainingM = Math.max(0, totalDistM - playerSnap.distance);
      const paceSecPerKm = 1000 / playerSpeedMps;

      return {
        simTimeSec: clampedSim,
        durationSec,
        progress,
        finished: clampedSim >= durationSec,
        course,
        hasMountainProfile,
        gradePercent,
        lookaheadGradePercent,
        slopeType,
        totalDistM,
        visualScrollM,
        startRank,
        endRank,
        player: {
          ...playerSnap,
          rank: currentRank,
          totalRunners,
          remainingM,
          paceSecPerKm,
          aheadGapSec,
          behindGapSec,
          isBoosting,
          activeAbility: activeWindow ? activeWindow.ability : null,
          overtakeBanner
        },
        runners: snapshots
      };
    }

    function resetTracker() {
      lastRank = startRank;
      lastOvertakeNotice = null;
      lastOvertakeSimTime = -10;
    }

    return {
      durationSec,
      totalDistM,
      startRank,
      endRank,
      getFrameState,
      resetTracker
    };
  }

  return { create, getGradePercent, getVisualScrollRateForGrade };
})();

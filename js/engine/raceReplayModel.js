// 箱根駅伝レースリプレイ・空間位置シミュレーションモデル（描画・カメラ非依存）
// 全ライバルをプレイヤーとの相対距離(startRel -> endRel)の単調補間で管理するため、
// スタート(t=0)からゴール(t=end)の全フレームでタスキ受渡順位(handoffRank)〜通過順位(finishTeamPos)と
// 100%矛盾なく推移する。5区(20.8km)＝1xで約30秒（従来の2倍速を標準化）。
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

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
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
    const slopeType = secNum === 5 ? 'uphill' : secNum === 6 ? 'downhill' : 'flat';
    const slopeCadenceMult = slopeType === 'uphill' ? 0.80 : slopeType === 'downhill' ? 1.12 : 1.0;

    // 従来の2倍速を標準速度（1x）に設定：5区(20.8km)＝約30秒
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

    const totalRunners = 20;
    const startRank = isMassStart ? 1 : clamp(raceResult.handoffRank || 1, 1, totalRunners);
    const endRank = isMassStart
      ? clamp(raceResult.rank || 1, 1, totalRunners)
      : clamp(raceResult.finishTeamPos || raceResult.rank || 1, 1, totalRunners);
    const handoffGapSec = isMassStart ? 0 : Math.max(0, raceResult.handoffGapSec || 0);

    const aheadStartCount = startRank - 1;
    const aheadEndCount = endRank - 1;

    const stayAheadCount = Math.min(aheadStartCount, aheadEndCount);
    const overtakenCount = Math.max(0, aheadStartCount - aheadEndCount); // レース中にプレイヤーが抜く人数
    const overtakesCount = Math.max(0, aheadEndCount - aheadStartCount); // プレイヤーを抜いていく人数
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
      // 1区：全20名が一斉スタート(startRel = 0)し、ゴール時に区間順位(endRank)へ滑らかに収束
      for (let i = 0; i < aheadEndCount; i++) {
        pushRival(0, 14 + (aheadEndCount - i) * 20, 0.9 + (i % 3) * 0.12);
      }
      const behindEndCount = (totalRunners - 1) - aheadEndCount;
      for (let i = 0; i < behindEndCount; i++) {
        pushRival(0, -(14 + (i + 1) * 18), 0.95 + (i % 3) * 0.12);
      }
    } else {
      // 2〜10区：全時刻で矛盾しない相対距離モデル
      // (A) 最後まで前方を走るライバル（常に relDist > 0）
      for (let i = 0; i < stayAheadCount; i++) {
        const frac = stayAheadCount === 1 ? 1.0 : (0.40 + 0.60 * ((i + 1) / stayAheadCount));
        const sRel = Math.max(20, maxAheadStartM * frac);
        const eRel = Math.max(16, sRel * (0.65 + (i % 3) * 0.12));
        pushRival(sRel, eRel, 1.0);
      }

      // (B) プレイヤーがレース中に順番に追い抜くライバル（startRel > 0 -> endRel < 0）
      // 1人ずつ均等なタイミング（序盤〜終盤スパート帯）で画面内に入って追い抜けるように設計
      for (let i = 0; i < overtakenCount; i++) {
        const passAt = 0.14 + 0.78 * ((i + 0.5) / overtakenCount); // 追い抜きタイミング 0.14..0.92
        const sRel = (stayAheadCount === 0 && i === overtakenCount - 1)
          ? Math.min(maxAheadStartM, 260)
          : Math.min(maxAheadStartM * 0.9, 24 + i * 32);
        // relDist(passAt) = 0 となるように endRel を算出 -> sRel + (eRel - sRel) * passAt = 0
        const eRel = -Math.max(12, sRel * ((1 - passAt) / passAt));
        pushRival(sRel, eRel, 1.0);
      }

      // (C) 後方からプレイヤーを追い抜いていくライバル（startRel < 0 -> endRel > 0）
      for (let i = 0; i < overtakesCount; i++) {
        const passAt = 0.18 + 0.72 * ((i + 0.5) / overtakesCount);
        const sRel = -(22 + i * 28);
        const eRel = Math.max(12, Math.abs(sRel) * ((1 - passAt) / passAt));
        pushRival(sRel, eRel, 1.0);
      }

      // (D) 最後まで後方を走るライバル（常に relDist < 0）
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

      // ブースト累積時間（連続積分により能力発動の瞬間もスクロールやピッチが飛ばない）
      let boostedSec = 0;
      for (let i = 0; i < boostWindows.length; i++) {
        const bw = boostWindows[i];
        const sT = bw.start * durationSec;
        const eT = bw.end * durationSec;
        if (clampedSim > sT) {
          boostedSec += Math.min(clampedSim, eT) - sT;
        }
      }

      const playerDist = totalDistM * progressCurve(progress, playerKick);
      const playerSpeedMps = Math.max(3.5, avgSpeed * speedFactorCurve(progress, playerKick));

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

        const effectiveHz = r.cadenceHz * slopeCadenceMult;
        const extraBoostCycles = r.isPlayer ? (boostedSec * effectiveHz * 0.14) : 0;
        const stridePhase = ((clampedSim * effectiveHz + extraBoostCycles) * Math.PI) + r.phaseOffset;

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

      // 追い抜き・抜かれ時の滑らかな横レーン移動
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
      const baseVisualRate = slopeType === 'uphill' ? 14.0 : slopeType === 'downhill' ? 26.6 : 18.0;
      const boostBonusRate = slopeType === 'downhill' ? 8.5 : 6.5;
      const visualScrollM = clampedSim * baseVisualRate + boostedSec * boostBonusRate;

      return {
        simTimeSec: clampedSim,
        durationSec,
        progress,
        finished: clampedSim >= durationSec,
        course,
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

  return { create };
})();

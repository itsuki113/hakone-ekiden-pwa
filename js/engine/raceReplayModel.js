// 箱根駅伝レースリプレイ・空間位置シミュレーションモデル（描画・カメラ非依存）
// タスキ受渡時順位(handoffRank)〜通過順位(finishTeamPos)をデータと100%完全一致させ、
// 5区(20.8km)＝1倍速で約30秒（従来の2倍速を標準速度化）で再生する。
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

  // s in [0, 1] -> 単調増加な進行率（f(0)=0, f(1)=1）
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
    const avgSpeed = totalDistM / playerFinalTime; // m/s
    const secNum = course.sectionNumber || 1;
    const isMassStart = secNum === 1;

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

    // データと100%一致させるスタート順位（タスキ受渡時）とゴール順位（通過時）
    const totalRunners = 20;
    const startRank = isMassStart ? 1 : clamp(raceResult.handoffRank || 1, 1, totalRunners);
    const endRank = isMassStart
      ? clamp(raceResult.rank || 1, 1, totalRunners)
      : clamp(raceResult.finishTeamPos || raceResult.rank || 1, 1, totalRunners);
    const handoffGapSec = isMassStart ? 0 : Math.max(0, raceResult.handoffGapSec || 0);

    const aheadStartCount = startRank - 1;
    const aheadEndCount = endRank - 1;

    // 19名のライバルを4グループに正確に振り分け、t=0とt=endの順位を数学的に厳密保証
    const stayAheadCount = Math.min(aheadStartCount, aheadEndCount);
    const overtakenCount = Math.max(0, aheadStartCount - aheadEndCount); // プレイヤーが追い抜く人数
    const overtakesCount = Math.max(0, aheadEndCount - aheadStartCount); // プレイヤーを抜いていく人数
    const stayBehindCount = (totalRunners - 1) - stayAheadCount - overtakenCount - overtakesCount;

    const laneSlots = [-0.28, 0.16, -0.18, 0.28, -0.34, 0.08];
    const runners = [];

    runners.push({
      id: 'player',
      name: raceResult.playerName || '選手',
      isPlayer: true,
      startDist: 0,
      endDist: totalDistM,
      kick: playerKick,
      baseLane: 0.04,
      passSide: 0,
      phaseOffset: 0,
      cadenceHz: 3.15,
      palette: { jersey: '#0ea5e9', tasuki: '#f59e0b', shorts: '#0f172a', bibStripe: '#ef4444' }
    });

    const maxAheadStartM = Math.max(
      aheadStartCount * 16,
      handoffGapSec > 0 ? handoffGapSec * avgSpeed : aheadStartCount * 22
    );

    let rivalIdx = 0;
    function pushRival(startDist, endDist, kick) {
      const palette = RIVAL_PALETTES[rivalIdx % RIVAL_PALETTES.length];
      const baseLane = laneSlots[rivalIdx % laneSlots.length];
      const passSide = baseLane < 0 ? -1 : 1;
      runners.push({
        id: `rival_${rivalIdx + 1}`,
        name: `ライバル${rivalIdx + 1}`,
        isPlayer: false,
        startDist,
        endDist,
        kick,
        baseLane,
        passSide,
        phaseOffset: (rivalIdx * 1.17) % (Math.PI * 2),
        cadenceHz: 3.05 + (rivalIdx % 4) * 0.07,
        palette
      });
      rivalIdx++;
    }

    if (isMassStart) {
      // 1区：全20名が一斉スタート(startDist = 0)し、ゴール時に区間順位(endRank)と一致
      for (let i = 0; i < aheadEndCount; i++) {
        const marginM = 12 + (aheadEndCount - i) * 18;
        pushRival(0, totalDistM + marginM, -0.02 + (i % 3) * 0.02);
      }
      const behindEndCount = (totalRunners - 1) - aheadEndCount;
      for (let i = 0; i < behindEndCount; i++) {
        const marginM = 10 + (i + 1) * 16;
        // 序盤は少し前を走ってからプレイヤーに抜かれる展開も含める
        pushRival(0, totalDistM - marginM, -0.06 - (i % 3) * 0.02);
      }
    } else {
      // 2〜10区：スタート時点で前方に厳密に aheadStartCount 名、後方に 19 - aheadStartCount 名
      // (A) 最後まで前を走るライバル（最先頭は handoffGapSec 相当の距離差）
      for (let i = 0; i < stayAheadCount; i++) {
        const frac = stayAheadCount === 1 ? 1.0 : (0.45 + 0.55 * ((i + 1) / stayAheadCount));
        const sDist = Math.max(18, maxAheadStartM * frac);
        const eDist = totalDistM + Math.max(15, sDist * (0.65 + (i % 3) * 0.12));
        pushRival(sDist, eDist, ((i % 3) - 1) * 0.02);
      }

      // (B) プレイヤーがレース中に次々追い抜くライバル（startDist > 0, endDist < totalDistM）
      for (let i = 0; i < overtakenCount; i++) {
        const frac = (i + 1) / (overtakenCount + 1);
        // 1位スタートから逆転するケースでは最先頭距離もカバー
        const upperM = (stayAheadCount === 0 && i === overtakenCount - 1)
          ? maxAheadStartM
          : Math.min(maxAheadStartM * 0.85, 18 + frac * Math.min(maxAheadStartM, 340));
        const sDist = Math.max(10 + i * 8, upperM);
        const eDist = totalDistM - (14 + (overtakenCount - i) * 22);
        pushRival(sDist, eDist, -0.04);
      }

      // (C) 後方からプレイヤーを追い抜いていくライバル（startDist < 0, endDist > totalDistM）
      for (let i = 0; i < overtakesCount; i++) {
        const sDist = -(14 + (i + 1) * 22);
        const eDist = totalDistM + (12 + (overtakesCount - i) * 18);
        pushRival(sDist, eDist, 0.08);
      }

      // (D) ずっと後方を走るライバル（startDist < 0, endDist < totalDistM）
      for (let i = 0; i < stayBehindCount; i++) {
        const sDist = -(16 + (overtakesCount + i + 1) * 24);
        const eDist = totalDistM - (18 + (overtakenCount + i + 1) * 22);
        pushRival(sDist, eDist, ((i % 3) - 1) * 0.02);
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

      const snapshots = runners.map((r) => {
        const frac = progressCurve(progress, r.kick);
        const distance = r.startDist + (r.endDist - r.startDist) * frac;
        const speedMps = avgSpeed * speedFactorCurve(progress, r.kick) * ((r.endDist - r.startDist) / totalDistM);

        const boostCadence = (r.isPlayer && isBoosting) ? 1.14 : 1.0;
        const stridePhase = (clampedSim * r.cadenceHz * boostCadence * Math.PI) + r.phaseOffset;

        return {
          id: r.id,
          name: r.name,
          isPlayer: r.isPlayer,
          distance,
          lane: r.baseLane,
          baseLane: r.baseLane,
          passSide: r.passSide,
          speedMps: Math.max(3.5, speedMps),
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

      // 現在距離でソート（t=0はstartRank、t=1はendRankと100%一致）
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
      const pSpeed = Math.max(3.5, playerSnap.speedMps);
      const aheadGapSec = ahead ? Math.max(0, (ahead.distance - playerSnap.distance) / pSpeed) : null;
      const behindGapSec = behind ? Math.max(0, (playerSnap.distance - behind.distance) / pSpeed) : null;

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
      const paceSecPerKm = 1000 / pSpeed;

      // 2倍速を標準速度化：軽快で心地よい路面スクロール速度
      const visualRate = isBoosting ? 24.0 : 18.0;
      const visualScrollM = clampedSim * visualRate;

      return {
        simTimeSec: clampedSim,
        durationSec,
        progress,
        finished: clampedSim >= durationSec,
        course,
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

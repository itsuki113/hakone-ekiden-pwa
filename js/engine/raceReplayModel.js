// 箱根駅伝レースリプレイ・空間位置シミュレーションモデル（描画・カメラ非依存）
// 5区(20.8km)＝1倍速で約60秒になる落ち着いたペース進行と、リアルな180spmピッチを提供。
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

  // s in [0, 1] -> 単調増加な進行率（f(0)=0, f(1)=1）
  function progressCurve(s, kick) {
    if (s <= 0) return 0;
    if (s >= 1) {
      const endSlope = 1 + kick;
      return 1 + (s - 1) * endSlope;
    }
    return s + kick * s * (s - 1);
  }

  function speedFactorCurve(s, kick) {
    const clamped = Math.max(0, Math.min(1, s));
    return Math.max(0.75, 1 + kick * (2 * clamped - 1));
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

    // 5区(20.8km)がちょうど60秒（1分）になる基準レート（2.885秒/km）
    const durationSec = Math.round(course.distanceKm * 2.885);

    const triggered = run.triggeredAbilities || [];
    const primaryAbility = pickBoostAbility(triggered);
    const secondaryAbility = triggered.find(
      (a) => a !== primaryAbility && (a.id === 'spurt' || a.category === 'special' || a.category === 'talent')
    ) || null;

    const hasKickAbility = Boolean(primaryAbility);
    const playerKick = hasKickAbility ? 0.13 : 0.07;

    const boostWindows = [];
    if (secondaryAbility) {
      boostWindows.push({ start: 0.40, end: 0.56, ability: secondaryAbility });
    }
    if (primaryAbility) {
      boostWindows.push({ start: 0.72, end: 0.96, ability: primaryAbility });
    } else if (raceResult.rank <= 5) {
      boostWindows.push({ start: 0.78, end: 0.96, ability: { name: 'ラストスパート', category: 'normal' } });
    }

    const rawRivals = Array.isArray(raceResult.rivals) ? raceResult.rivals : [];
    const runners = [];

    runners.push({
      id: 'player',
      name: raceResult.playerName || '選手',
      isPlayer: true,
      finalTimeSec: playerFinalTime,
      kick: playerKick,
      baseLane: 0.04,
      passSide: 0,
      phaseOffset: 0,
      cadenceHz: 3.05, // 約183歩/分（本物の長距離ランナーのリズム）
      palette: { jersey: '#0ea5e9', tasuki: '#f59e0b', shorts: '#0f172a', bibStripe: '#ef4444' }
    });

    rawRivals.forEach((rv, idx) => {
      const palette = RIVAL_PALETTES[idx % RIVAL_PALETTES.length];
      const isSlower = rv.timeSec > playerFinalTime;
      const diffSec = Math.abs(rv.timeSec - playerFinalTime);
      let kick;
      if (isSlower && diffSec < 110) {
        kick = -(0.05 + (idx % 4) * 0.025);
      } else {
        kick = ((idx % 5) - 2) * 0.025;
      }
      // 写真のように主に左車線〜中央・右車線へ自然な位置取り
      const laneSlots = [-0.28, 0.16, -0.18, 0.28, -0.34, 0.08];
      const baseLane = laneSlots[idx % laneSlots.length];
      const passSide = baseLane < 0 ? -1 : 1;

      runners.push({
        id: `rival_${idx + 1}`,
        name: `ライバル${idx + 1}`,
        isPlayer: false,
        finalTimeSec: rv.timeSec,
        kick,
        baseLane,
        passSide,
        phaseOffset: (idx * 1.17) % (Math.PI * 2),
        cadenceHz: 2.95 + (idx % 4) * 0.07,
        palette
      });
    });

    let lastRank = null;
    let lastOvertakeNotice = null;
    let lastOvertakeSimTime = -10;

    function getFrameState(simTimeSec) {
      const clampedSim = Math.max(0, Math.min(durationSec, simTimeSec));
      const progress = clampedSim / durationSec;
      const raceClockSec = progress * playerFinalTime;

      const activeWindow = boostWindows.find((w) => progress >= w.start && progress <= w.end) || null;
      const isBoosting = Boolean(activeWindow);

      const snapshots = runners.map((r) => {
        const s = raceClockSec / r.finalTimeSec;
        const frac = progressCurve(s, r.kick);
        const distance = frac * totalDistM;
        const avgSpeed = totalDistM / r.finalTimeSec;
        const speedMps = avgSpeed * speedFactorCurve(s, r.kick);

        // 本物のランニングピッチ（約3歩/秒、ブースト時はやや鋭く）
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
          speedMps,
          stridePhase,
          palette: r.palette,
          finalTimeSec: r.finalTimeSec
        };
      });

      const playerSnap = snapshots[0];

      // 追い抜き時の滑らかな横レーン移動（距離差が縮まるほど自然に左右へ流れる）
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
        if (Math.abs(b.distance - a.distance) > 0.001) return b.distance - a.distance;
        return a.finalTimeSec - b.finalTimeSec;
      });
      const playerIdx = ranked.findIndex((x) => x.isPlayer);
      const currentRank = progress >= 0.999 ? raceResult.rank : (playerIdx + 1);

      const ahead = playerIdx > 0 ? ranked[playerIdx - 1] : null;
      const behind = playerIdx < ranked.length - 1 ? ranked[playerIdx + 1] : null;
      const pSpeed = Math.max(3.5, playerSnap.speedMps);
      const aheadGapSec = ahead ? Math.max(0, (ahead.distance - playerSnap.distance) / pSpeed) : null;
      const behindGapSec = behind ? Math.max(0, (playerSnap.distance - behind.distance) / pSpeed) : null;

      if (lastRank !== null && currentRank < lastRank && progress > 0.02 && progress < 0.99) {
        const gained = lastRank - currentRank;
        lastOvertakeNotice = gained > 1
          ? `🔥 ${gained}人抜き！現在 ${currentRank}位`
          : `🔥 追い抜き！現在 ${currentRank}位`;
        lastOvertakeSimTime = clampedSim;
      }
      lastRank = currentRank;

      const overtakeBanner = (clampedSim - lastOvertakeSimTime) <= 2.2 ? lastOvertakeNotice : null;

      const remainingM = Math.max(0, totalDistM - playerSnap.distance);
      const paceSecPerKm = 1000 / pSpeed;

      // 視覚上の落ち着いた路面スクロール距離（約10〜13m/s相当のリアルな駅伝ペース感）
      const visualRate = isBoosting ? 14.5 : 10.5;
      const visualScrollM = clampedSim * visualRate;

      return {
        simTimeSec: clampedSim,
        durationSec,
        progress,
        finished: clampedSim >= durationSec,
        course,
        totalDistM,
        visualScrollM,
        player: {
          ...playerSnap,
          rank: currentRank,
          totalRunners: snapshots.length,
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
      lastRank = null;
      lastOvertakeNotice = null;
      lastOvertakeSimTime = -10;
    }

    return {
      durationSec,
      totalDistM,
      getFrameState,
      resetTracker
    };
  }

  return { create };
})();

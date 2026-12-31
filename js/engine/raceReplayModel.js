// 箱根駅伝レースリプレイ・空間位置シミュレーションモデル（描画・カメラ非依存）
// 各選手のコース上の位置 (distance, lane) とペース展開を管理し、
// first_person / third_person どのカメラレンダラーからも共通利用できる構造にする。
window.HAKONE_ENGINE = window.HAKONE_ENGINE || {};

window.HAKONE_ENGINE.RaceReplayModel = (() => {
  const RIVAL_PALETTES = [
    { jersey: '#2563eb', tasuki: '#f8fafc', shorts: '#1e3a8a' },
    { jersey: '#dc2626', tasuki: '#fef08a', shorts: '#7f1d1d' },
    { jersey: '#059669', tasuki: '#ffffff', shorts: '#064e3b' },
    { jersey: '#7c3aed', tasuki: '#fde68a', shorts: '#4c1d95' },
    { jersey: '#ea580c', tasuki: '#ffffff', shorts: '#7c2d12' },
    { jersey: '#0284c7', tasuki: '#facc15', shorts: '#0c4a6e' },
    { jersey: '#be123c', tasuki: '#f1f5f9', shorts: '#4c0519' },
    { jersey: '#0d9488', tasuki: '#fef3c7', shorts: '#134e4a' },
    { jersey: '#4f46e5', tasuki: '#f59e0b', shorts: '#312e81' },
    { jersey: '#b45309', tasuki: '#ffffff', shorts: '#451a03' }
  ];

  // s in [0, 1] -> 単調増加な進行率（f(0)=0, f(1)=1）
  // kick > 0 でネガティブスプリット（終盤追い上げ）、kick < 0 で序盤先行型
  function progressCurve(s, kick) {
    if (s <= 0) return 0;
    if (s >= 1) {
      // フィニッシュ後は終盤速度でそのまま直進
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
    // 神・鬼系や上位称号・才能・スパートを優先してカットイン表示
    const priority = triggeredAbilities.find((a) => a.category === 'special')
      || triggeredAbilities.find((a) => a.category === 'talent')
      || triggeredAbilities.find((a) => a.id === 'spurt')
      || triggeredAbilities[0];
    return priority;
  }

  function create(raceResult) {
    const course = raceResult.course;
    const run = raceResult.run;
    const totalDistM = Math.round(course.distanceKm * 1000);
    const playerFinalTime = run.finalTimeSec;
    const durationSec = 17.5; // 1倍速で17.5秒（15〜20秒の短時間視聴）

    const triggered = run.triggeredAbilities || [];
    const primaryAbility = pickBoostAbility(triggered);
    const secondaryAbility = triggered.find((a) => a !== primaryAbility && (a.id === 'spurt' || a.category === 'special' || a.category === 'talent')) || null;

    // プレイヤーに終盤スパート・追い上げ感を持たせる（能力発動時は特に伸びる）
    const hasKickAbility = Boolean(primaryAbility);
    const playerKick = hasKickAbility ? 0.14 : 0.08;

    // ブースト発動ウィンドウ（progressベース）
    const boostWindows = [];
    if (secondaryAbility) {
      boostWindows.push({ start: 0.36, end: 0.56, ability: secondaryAbility });
    }
    if (primaryAbility) {
      boostWindows.push({ start: 0.66, end: 0.96, ability: primaryAbility });
    } else if (raceResult.rank <= 5) {
      boostWindows.push({ start: 0.74, end: 0.95, ability: { name: 'ラストスパート', category: 'normal' } });
    }

    const rawRivals = Array.isArray(raceResult.rivals) ? raceResult.rivals : [];
    const runners = [];

    // プレイヤー定義
    runners.push({
      id: 'player',
      name: raceResult.playerName || '選手',
      isPlayer: true,
      finalTimeSec: playerFinalTime,
      kick: playerKick,
      baseLane: 0.0,
      passSide: 0,
      phaseOffset: 0,
      palette: { jersey: '#0ea5e9', tasuki: '#f59e0b', shorts: '#0f172a' }
    });

    // ライバル19名定義
    rawRivals.forEach((rv, idx) => {
      const palette = RIVAL_PALETTES[idx % RIVAL_PALETTES.length];
      // プレイヤーに抜かれるライバルは序盤やや先行型(kick < 0)にして追い抜きドラマを自然発生させる
      const isSlower = rv.timeSec > playerFinalTime;
      const diffSec = Math.abs(rv.timeSec - playerFinalTime);
      let kick;
      if (isSlower && diffSec < 95) {
        kick = -(0.06 + (idx % 4) * 0.025);
      } else {
        kick = ((idx % 5) - 2) * 0.03;
      }
      const side = idx % 2 === 0 ? -1 : 1;
      const baseLane = side * (0.14 + (idx % 3) * 0.16);

      runners.push({
        id: `rival_${idx + 1}`,
        name: `ライバル${idx + 1}`,
        isPlayer: false,
        finalTimeSec: rv.timeSec,
        kick,
        baseLane,
        passSide: side,
        phaseOffset: (idx * 1.13) % (Math.PI * 2),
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

      // まず全選手の距離と速度を計算
      const snapshots = runners.map((r) => {
        const s = raceClockSec / r.finalTimeSec;
        const frac = progressCurve(s, r.kick);
        const distance = frac * totalDistM;
        const avgSpeed = totalDistM / r.finalTimeSec;
        const speedMps = avgSpeed * speedFactorCurve(s, r.kick);
        // ピッチ（ストライド位相）：速度に連動した滑らかな動き
        const stridePhase = (distance * 0.88) + r.phaseOffset;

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

      // 追い抜き時の横レーン演出：プレイヤーとの距離差が狭いとき左右へ自然にオフセット
      snapshots.forEach((sn) => {
        if (sn.isPlayer) return;
        const relDist = sn.distance - playerSnap.distance;
        if (relDist > -12 && relDist < 42) {
          const proximity = 1 - Math.max(0, relDist + 12) / 54; // 0..1
          const eased = proximity * proximity;
          sn.lane = sn.baseLane + sn.passSide * eased * 0.85;
        }
      });

      // 距離降順で現在順位と前後選手との秒差を算出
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

      // 追い抜きポップ判定
      if (lastRank !== null && currentRank < lastRank && progress > 0.04 && progress < 0.99) {
        const gained = lastRank - currentRank;
        lastOvertakeNotice = gained > 1
          ? `🔥 ${gained}人抜き！現在 ${currentRank}位`
          : `🔥 追い抜き！現在 ${currentRank}位`;
        lastOvertakeSimTime = clampedSim;
      }
      lastRank = currentRank;

      const overtakeBanner = (clampedSim - lastOvertakeSimTime) <= 1.5 ? lastOvertakeNotice : null;

      // アクティブな特殊能力ブースト判定
      const activeWindow = boostWindows.find((w) => progress >= w.start && progress <= w.end) || null;
      const isBoosting = Boolean(activeWindow);

      const remainingM = Math.max(0, totalDistM - playerSnap.distance);
      const paceSecPerKm = 1000 / pSpeed;

      return {
        simTimeSec: clampedSim,
        durationSec,
        progress,
        finished: clampedSim >= durationSec,
        course,
        totalDistM,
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

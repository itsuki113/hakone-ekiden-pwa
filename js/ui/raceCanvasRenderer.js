// HTML5 2D Canvas レースレンダラー
// 一人称(first_person) / 三人称(third_person)の滑らかなリアルタイム視点切替、
// および 5区(上り) / 6区(下り) の視界・勾配・FOV・揺れ・風切り線・特殊能力発動演出に対応
window.HAKONE_UI = window.HAKONE_UI || {};

window.HAKONE_UI.RaceCanvasRenderer = (() => {
  // 全10区間で共通の背景・環境パレット（参考写真ベースの明るい冬晴れ）
  const SHARED_ENV = {
    skyTop: '#60a5fa',
    skyBottom: '#f0f9ff',
    mountainFar: '#94a3b8',
    sidewalk: '#cbd5e1',
    foliage: '#4d5d42',
    horizonRatio: 0.26
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(t) {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  function getEnvironmentPalette() {
    return SHARED_ENV;
  }

  // 区間特性（5区・上り / 6区・下り / その他・平坦）のカメラ・演出プロファイル
  function getSlopeProfile(course, slopeTypeOverride) {
    const secNum = course ? (course.sectionNumber || 1) : 1;
    const type = slopeTypeOverride || (secNum === 5 ? 'uphill' : secNum === 6 ? 'downhill' : 'flat');

    if (type === 'uphill') {
      // 5区（上り）：消失点を上寄りにして上り勾配の角度を出し、揺れを力強く・重厚に
      return {
        type: 'uphill',
        horizonDelta: -0.09,
        bobAmpMult: 1.38,
        fovMult: 0.96,
        roadSlopeCurve: 0.78,
        windIntensity: 0
      };
    }

    if (type === 'downhill') {
      // 6区（下り）：消失点を下寄りにして下り坂の見下ろし角度を出し、広角FOV＋風切り線
      return {
        type: 'downhill',
        horizonDelta: 0.10,
        bobAmpMult: 0.88,
        fovMult: 1.16,
        roadSlopeCurve: 0.95,
        windIntensity: 0.45
      };
    }

    return {
      type: 'flat',
      horizonDelta: 0,
      bobAmpMult: 1.0,
      fovMult: 1.0,
      roadSlopeCurve: 0.86,
      windIntensity: 0
    };
  }

  class Renderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cameraMode = options.cameraMode || 'first_person';
      // 0.0 = first_person, 1.0 = third_person（視点切替時に滑らか補間）
      this.cameraBlend = this.cameraMode === 'third_person' ? 1 : 0;
      // 0.0 = 通常, 1.0 = 特殊能力発動中（前傾・FOV・集中線の滑らか補間）
      this.boostBlend = 0;
      this.width = 390;
      this.height = 672;
      this.resize();
    }

    setCameraMode(mode) {
      this.cameraMode = mode === 'third_person' ? 'third_person' : 'first_person';
    }

    getCameraMode() {
      return this.cameraMode;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width || 390));
      const h = Math.max(360, Math.floor(rect.height || 672));
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // カメラ位置・高さ・揺れ・勾配・前傾を first_person / third_person 間で滑らかに補間
    computeCamera(frameState, env, slope, dt) {
      const p = frameState.player;
      const safeDt = clamp(dt || (1 / 60), 0.001, 0.08);

      const targetCam = this.cameraMode === 'third_person' ? 1 : 0;
      const camLerp = 1 - Math.exp(-safeDt * 8.5);
      this.cameraBlend += (targetCam - this.cameraBlend) * camLerp;
      if (Math.abs(targetCam - this.cameraBlend) < 0.002) this.cameraBlend = targetCam;

      const targetBoost = p.isBoosting ? 1 : 0;
      const boostLerp = 1 - Math.exp(-safeDt * 6.5);
      this.boostBlend += (targetBoost - this.boostBlend) * boostLerp;
      if (Math.abs(targetBoost - this.boostBlend) < 0.002) this.boostBlend = targetBoost;

      const b = smoothstep(this.cameraBlend);
      const boostB = smoothstep(this.boostBlend);

      // 一人称のヘッドボブ（5区上りは重く力強く、能力発動時はさらに躍動）
      const fpBoostAmp = 1 + boostB * 0.24;
      const fpBobX = Math.cos(p.stridePhase) * 5.2 * slope.bobAmpMult * fpBoostAmp;
      const uphillStomp = slope.type === 'uphill'
        ? Math.pow(Math.max(0, Math.sin(p.stridePhase * 2)), 2) * 2.6
        : 0;
      const fpBobY = Math.sin(p.stridePhase * 2) * 4.4 * slope.bobAmpMult * fpBoostAmp + uphillStomp;

      // 三人称の控えめな追従揺れ
      const tpBobX = Math.cos(p.stridePhase) * 1.1 * slope.bobAmpMult;
      const tpBobY = Math.sin(p.stridePhase * 2) * 1.5 * slope.bobAmpMult;

      const bobX = lerp(fpBobX, tpBobX, b);
      const bobY = lerp(fpBobY, tpBobY, b);

      // 地平線（消失点Y）：5区(上り)は高め・6区(下り)は低め、能力発動時はわずかに前傾
      const fpHorizonRatio = clamp(env.horizonRatio + slope.horizonDelta, 0.14, 0.42);
      const tpHorizonRatio = clamp(0.24 + slope.horizonDelta * 0.72, 0.15, 0.38);
      const baseHorizonRatio = lerp(fpHorizonRatio, tpHorizonRatio, b);
      const forwardLeanOffsetY = -this.height * 0.025 * boostB;
      const horizonY = this.height * baseHorizonRatio + bobY + forwardLeanOffsetY;

      // 視野角（FOV）：6区(下り)は広く、能力発動時はさらに加速感のある広角へ
      const fpFov = slope.fovMult + boostB * 0.075;
      const tpFov = slope.fovMult * 0.96 + boostB * 0.06;
      const fovScale = lerp(fpFov, tpFov, b);

      // カメラ位置：三人称時は自選手の斜め後ろ(-3.8m, 右+0.15)かつやや上空(height 1.58x)
      const camDistOffset = lerp(0, -3.8, b);
      const camLaneOffset = lerp(0, 0.15, b);
      const camHeightRatio = lerp(1.0, 1.58, b);
      const vanishX = this.width * 0.5 + bobX - this.width * 0.035 * b;

      return {
        mode: this.cameraMode,
        blend: b,
        boostBlend: boostB,
        distance: p.distance + camDistOffset,
        lane: p.lane + camLaneOffset,
        camHeightRatio,
        horizonY,
        vanishX,
        bobX,
        bobY,
        fovScale,
        roadSlopeCurve: slope.roadSlopeCurve,
        slope
      };
    }

    // コース上の相対距離(m)・相対レーン(-1..1)を画面座標へ透視投影
    project(relDist, relLane, camera) {
      const w = this.width;
      const h = this.height;
      const near = 4.6;
      const depth = relDist + near;
      if (depth <= 0.6) return null;

      const zScale = (near / depth) * camera.fovScale;
      const horizonY = camera.horizonY;
      const groundH = h - horizonY;

      const screenY = horizonY + groundH * Math.pow(zScale, camera.roadSlopeCurve);
      const roadHalfWidthAtZ = w * 0.78 * zScale;
      const screenX = camera.vanishX + relLane * roadHalfWidthAtZ;

      return { x: screenX, y: screenY, scale: zScale, roadHalfW: roadHalfWidthAtZ };
    }

    render(frameState, dt) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const env = getEnvironmentPalette(frameState.course);
      const slope = getSlopeProfile(frameState.course, frameState.slopeType);
      const camera = this.computeCamera(frameState, env, slope, dt);

      ctx.clearRect(0, 0, w, h);

      this.drawSkyAndRoadsideBg(ctx, w, h, camera, env);
      this.drawRoadSurfaceAndMarkings(ctx, w, h, camera, frameState);
      this.drawRoadsideCrowdAndCones(ctx, camera, frameState, env);
      this.drawFinishGateIfNear(ctx, camera, frameState);
      this.drawRunners(ctx, camera, frameState);

      // 一人称の腕振り（視点切替時は下へ滑らかにスライド＆フェードアウト）
      if (camera.blend < 0.98) {
        this.drawFirstPersonArms(ctx, w, h, frameState.player, camera);
      }

      // 6区（下り）常時の薄い風切り線 ＆ 特殊能力発動時の強化スピード線
      if (slope.windIntensity > 0 || camera.boostBlend > 0.02) {
        this.drawWindAndSpeedLines(ctx, w, h, frameState.simTimeSec, camera, frameState.player.activeAbility);
      }
    }

    drawSkyAndRoadsideBg(ctx, w, h, camera, env) {
      const hy = camera.horizonY;

      // 冬の明るい青空
      const skyGrad = ctx.createLinearGradient(0, 0, 0, hy);
      skyGrad.addColorStop(0, env.skyTop);
      skyGrad.addColorStop(1, env.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, hy + 2);

      // 遠景の山並みシルエット（5区上りはやや高く迫り、6区下りは低く開ける）
      const px = camera.bobX * 0.25;
      const peakScale = camera.slope.type === 'uphill' ? 1.25 : camera.slope.type === 'downhill' ? 0.72 : 1.0;
      ctx.fillStyle = env.mountainFar;
      ctx.beginPath();
      ctx.moveTo(-20, hy + 2);
      ctx.lineTo(w * 0.12 + px, hy - 22 * peakScale);
      ctx.lineTo(w * 0.28 + px, hy - 14 * peakScale);
      ctx.lineTo(w * 0.45 + px, hy - 8 * peakScale);
      ctx.lineTo(w * 0.56 + px, hy - 12 * peakScale);
      ctx.lineTo(w * 0.74 + px, hy - 26 * peakScale);
      ctx.lineTo(w * 0.92 + px, hy - 18 * peakScale);
      ctx.lineTo(w + 20, hy + 2);
      ctx.closePath();
      ctx.fill();

      // 歩道・沿道ベース
      const sideGrad = ctx.createLinearGradient(0, hy, 0, h);
      sideGrad.addColorStop(0, env.foliage);
      sideGrad.addColorStop(0.22, env.sidewalk);
      sideGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = sideGrad;
      ctx.fillRect(0, hy, w, h - hy);
    }

    drawRoadSurfaceAndMarkings(ctx, w, h, camera, frameState) {
      const hy = camera.horizonY;
      const vx = camera.vanishX;
      const bottomHalfW = w * 0.80 * camera.fovScale;
      const topHalfW = 10 * camera.fovScale;

      // アスファルト路面
      const roadGrad = ctx.createLinearGradient(0, hy, 0, h);
      roadGrad.addColorStop(0, '#64748b');
      roadGrad.addColorStop(0.35, '#475569');
      roadGrad.addColorStop(1, '#334155');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(vx - topHalfW, hy);
      ctx.lineTo(vx + topHalfW, hy);
      ctx.lineTo(vx + bottomHalfW, h + 10);
      ctx.lineTo(vx - bottomHalfW, h + 10);
      ctx.closePath();
      ctx.fill();

      // 左右の縁石＆路肩白実線
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(vx - topHalfW * 0.92, hy);
      ctx.lineTo(vx - bottomHalfW * 0.92, h + 10);
      ctx.moveTo(vx + topHalfW * 0.92, hy);
      ctx.lineTo(vx + bottomHalfW * 0.92, h + 10);
      ctx.stroke();

      // 車線白破線（6区下りは高速スクロール＋長めの流れ感でスピード演出）
      const scroll = frameState.visualScrollM;
      const dashSpacing = camera.slope.type === 'downhill' ? 13.5 : 14;
      const dashLen = camera.slope.type === 'downhill' ? 6.2 : 5.5;
      const offset = scroll % dashSpacing;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';

      [-0.36, 0.36].forEach((lanePos) => {
        for (let d = 135 - offset; d > -3; d -= dashSpacing) {
          const pFar = this.project(d + dashLen, lanePos, camera);
          const pNear = this.project(Math.max(0.15, d), lanePos, camera);
          if (!pFar || !pNear) continue;

          const wFar = Math.max(1, 5.2 * pFar.scale);
          const wNear = Math.max(1.8, 8.2 * pNear.scale);
          ctx.beginPath();
          ctx.moveTo(pFar.x - wFar * 0.5, pFar.y);
          ctx.lineTo(pFar.x + wFar * 0.5, pFar.y);
          ctx.lineTo(pNear.x + wNear * 0.5, pNear.y);
          ctx.lineTo(pNear.x - wNear * 0.5, pNear.y);
          ctx.closePath();
          ctx.fill();
        }
      });
    }

    drawRoadsideCrowdAndCones(ctx, camera, frameState) {
      const scroll = frameState.visualScrollM;

      // 沿道の規制テープ
      const pL0 = this.project(140, -1.03, camera);
      const pL1 = this.project(0.5, -1.03, camera);
      const pR0 = this.project(140, 1.03, camera);
      const pR1 = this.project(0.5, 1.03, camera);
      if (pL0 && pL1 && pR0 && pR1) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pL0.x, pL0.y - 4);
        ctx.lineTo(pL1.x, pL1.y - 36 / camera.camHeightRatio);
        ctx.moveTo(pR0.x, pR0.y - 4);
        ctx.lineTo(pR1.x, pR1.y - 36 / camera.camHeightRatio);
        ctx.stroke();
      }

      // 沿道の観客シルエット＆応援のぼり旗
      const crowdStep = 18;
      const crowdOff = scroll % crowdStep;
      const flagColors = ['#1d4ed8', '#dc2626', '#f59e0b', '#059669'];
      for (let d = 130 - crowdOff; d > 1.0; d -= crowdStep) {
        const idx = Math.floor((scroll + d) / crowdStep);
        [-1.12, 1.12].forEach((sideLane, sIdx) => {
          const pt = this.project(d, sideLane, camera);
          if (!pt || pt.scale < 0.05) return;
          const personH = Math.max(4, ((pt.y - camera.horizonY) * 0.92) / camera.camHeightRatio);

          ctx.fillStyle = sIdx === 0 ? 'rgba(30, 41, 59, 0.82)' : 'rgba(51, 65, 85, 0.82)';
          const pw = personH * 0.28;
          ctx.fillRect(pt.x - pw * 0.5, pt.y - personH * 0.76, pw, personH * 0.76);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y - personH * 0.86, pw * 0.42, 0, Math.PI * 2);
          ctx.fill();

          if ((idx + sIdx) % 2 === 0) {
            const flagX = pt.x + (sideLane < 0 ? -pw * 0.9 : pw * 0.9);
            const poleH = personH * 1.45;
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = Math.max(1, 2.5 * pt.scale);
            ctx.beginPath();
            ctx.moveTo(flagX, pt.y);
            ctx.lineTo(flagX, pt.y - poleH);
            ctx.stroke();

            ctx.fillStyle = flagColors[(Math.abs(idx) + sIdx) % flagColors.length];
            ctx.fillRect(flagX, pt.y - poleH, Math.max(3, 14 * pt.scale), poleH * 0.45);
          }
        });
      }

      // 対向車線規制の赤いカラーコーン列
      const coneStep = 16;
      const coneOff = scroll % coneStep;
      for (let d = 125 - coneOff; d > 1.2; d -= coneStep) {
        const pt = this.project(d, -0.08, camera);
        if (!pt || pt.scale < 0.045) return;
        const ch = Math.max(4, (34 * pt.scale) / Math.sqrt(camera.camHeightRatio));
        const cw = ch * 0.55;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.beginPath();
        ctx.ellipse(pt.x - cw * 0.5, pt.y + 1, cw * 0.7, cw * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - ch);
        ctx.lineTo(pt.x + cw * 0.5, pt.y);
        ctx.lineTo(pt.x - cw * 0.5, pt.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(pt.x - cw * 0.22, pt.y - ch * 0.55, cw * 0.44, ch * 0.16);
      }
    }

    drawFinishGateIfNear(ctx, camera, frameState) {
      const relDist = frameState.totalDistM - camera.distance;
      if (relDist <= 0.5 || relDist > 180) return;

      const left = this.project(relDist, -0.98, camera);
      const right = this.project(relDist, 0.98, camera);
      if (!left || !right) return;

      const gateH = Math.max(24, ((left.y - camera.horizonY) * 1.45) / camera.camHeightRatio);
      const pillarW = Math.max(3, 12 * left.scale);

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(left.x - pillarW * 0.5, left.y - gateH, pillarW, gateH);
      ctx.fillRect(right.x - pillarW * 0.5, right.y - gateH, pillarW, gateH);

      const bannerH = Math.max(10, gateH * 0.22);
      ctx.fillStyle = '#0f2342';
      ctx.fillRect(left.x, left.y - gateH, right.x - left.x, bannerH);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1, 2.5 * left.scale);
      ctx.strokeRect(left.x, left.y - gateH, right.x - left.x, bannerH);

      const tapeY = left.y - gateH * 0.42;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(2, 5 * left.scale);
      ctx.beginPath();
      ctx.moveTo(left.x, tapeY);
      ctx.lineTo(right.x, tapeY);
      ctx.stroke();
    }

    drawRunners(ctx, camera, frameState) {
      const visible = frameState.runners
        .filter((r) => {
          if (r.isPlayer) {
            // 三人称へ移行中・三人称時に自選手シルエットを滑らかに表示
            return camera.blend > 0.16;
          }
          const relDist = r.distance - camera.distance;
          return relDist > 0.8 && relDist < 165;
        })
        .sort((a, b) => b.distance - a.distance);

      visible.forEach((r) => {
        const relDist = r.distance - camera.distance;
        const relLane = r.lane - camera.lane;
        const pt = this.project(relDist, relLane, camera);
        if (!pt || pt.scale < 0.035) return;

        let alpha = 1.0;
        if (r.isPlayer) {
          alpha = smoothstep((camera.blend - 0.16) / 0.34);
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        this.drawRunnerPerspective(ctx, pt.x, pt.y, camera, r);
        ctx.restore();
      });
    }

    // アイレベル〜三人称見下ろし対応のランナー後ろ姿描画
    drawRunnerPerspective(ctx, x, footY, camera, runner) {
      const eyeToFoot = Math.max(6, footY - camera.horizonY);
      const h = (eyeToFoot * 1.12) / camera.camHeightRatio;
      const u = h / 100;

      const phase = runner.stridePhase;
      const swing = Math.sin(phase);
      const bounce = Math.abs(Math.cos(phase)) * 3.8 * u;
      const baseY = footY - bounce;

      // 冬の斜光による左向きロングシャドウ
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.ellipse(x - 28 * u, footY + 1 * u, 34 * u, 5.5 * u, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // 三人称時の自選手足元ハイライト（能力発動時はゴールドに発光）
      if (runner.isPlayer) {
        const isGold = camera.boostBlend > 0.2;
        ctx.strokeStyle = isGold
          ? `rgba(251, 191, 36, ${0.55 + camera.boostBlend * 0.35})`
          : 'rgba(56, 189, 248, 0.52)';
        ctx.lineWidth = Math.max(1.5, 3.0 * u);
        ctx.beginPath();
        ctx.ellipse(x, footY + 1 * u, 21 * u, 5.2 * u, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 能力発動時・上り時のわずかな前傾姿勢表現
      const leanScale = runner.isPlayer
        ? (camera.boostBlend * 4.5 + (camera.slope.type === 'uphill' ? 2.5 : 0)) * u
        : 0;

      // 脚（肌色＋レーシングシューズ＋ピッチ連動蹴り上げ）
      const hipY = baseY - 46 * u;
      const leftLift = Math.max(0, swing) * 16.5 * u;
      const rightLift = Math.max(0, -swing) * 16.5 * u;

      ctx.lineCap = 'round';
      ctx.strokeStyle = '#e5b899';
      ctx.lineWidth = Math.max(1.5, 7.2 * u);
      ctx.beginPath();
      ctx.moveTo(x - 6.5 * u, hipY);
      ctx.lineTo(x - 7.5 * u, baseY - 3 * u - leftLift);
      ctx.moveTo(x + 6.5 * u, hipY);
      ctx.lineTo(x + 7.5 * u, baseY - 3 * u - rightLift);
      ctx.stroke();

      // レーシングシューズ
      ctx.fillStyle = runner.isPlayer ? '#38bdf8' : '#f97316';
      ctx.beginPath();
      ctx.ellipse(x - 7.5 * u, baseY - 2 * u - leftLift, 4.8 * u, 3.0 * u, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 7.5 * u, baseY - 2 * u - rightLift, 4.8 * u, 3.0 * u, 0, 0, Math.PI * 2);
      ctx.fill();

      // ランニングパンツ
      ctx.fillStyle = runner.palette.shorts;
      ctx.beginPath();
      ctx.roundRect(x - 12.5 * u, hipY - 5 * u, 25 * u, 15 * u, Math.max(1, 4 * u));
      ctx.fill();

      // 上半身ランシャツ
      const shoulderY = baseY - 82 * u + leanScale;
      const torsoH = hipY - shoulderY;
      const torsoW = 27 * u;
      ctx.fillStyle = runner.palette.jersey;
      ctx.beginPath();
      ctx.roundRect(x - torsoW * 0.5, shoulderY, torsoW, torsoH, Math.max(2, 6 * u));
      ctx.fill();

      // 背中のゼッケン
      if (u > 0.35) {
        const bibW = 16 * u;
        const bibH = 12 * u;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x - bibW * 0.5, shoulderY + 13 * u, bibW, bibH);
        ctx.fillStyle = runner.palette.bibStripe;
        ctx.fillRect(x - bibW * 0.5, shoulderY + 13 * u, bibW, 3.5 * u);
      }

      // 斜め襷
      ctx.strokeStyle = runner.palette.tasuki;
      ctx.lineWidth = Math.max(1.2, 4.2 * u);
      ctx.beginPath();
      ctx.moveTo(x - torsoW * 0.42, shoulderY + 2 * u);
      ctx.lineTo(x + torsoW * 0.42, hipY - 3 * u);
      ctx.stroke();

      // 腕振り（黒アームウォーマー）
      const armAmp = runner.isPlayer ? (10.5 + camera.boostBlend * 4.0) * u : 9.0 * u;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1.4, 5.8 * u);
      ctx.beginPath();
      ctx.moveTo(x - torsoW * 0.54, shoulderY + 7 * u);
      ctx.lineTo(x - torsoW * 0.74, shoulderY + 23 * u - swing * armAmp);
      ctx.moveTo(x + torsoW * 0.54, shoulderY + 7 * u);
      ctx.lineTo(x + torsoW * 0.74, shoulderY + 23 * u + swing * armAmp);
      ctx.stroke();

      // 頭部（黒髪後ろ姿）
      const headR = 9.5 * u;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x, shoulderY - headR * 0.88, headR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 画面下部に映り込む一人称の両手（視点切替時に滑らかに画面下へ退避＆フェードアウト）
    drawFirstPersonArms(ctx, w, h, player, camera) {
      const fade = 1 - smoothstep(camera.blend / 0.48);
      if (fade <= 0.01) return;

      const phase = player.stridePhase;
      const swing = Math.sin(phase);
      const amp = camera.slope.type === 'uphill' ? 32 : 26;
      const liftL = Math.max(-0.8, swing) * amp;
      const liftR = Math.max(-0.8, -swing) * amp;
      const slideOutY = (1 - fade) * 110;

      ctx.save();
      ctx.globalAlpha = fade;

      // 左手（GPSランニングウォッチ付き）
      this.drawSinglePovHand(ctx, {
        baseX: w * 0.24 + swing * 8,
        baseY: h * 0.89 - liftL + slideOutY,
        angle: -0.42 + swing * 0.14,
        isLeft: true,
        scale: Math.min(1.15, w / 360)
      });

      // 右手
      this.drawSinglePovHand(ctx, {
        baseX: w * 0.76 + swing * 8,
        baseY: h * 0.89 - liftR + slideOutY,
        angle: 0.42 + swing * 0.14,
        isLeft: false,
        scale: Math.min(1.15, w / 360)
      });

      ctx.restore();
    }

    drawSinglePovHand(ctx, { baseX, baseY, angle, isLeft, scale }) {
      ctx.save();
      ctx.translate(baseX, baseY);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-22, 10, 44, 140, 14);
      ctx.fill();

      if (isLeft) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-25, 16, 50, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-13, 21, 26, 12);
      }

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-24, -42, 48, 58, 18);
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(-14, -34, 28, 36, 10);
      ctx.fill();

      const thumbX = isLeft ? 20 : -20;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(thumbX, -14, 10, 18, isLeft ? -0.35 : 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 6区（下り）常時の薄い風切り線 ＆ 特殊能力発動時の強化スピード集中線
    drawWindAndSpeedLines(ctx, w, h, simTimeSec, camera, activeAbility) {
      const cx = camera.vanishX;
      const cy = camera.horizonY + 12;
      const wind = camera.slope.windIntensity;
      const boostB = camera.boostBlend;

      // (1) 6区下りの常時・薄い風切り線（画面外周から放射状に流れる繊細な疾走感）
      if (wind > 0) {
        const windCount = 20;
        const windTick = Math.floor(simTimeSec * 18);
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${0.26 * wind / 0.45})`;
        for (let i = 0; i < windCount; i++) {
          const angle = (i / windCount) * Math.PI * 2 + ((windTick * 0.13 + i * 0.31) % 0.18);
          const downAvoid = Math.sin(angle) > 0.35 ? 1.55 : 1.0;
          const rInner = Math.min(w, h) * (0.48 + ((i * 5 + windTick) % 4) * 0.045) * downAvoid;
          const rOuter = Math.max(w, h) * 0.98;
          ctx.lineWidth = (i % 4 === 0) ? 1.5 : 0.9;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
          ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
          ctx.stroke();
        }
        ctx.restore();
      }

      // (2) 特殊能力発動時（「山の神」「下りの神」「スパート」等）の強化集中線＆オーラ
      if (boostB > 0.02) {
        const isGold = activeAbility && (activeAbility.category === 'special' || activeAbility.category === 'talent');
        ctx.save();
        ctx.globalAlpha = boostB;

        const rad = ctx.createRadialGradient(cx, cy, w * 0.34, cx, cy, h * 0.74);
        rad.addColorStop(0, 'rgba(255,255,255,0)');
        rad.addColorStop(1, isGold ? 'rgba(245, 158, 11, 0.30)' : 'rgba(56, 189, 248, 0.24)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, w, h);

        const lineCount = isGold ? 34 : 28;
        const pulse = Math.floor(simTimeSec * 18);
        ctx.strokeStyle = isGold ? 'rgba(254, 243, 199, 0.72)' : 'rgba(224, 242, 254, 0.62)';

        for (let i = 0; i < lineCount; i++) {
          const angle = (i / lineCount) * Math.PI * 2 + ((pulse * 0.17 + i * 0.29) % 0.16);
          const downAvoid = Math.sin(angle) > 0.35 ? 1.65 : 1.0;
          const rInner = Math.min(w, h) * (0.40 + ((i * 7 + pulse) % 5) * 0.036) * downAvoid;
          const rOuter = Math.max(w, h) * 0.98;
          ctx.lineWidth = (i % 3 === 0) ? 2.6 : 1.3;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
          ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  return { Renderer, getSlopeProfile };
})();

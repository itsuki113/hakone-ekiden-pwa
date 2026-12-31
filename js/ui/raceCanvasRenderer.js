// HTML5 2D Canvas レースレンダラー
// 一人称(first_person) / 三人称(third_person)の滑らかなリアルタイム視点切替、
// および 5区・6区の距離連動急傾斜（平均5.5%・最大13.4%、5km切替）を
// 32分割多段スライス＋縦勾配カーブ投影でダイナミックに表現するレンダラー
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

  // リアルタイム勾配（-13.4% 〜 +13.4%）からカメラ・視野・縦カーブ・揺れ・風切りパラメータを算出
  function computeSlopeProfileFromGrade(gradePercent) {
    const g = clamp(gradePercent || 0, -14, 14);
    const gNorm = clamp(g / 13.4, -1, 1);
    const mag = Math.pow(Math.abs(gNorm), 0.78); // 5.5%で既に約0.50、13.4%で1.00の強表現
    const type = g > 0.3 ? 'uphill' : g < -0.3 ? 'downhill' : 'flat';

    if (g >= 0) {
      // 上り坂（最大 +13.4%）：消失点を画面最上部近くへ大きくせり上げ、路面が壁のように立ち上がる
      return {
        type,
        gradePercent: g,
        gNorm,
        horizonDelta: -0.175 * mag,      // 0%->0, +5.5%->-0.088, +13.4%->-0.175 (horizon~8.5%!)
        curveStrength: 0.76 * mag,       // 路面を上に反り上げる強い縦勾配カーブ
        bobAmpMult: 1.0 + 0.65 * mag,    // 激登ほど力強く重厚なカメラ揺れ
        fovMult: 1.0 - 0.06 * mag,       // わずかな圧縮感で壁の迫力を強調
        windIntensity: 0
      };
    }

    // 下り坂（最大 -13.4%）：地平線を画面中央近くまで大きく下げ、足元から急落下する見下ろし角度＋広角FOV＋風切り線
    return {
      type,
      gradePercent: g,
      gNorm,
      horizonDelta: 0.215 * mag,         // 0%->0, -5.5%->+0.108, -13.4%->+0.215 (horizon~47.5%!)
      curveStrength: -0.78 * mag,        // 路面を足元から急角度で下へ落とし込むカーブ
      bobAmpMult: 1.0 - 0.12 * mag,      // 軽快な下りピッチ揺れ
      fovMult: 1.0 + 0.28 * mag,         // 広角FOV（最大 1.28x）で圧倒的な下りスピード感
      windIntensity: Math.max(0, (mag - 0.12) / 0.88) * 0.85
    };
  }

  // 互換ヘルパー（コース単体または明示的勾配でプロファイル取得）
  function getSlopeProfile(course, gradeOrType) {
    if (typeof gradeOrType === 'number') {
      return computeSlopeProfileFromGrade(gradeOrType);
    }
    const secNum = course ? (course.sectionNumber || 1) : 1;
    if (gradeOrType === 'uphill' || (!gradeOrType && secNum === 5)) {
      return computeSlopeProfileFromGrade(8.5);
    }
    if (gradeOrType === 'downhill' || (!gradeOrType && secNum === 6)) {
      return computeSlopeProfileFromGrade(-8.5);
    }
    return computeSlopeProfileFromGrade(0);
  }

  class Renderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cameraMode = options.cameraMode || 'first_person';
      this.cameraBlend = this.cameraMode === 'third_person' ? 1 : 0;
      this.boostBlend = 0;
      this.visualGrade = null;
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

    // カメラ位置・高さ・揺れ・勾配・前傾を滑らかに補間
    computeCamera(frameState, env, dt) {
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

      const targetGrade = typeof frameState.gradePercent === 'number'
        ? frameState.gradePercent
        : (frameState.slopeType === 'uphill' ? 8.5 : frameState.slopeType === 'downhill' ? -8.5 : 0);
      if (this.visualGrade === null) {
        this.visualGrade = targetGrade;
      } else {
        const gradeLerp = 1 - Math.exp(-safeDt * 5.0);
        this.visualGrade += (targetGrade - this.visualGrade) * gradeLerp;
      }

      const slope = computeSlopeProfileFromGrade(this.visualGrade);
      const b = smoothstep(this.cameraBlend);
      const boostB = smoothstep(this.boostBlend);

      // 一人称のヘッドボブ（急登ほど重く力強く、能力発動時はさらに躍動）
      const fpBoostAmp = 1 + boostB * 0.24;
      const fpBobX = Math.cos(p.stridePhase) * 5.2 * slope.bobAmpMult * fpBoostAmp;
      const uphillIntensity = Math.max(0, slope.gNorm);
      const uphillStomp = uphillIntensity > 0.05
        ? Math.pow(Math.max(0, Math.sin(p.stridePhase * 2)), 2) * (4.2 * uphillIntensity)
        : 0;
      const fpBobY = Math.sin(p.stridePhase * 2) * 4.4 * slope.bobAmpMult * fpBoostAmp + uphillStomp;

      // 三人称の控えめな追従揺れ
      const tpBobX = Math.cos(p.stridePhase) * 1.1 * slope.bobAmpMult;
      const tpBobY = Math.sin(p.stridePhase * 2) * 1.6 * slope.bobAmpMult;

      const bobX = lerp(fpBobX, tpBobX, b);
      const bobY = lerp(fpBobY, tpBobY, b);

      // 地平線（消失点Y）：+13.4%で画面最上部~8.5%、-13.4%で画面中央~47.5%へ大きくシフト
      const fpHorizonRatio = clamp(env.horizonRatio + slope.horizonDelta, 0.075, 0.50);
      const tpHorizonRatio = clamp(0.24 + slope.horizonDelta * 0.78, 0.095, 0.44);
      const baseHorizonRatio = lerp(fpHorizonRatio, tpHorizonRatio, b);
      const forwardLeanOffsetY = -this.height * 0.024 * boostB;
      const horizonY = this.height * baseHorizonRatio + bobY + forwardLeanOffsetY;

      // 視野角（FOV）：急下りで最大 1.28x へ拡大、能力発動でさらに広角化
      const fpFov = slope.fovMult + boostB * 0.075;
      const tpFov = slope.fovMult * 0.96 + boostB * 0.06;
      const fovScale = lerp(fpFov, tpFov, b);

      // 三人称では縦カーブ強度をわずかに抑えて自選手が画面内に綺麗に収まるよう調整
      const slopeCurveStrength = slope.curveStrength * lerp(1.0, 0.72, b);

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
        slopeCurveStrength,
        slope
      };
    }

    // 縦勾配カーブ付き透視投影（上りは上へ反り上がり、下りは足元から急角度に落ち込む）
    project(relDist, relLane, camera) {
      const w = this.width;
      const h = this.height;
      const near = 4.6;
      const depth = relDist + near;
      if (depth <= 0.6) return null;

      const zScale = (near / depth) * camera.fovScale;
      const horizonY = camera.horizonY;
      const groundH = Math.max(40, h - horizonY);

      const t = Math.pow(clamp(zScale, 0.001, 2.5), 0.86);
      const tClamped = clamp(t, 0, 1);
      // 厳密単調な縦勾配アーチ（K in [-0.78, +0.76] で折り返しゼロ・急勾配カーブを明瞭に表現）
      const curveArch = tClamped * (1 - tClamped);
      const curvedT = t - camera.slopeCurveStrength * curveArch;

      const screenY = horizonY + groundH * curvedT;
      const roadHalfWidthAtZ = w * 0.78 * zScale;
      const screenX = camera.vanishX + relLane * roadHalfWidthAtZ;

      return { x: screenX, y: screenY, scale: zScale, roadHalfW: roadHalfWidthAtZ };
    }

    render(frameState, dt) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const env = getEnvironmentPalette(frameState.course);
      const camera = this.computeCamera(frameState, env, dt);

      ctx.clearRect(0, 0, w, h);

      this.drawSkyAndRoadsideBg(ctx, w, h, camera, env);
      this.drawCurvedRoadAndMarkings(ctx, w, h, camera, frameState);
      this.drawRoadsideCrowdAndCones(ctx, camera, frameState);
      this.drawFinishGateIfNear(ctx, camera, frameState);
      this.drawRunners(ctx, camera, frameState);

      if (camera.blend < 0.98) {
        this.drawFirstPersonArms(ctx, w, h, frameState.player, camera);
      }

      if (camera.slope.windIntensity > 0.02 || camera.boostBlend > 0.02) {
        this.drawWindAndSpeedLines(ctx, w, h, frameState.simTimeSec, camera, frameState.player.activeAbility);
      }
    }

    drawSkyAndRoadsideBg(ctx, w, h, camera, env) {
      const hy = camera.horizonY;
      const gNorm = camera.slope.gNorm;

      // 冬の明るい青空
      const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(10, hy));
      skyGrad.addColorStop(0, env.skyTop);
      skyGrad.addColorStop(1, env.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, Math.max(0, hy + 2));

      // 遠景の山並みシルエット（急登では見上げる迫力、急下りでは遠く見下ろす開放感）
      const px = camera.bobX * 0.25;
      const peakScale = clamp(1.0 + gNorm * 0.45, 0.55, 1.5);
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
      sideGrad.addColorStop(0.24, env.sidewalk);
      sideGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = sideGrad;
      ctx.fillRect(0, hy, w, Math.max(0, h - hy));
    }

    // 32分割 多段スライス縦勾配カーブ路面＋舗装リズムストライプ＋白破線＋山岳ガードレール支柱
    drawCurvedRoadAndMarkings(ctx, w, h, camera, frameState) {
      const scroll = frameState.visualScrollM;
      const sliceStep = 4.2; // 4.2m刻みで約34スライス（0m〜140m）
      const stripeOffset = scroll % (sliceStep * 2);
      const maxD = 142;

      const leftEdgePts = [];
      const rightEdgePts = [];
      const slopeIntensity = Math.abs(camera.slope.gNorm);

      // 奥から手前へスライス描画（路面が縦にカーブして急勾配がひと目で分かる）
      for (let dFar = maxD; dFar > -3.0; dFar -= sliceStep) {
        const dNear = Math.max(-3.2, dFar - sliceStep);
        const pFarL = this.project(dFar, -1.0, camera);
        const pFarR = this.project(dFar, 1.0, camera);
        const pNearL = this.project(dNear, -1.0, camera);
        const pNearR = this.project(dNear, 1.0, camera);
        if (!pFarL || !pFarR || !pNearL || !pNearR) continue;

        const bandIdx = Math.floor((dFar + stripeOffset) / sliceStep);
        const isDarkBand = (bandIdx & 1) === 0;
        const depthFade = clamp(dFar / maxD, 0, 1);

        // 勾配が強いほど舗装の明暗リズムをややハッキリさせ、坂の傾斜と速度感を脳に伝える
        const contrastBoost = Math.round(slopeIntensity * 8);
        const baseL = Math.round(lerp(56, 98, depthFade));
        const delta = isDarkBand ? -contrastBoost - 4 : contrastBoost + 4;
        const rC = clamp(baseL + delta, 36, 122);
        const gC = clamp(baseL + 11 + delta, 46, 134);
        const bC = clamp(baseL + 26 + delta, 60, 152);

        ctx.fillStyle = `rgb(${rC}, ${gC}, ${bC})`;
        ctx.beginPath();
        ctx.moveTo(pFarL.x, pFarL.y);
        ctx.lineTo(pFarR.x, pFarR.y);
        ctx.lineTo(pNearR.x, pNearR.y + 0.8);
        ctx.lineTo(pNearL.x, pNearL.y + 0.8);
        ctx.closePath();
        ctx.fill();

        const eNearL = this.project(dNear, -0.92, camera);
        const eNearR = this.project(dNear, 0.92, camera);
        if (eNearL && eNearR) {
          leftEdgePts.push(eNearL);
          rightEdgePts.push(eNearR);
        }
      }

      // 左右の路肩白実線（縦勾配カーブに沿って連続描画）
      if (leftEdgePts.length > 1) {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(leftEdgePts[0].x, leftEdgePts[0].y);
        for (let i = 1; i < leftEdgePts.length; i++) ctx.lineTo(leftEdgePts[i].x, leftEdgePts[i].y);
        ctx.moveTo(rightEdgePts[0].x, rightEdgePts[0].y);
        for (let i = 1; i < rightEdgePts.length; i++) ctx.lineTo(rightEdgePts[i].x, rightEdgePts[i].y);
        ctx.stroke();
      }

      // 山岳急勾配ゾーン（|傾斜| >= 3.0%）の路肩ガードレール（傾斜角度を強烈に伝える視覚アンカー）
      if (Math.abs(camera.slope.gradePercent) >= 3.0) {
        this.drawMountainGuardrail(ctx, camera, scroll);
      }

      // 車線白破線（縦勾配カーブ対応：下りは長く速く、上りは詰まって重厚に）
      const isDownhill = camera.slope.gradePercent < -1.0;
      const isUphill = camera.slope.gradePercent > 2.0;
      const dashSpacing = isDownhill ? 13.0 : isUphill ? 12.0 : 14.0;
      const dashLen = isDownhill ? 6.6 : isUphill ? 4.6 : 5.5;
      const offset = scroll % dashSpacing;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.90)';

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

    drawMountainGuardrail(ctx, camera, scroll) {
      const postStep = 10;
      const postOff = scroll % postStep;
      const hRef = this.height * 0.74;

      [-1.02, 1.02].forEach((sideLane) => {
        const railTopPts = [];
        for (let d = 128 - postOff; d > 0.6; d -= postStep) {
          const pt = this.project(d, sideLane, camera);
          if (!pt || pt.scale < 0.04) continue;
          const postH = Math.max(4, (hRef * Math.pow(pt.scale, 0.86) * 0.44) / camera.camHeightRatio);

          // ガードレール支柱
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.82)';
          ctx.lineWidth = Math.max(1.2, 3.2 * pt.scale);
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x, pt.y - postH);
          ctx.stroke();

          railTopPts.push({ x: pt.x, y: pt.y - postH * 0.78, scale: pt.scale });
        }

        // 勾配に沿ってうねる白いガードレール横ビーム
        if (railTopPts.length > 1) {
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(railTopPts[0].x, railTopPts[0].y);
          for (let i = 1; i < railTopPts.length; i++) {
            ctx.lineTo(railTopPts[i].x, railTopPts[i].y);
          }
          ctx.stroke();
        }
      });
    }

    drawRoadsideCrowdAndCones(ctx, camera, frameState) {
      const scroll = frameState.visualScrollM;
      const hRef = this.height * 0.74;

      // 沿道の規制テープ（勾配カーブに沿って多段折れ線で描画）
      [-1.06, 1.06].forEach((sideLane) => {
        const tapePts = [];
        for (let d = 132; d >= 0.8; d -= 14) {
          const pt = this.project(d, sideLane, camera);
          if (!pt) continue;
          const lift = (hRef * Math.pow(pt.scale, 0.86) * 0.36) / camera.camHeightRatio;
          tapePts.push({ x: pt.x, y: pt.y - lift });
        }
        if (tapePts.length > 1) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(tapePts[0].x, tapePts[0].y);
          for (let i = 1; i < tapePts.length; i++) ctx.lineTo(tapePts[i].x, tapePts[i].y);
          ctx.stroke();
        }
      });

      // 沿道の観客シルエット＆応援のぼり旗
      const crowdStep = 18;
      const crowdOff = scroll % crowdStep;
      const flagColors = ['#1d4ed8', '#dc2626', '#f59e0b', '#059669'];
      for (let d = 130 - crowdOff; d > 1.0; d -= crowdStep) {
        const idx = Math.floor((scroll + d) / crowdStep);
        [-1.15, 1.15].forEach((sideLane, sIdx) => {
          const pt = this.project(d, sideLane, camera);
          if (!pt || pt.scale < 0.05) return;
          const personH = Math.max(4, (hRef * Math.pow(pt.scale, 0.86) * 0.90) / camera.camHeightRatio);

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

      const hRef = this.height * 0.74;
      const gateH = Math.max(24, (hRef * Math.pow(left.scale, 0.86) * 1.45) / camera.camHeightRatio);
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
        this.drawRunnerPerspective(ctx, pt.x, pt.y, pt.scale, camera, r);
        ctx.restore();
      });
    }

    // 距離基準の自然な物理スケールを保ちつつ、急坂カーブ上に立つランナー後ろ姿を描画
    drawRunnerPerspective(ctx, x, footY, zScale, camera, runner) {
      const eyeToFoot = Math.max(6, (this.height * 0.74) * Math.pow(clamp(zScale, 0.001, 2.2), 0.86));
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

      // 三人称時の自選手足元ハイライト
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

      // 急登・能力発動時の前傾姿勢表現
      const uphillLean = Math.max(0, camera.slope.gNorm) * 5.0;
      const leanScale = (runner.isPlayer ? (camera.boostBlend * 4.5 + uphillLean) : uphillLean * 0.7) * u;

      // 脚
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

      // 腕振り
      const armAmp = runner.isPlayer ? (10.5 + camera.boostBlend * 4.0 + Math.max(0, camera.slope.gNorm) * 3.5) * u : 9.0 * u;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1.4, 5.8 * u);
      ctx.beginPath();
      ctx.moveTo(x - torsoW * 0.54, shoulderY + 7 * u);
      ctx.lineTo(x - torsoW * 0.74, shoulderY + 23 * u - swing * armAmp);
      ctx.moveTo(x + torsoW * 0.54, shoulderY + 7 * u);
      ctx.lineTo(x + torsoW * 0.74, shoulderY + 23 * u + swing * armAmp);
      ctx.stroke();

      // 頭部
      const headR = 9.5 * u;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x, shoulderY - headR * 0.88, headR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 一人称の両手（急登時は大きく力強い腕振り）
    drawFirstPersonArms(ctx, w, h, player, camera) {
      const fade = 1 - smoothstep(camera.blend / 0.48);
      if (fade <= 0.01) return;

      const phase = player.stridePhase;
      const swing = Math.sin(phase);
      const amp = 26 + Math.max(0, camera.slope.gNorm) * 10;
      const liftL = Math.max(-0.8, swing) * amp;
      const liftR = Math.max(-0.8, -swing) * amp;
      const slideOutY = (1 - fade) * 110;

      ctx.save();
      ctx.globalAlpha = fade;

      this.drawSinglePovHand(ctx, {
        baseX: w * 0.24 + swing * 8,
        baseY: h * 0.89 - liftL + slideOutY,
        angle: -0.42 + swing * 0.14,
        isLeft: true,
        scale: Math.min(1.15, w / 360)
      });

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

    // 下り勾配に比例する外周風切り線 ＆ 特殊能力発動時の強化スピード集中線
    drawWindAndSpeedLines(ctx, w, h, simTimeSec, camera, activeAbility) {
      const cx = camera.vanishX;
      const cy = camera.horizonY + 12;
      const wind = camera.slope.windIntensity;
      const boostB = camera.boostBlend;

      if (wind > 0.02) {
        const windCount = Math.round(16 + wind * 14);
        const windTick = Math.floor(simTimeSec * (16 + wind * 10));
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${(0.18 + wind * 0.28).toFixed(3)})`;
        for (let i = 0; i < windCount; i++) {
          const angle = (i / windCount) * Math.PI * 2 + ((windTick * 0.13 + i * 0.31) % 0.18);
          const downAvoid = Math.sin(angle) > 0.35 ? 1.55 : 1.0;
          const rInner = Math.min(w, h) * (0.48 + ((i * 5 + windTick) % 4) * 0.045) * downAvoid;
          const rOuter = Math.max(w, h) * 0.98;
          ctx.lineWidth = (i % 4 === 0) ? (1.3 + wind * 0.9) : 0.9;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
          ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
          ctx.stroke();
        }
        ctx.restore();
      }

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

  return { Renderer, getSlopeProfile, computeSlopeProfileFromGrade };
})();

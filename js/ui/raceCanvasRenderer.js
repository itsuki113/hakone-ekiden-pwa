// HTML5 2D Canvas レースレンダラー（写真準拠の選手目線POV画角 / 将来 third_person 拡張対応）
window.HAKONE_UI = window.HAKONE_UI || {};

window.HAKONE_UI.RaceCanvasRenderer = (() => {
  function getEnvironmentPalette(course) {
    const sec = course?.sectionNumber || 1;
    if (sec === 6) {
      return {
        skyTop: '#60a5fa',
        skyBottom: '#e0f2fe',
        mountainFar: '#64748b',
        sidewalk: '#cbd5e1',
        foliage: '#3f6212',
        horizonRatio: 0.27
      };
    }
    if (sec === 5) {
      // 5区山上り：やや高めの地平線で登坂感＋冬晴れの空
      return {
        skyTop: '#38bdf8',
        skyBottom: '#e0f2fe',
        mountainFar: '#365314',
        sidewalk: '#94a3b8',
        foliage: '#166534',
        horizonRatio: 0.25
      };
    }
    // 冬の澄んだ晴天（参考写真のような明るい昼の駅伝ロード）
    return {
      skyTop: '#60a5fa',
      skyBottom: '#f0f9ff',
      mountainFar: '#94a3b8',
      sidewalk: '#cbd5e1',
      foliage: '#4d5d42',
      horizonRatio: 0.26
    };
  }

  class Renderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cameraMode = options.cameraMode || 'first_person';
      this.width = 390;
      this.height = 672;
      this.resize();
    }

    setCameraMode(mode) {
      this.cameraMode = mode;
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

    // カメラ位置・ヘッドボブ計算（first_person / 将来 third_person を分離）
    computeCamera(frameState, env) {
      const p = frameState.player;
      const boostScale = p.isBoosting ? 1.2 : 1.0;

      if (this.cameraMode === 'third_person') {
        return {
          mode: 'third_person',
          distance: p.distance - 7.5,
          lane: p.lane * 0.65,
          horizonY: this.height * 0.30,
          bobX: 0,
          bobY: Math.sin(p.stridePhase * 2) * 1.4,
          fovScale: 1.0
        };
      }

      // 選手本人のアイレベル（高い地平線＋自然な180spmヘッドボブ）
      const bobX = Math.cos(p.stridePhase) * 5.0 * boostScale;
      const bobY = Math.sin(p.stridePhase * 2) * 4.2 * boostScale;
      return {
        mode: 'first_person',
        distance: p.distance,
        lane: p.lane,
        horizonY: this.height * env.horizonRatio + bobY,
        bobX,
        bobY,
        fovScale: p.isBoosting ? 1.04 : 1.0
      };
    }

    // コース上の相対距離(m)・相対レーン(-1..1)をPOV画面座標へ透視投影
    project(relDist, relLane, camera) {
      const w = this.width;
      const h = this.height;
      const near = 4.6;
      const depth = relDist + near;
      if (depth <= 0.6) return null;

      // 参考写真のように画面下部まで広くアスファルトが広がる透視曲線
      const zScale = (near / depth) * camera.fovScale;
      const vanishX = w * 0.5 + camera.bobX;
      const horizonY = camera.horizonY;
      const groundH = h - horizonY;

      const screenY = horizonY + groundH * Math.pow(zScale, 0.86);
      const roadHalfWidthAtZ = w * 0.78 * zScale;
      const screenX = vanishX + relLane * roadHalfWidthAtZ;

      return { x: screenX, y: screenY, scale: zScale, roadHalfW: roadHalfWidthAtZ };
    }

    render(frameState) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const env = getEnvironmentPalette(frameState.course);
      const camera = this.computeCamera(frameState, env);

      ctx.clearRect(0, 0, w, h);

      this.drawSkyAndRoadsideBg(ctx, w, h, camera, env);
      this.drawRoadSurfaceAndMarkings(ctx, w, h, camera, frameState);
      this.drawRoadsideCrowdAndCones(ctx, camera, frameState, env);
      this.drawFinishGateIfNear(ctx, camera, frameState);
      this.drawRunners(ctx, camera, frameState);

      if (camera.mode === 'first_person') {
        this.drawFirstPersonArms(ctx, w, h, frameState.player);
      }

      if (frameState.player.isBoosting) {
        this.drawSpeedLines(ctx, w, h, frameState.simTimeSec, frameState.player.activeAbility);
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

      // 遠景の街並み・山シルエット（低めに抑えて開放感）
      const px = camera.bobX * 0.25;
      ctx.fillStyle = env.mountainFar;
      ctx.beginPath();
      ctx.moveTo(-20, hy + 2);
      ctx.lineTo(w * 0.12 + px, hy - 22);
      ctx.lineTo(w * 0.28 + px, hy - 14);
      ctx.lineTo(w * 0.45 + px, hy - 8);
      ctx.lineTo(w * 0.56 + px, hy - 12);
      ctx.lineTo(w * 0.74 + px, hy - 26);
      ctx.lineTo(w * 0.92 + px, hy - 18);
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
      const vx = w * 0.5 + camera.bobX;
      const bottomHalfW = w * 0.80 * camera.fovScale;
      const topHalfW = 10;

      // 明るい質感のアスファルト路面（参考写真のようにグレー基調で視認性抜群）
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

      // 落ち着いたスピードで流れる車線白破線（左右2本：参考写真準拠）
      const scroll = frameState.visualScrollM;
      const dashSpacing = 14;
      const dashLen = 5.5;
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

    drawRoadsideCrowdAndCones(ctx, camera, frameState, env) {
      const scroll = frameState.visualScrollM;

      // 沿道の規制テープ（左右の路肩外）
      const pL0 = this.project(140, -1.03, camera);
      const pL1 = this.project(0.5, -1.03, camera);
      const pR0 = this.project(140, 1.03, camera);
      const pR1 = this.project(0.5, 1.03, camera);
      if (pL0 && pL1 && pR0 && pR1) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pL0.x, pL0.y - 4);
        ctx.lineTo(pL1.x, pL1.y - 36);
        ctx.moveTo(pR0.x, pR0.y - 4);
        ctx.lineTo(pR1.x, pR1.y - 36);
        ctx.stroke();
      }

      // 沿道のシンプルな観客シルエット＆大学応援のぼり旗（18m間隔）
      const crowdStep = 18;
      const crowdOff = scroll % crowdStep;
      const flagColors = ['#1d4ed8', '#dc2626', '#f59e0b', '#059669'];
      for (let d = 130 - crowdOff; d > 1.0; d -= crowdStep) {
        const idx = Math.floor((scroll + d) / crowdStep);
        [-1.12, 1.12].forEach((sideLane, sIdx) => {
          const pt = this.project(d, sideLane, camera);
          if (!pt || pt.scale < 0.05) return;
          const personH = Math.max(4, (pt.y - camera.horizonY) * 0.92);

          // 簡易観客シルエット（2人組）
          ctx.fillStyle = sIdx === 0 ? 'rgba(30, 41, 59, 0.82)' : 'rgba(51, 65, 85, 0.82)';
          const pw = personH * 0.28;
          ctx.fillRect(pt.x - pw * 0.5, pt.y - personH * 0.76, pw, personH * 0.76);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y - personH * 0.86, pw * 0.42, 0, Math.PI * 2);
          ctx.fill();

          // 一定間隔でのぼり旗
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

      // 対向車線規制の赤いカラーコーン列（参考写真準拠・中央やや左）
      const coneStep = 16;
      const coneOff = scroll % coneStep;
      for (let d = 125 - coneOff; d > 1.2; d -= coneStep) {
        const pt = this.project(d, -0.08, camera);
        if (!pt || pt.scale < 0.045) return;
        const ch = Math.max(4, 34 * pt.scale);
        const cw = ch * 0.55;

        // 影
        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.beginPath();
        ctx.ellipse(pt.x - cw * 0.5, pt.y + 1, cw * 0.7, cw * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // 三角コーン本体
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - ch);
        ctx.lineTo(pt.x + cw * 0.5, pt.y);
        ctx.lineTo(pt.x - cw * 0.5, pt.y);
        ctx.closePath();
        ctx.fill();

        // 反射白帯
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

      const gateH = Math.max(24, (left.y - camera.horizonY) * 1.45);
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
      // 視界距離を150m程度に絞って、近いライバルの存在感を写真のように大きく見せる
      const visible = frameState.runners
        .filter((r) => {
          if (camera.mode === 'first_person' && r.isPlayer) return false;
          const relDist = r.distance - camera.distance;
          return relDist > 0.8 && relDist < 165;
        })
        .sort((a, b) => b.distance - a.distance);

      visible.forEach((r) => {
        const relDist = r.distance - camera.distance;
        const relLane = r.lane - camera.lane;
        const pt = this.project(relDist, relLane, camera);
        if (!pt || pt.scale < 0.035) return;
        this.drawRunnerEyeLevel(ctx, pt.x, pt.y, camera.horizonY, r);
      });
    }

    // アイレベル透視法：ライバルの目の高さが常に地平線(horizonY)に揃う選手目線描画
    drawRunnerEyeLevel(ctx, x, footY, horizonY, runner) {
      const eyeToFoot = Math.max(6, footY - horizonY);
      // 身長＝目から足元の約1.12倍（頭頂が地平線のすぐ上に来る本物の目線！）
      const h = eyeToFoot * 1.12;
      const u = h / 100; // 正規化ユニット（身長100基準）

      const phase = runner.stridePhase;
      const swing = Math.sin(phase);
      const bounce = Math.abs(Math.cos(phase)) * 3.8 * u;
      const baseY = footY - bounce;

      // 冬の斜光による左向きロングシャドウ（参考写真の特徴！）
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.ellipse(x - 28 * u, footY + 1 * u, 34 * u, 5.5 * u, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // 脚（肌色＋鮮やかなレーシングシューズ＋ピッチ連動蹴り上げ）
      const hipY = baseY - 46 * u;
      const leftLift = Math.max(0, swing) * 16 * u;
      const rightLift = Math.max(0, -swing) * 16 * u;

      ctx.lineCap = 'round';
      ctx.strokeStyle = '#e5b899';
      ctx.lineWidth = Math.max(1.5, 7.2 * u);
      ctx.beginPath();
      ctx.moveTo(x - 6.5 * u, hipY);
      ctx.lineTo(x - 7.5 * u, baseY - 3 * u - leftLift);
      ctx.moveTo(x + 6.5 * u, hipY);
      ctx.lineTo(x + 7.5 * u, baseY - 3 * u - rightLift);
      ctx.stroke();

      // レーシングシューズ（オレンジ/白のアクセント）
      ctx.fillStyle = '#f97316';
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
      const shoulderY = baseY - 82 * u;
      const torsoH = hipY - shoulderY;
      const torsoW = 27 * u;
      ctx.fillStyle = runner.palette.jersey;
      ctx.beginPath();
      ctx.roundRect(x - torsoW * 0.5, shoulderY, torsoW, torsoH, Math.max(2, 6 * u));
      ctx.fill();

      // 背中のゼッケン（白地＋帯：参考写真の特徴！）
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

      // 腕振り（黒アームウォーマー＋肩の肌）
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1.4, 5.8 * u);
      ctx.beginPath();
      ctx.moveTo(x - torsoW * 0.54, shoulderY + 7 * u);
      ctx.lineTo(x - torsoW * 0.72, shoulderY + 23 * u - swing * 9 * u);
      ctx.moveTo(x + torsoW * 0.54, shoulderY + 7 * u);
      ctx.lineTo(x + torsoW * 0.72, shoulderY + 23 * u + swing * 9 * u);
      ctx.stroke();

      // 頭部（黒髪後ろ姿）
      const headR = 9.5 * u;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x, shoulderY - headR * 0.9, headR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 画面下部に映り込む「自分自身の両手（腕振り＋グローブ＋左手GPSウォッチ）」
    drawFirstPersonArms(ctx, w, h, player) {
      const phase = player.stridePhase;
      const swing = Math.sin(phase);
      const liftL = Math.max(-0.8, swing) * 26;
      const liftR = Math.max(-0.8, -swing) * 26;

      // 左手（GPSランニングウォッチ付き）
      this.drawSinglePovHand(ctx, {
        baseX: w * 0.24 + swing * 8,
        baseY: h * 0.89 - liftL,
        angle: -0.42 + swing * 0.14,
        isLeft: true,
        scale: Math.min(1.15, w / 360)
      });

      // 右手
      this.drawSinglePovHand(ctx, {
        baseX: w * 0.76 + swing * 8,
        baseY: h * 0.89 - liftR,
        angle: 0.42 + swing * 0.14,
        isLeft: false,
        scale: Math.min(1.15, w / 360)
      });
    }

    drawSinglePovHand(ctx, { baseX, baseY, angle, isLeft, scale }) {
      ctx.save();
      ctx.translate(baseX, baseY);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      // 黒い長袖・アームウォーマーの前腕
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-22, 10, 44, 140, 14);
      ctx.fill();

      // 左手首のGPSランニングウォッチ（写真準拠！）
      if (isLeft) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-25, 16, 50, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-13, 21, 26, 12);
      }

      // ランニンググローブ（黒×グレー切替）
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-24, -42, 48, 58, 18);
      ctx.fill();

      // グローブ背面のグレーライン
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(-14, -34, 28, 36, 10);
      ctx.fill();

      // 軽く握った親指シルエット
      const thumbX = isLeft ? 20 : -20;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(thumbX, -14, 10, 18, isLeft ? -0.35 : 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 特殊能力発動時の画面端集中線
    drawSpeedLines(ctx, w, h, simTimeSec, activeAbility) {
      const cx = w * 0.5;
      const cy = h * 0.28;
      const isGold = activeAbility && (activeAbility.category === 'special' || activeAbility.category === 'talent');

      const rad = ctx.createRadialGradient(cx, cy, w * 0.32, cx, cy, h * 0.72);
      rad.addColorStop(0, 'rgba(255,255,255,0)');
      rad.addColorStop(1, isGold ? 'rgba(245, 158, 11, 0.22)' : 'rgba(56, 189, 248, 0.18)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      const lineCount = 24;
      const pulse = Math.floor(simTimeSec * 14);
      ctx.strokeStyle = isGold ? 'rgba(254, 243, 199, 0.55)' : 'rgba(224, 242, 254, 0.45)';

      for (let i = 0; i < lineCount; i++) {
        const angle = (i / lineCount) * Math.PI * 2 + ((pulse * 0.15 + i * 0.29) % 0.16);
        const rInner = Math.min(w, h) * (0.38 + ((i * 7 + pulse) % 5) * 0.035);
        const rOuter = Math.max(w, h) * 0.9;
        ctx.lineWidth = (i % 3 === 0) ? 2.0 : 1.0;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
        ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
        ctx.stroke();
      }
    }
  }

  return { Renderer };
})();

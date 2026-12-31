// HTML5 2D Canvas レースレンダラー（cameraMode: "first_person" / 将来 "third_person" 拡張対応）
window.HAKONE_UI = window.HAKONE_UI || {};

window.HAKONE_UI.RaceCanvasRenderer = (() => {
  function getEnvironmentPalette(course) {
    const sec = course?.sectionNumber || 1;
    if (sec === 6) {
      // 6区：早朝の冷たい朝焼けブルー
      return {
        skyTop: '#0b1e3b',
        skyBottom: '#60a5fa',
        mountainFar: '#1e3a5f',
        mountainNear: '#172554',
        groundTop: '#26463b',
        groundBottom: '#13261f'
      };
    }
    if (sec === 5) {
      // 5区：箱根山岳の澄んだ青空と深い緑
      return {
        skyTop: '#0c2d5c',
        skyBottom: '#7dd3fc',
        mountainFar: '#1e3a5f',
        mountainNear: '#14532d',
        groundTop: '#2f5a3f',
        groundBottom: '#163022'
      };
    }
    if (sec === 3 || sec === 4 || sec === 7) {
      // 湘南・相模湾：爽やかな冬晴れ
      return {
        skyTop: '#0369a1',
        skyBottom: '#bae6fd',
        mountainFar: '#335c81',
        mountainNear: '#1e40af',
        groundTop: '#335c45',
        groundBottom: '#1b3528'
      };
    }
    // 標準（1・2・8・9・10区）：冬の晴天と都市〜街道ロード
    return {
      skyTop: '#0f2952',
      skyBottom: '#93c5fd',
      mountainFar: '#274368',
      mountainNear: '#1e3352',
      groundTop: '#2d4a3e',
      groundBottom: '#162822'
    };
  }

  class Renderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cameraMode = options.cameraMode || 'first_person';
      this.width = 390;
      this.height = 560;
      this.resize();
    }

    setCameraMode(mode) {
      // 将来 "third_person" を追加した際にここから切替可能
      this.cameraMode = mode;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width || 390));
      const h = Math.max(360, Math.floor(rect.height || 560));
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // カメラ位置・揺れを計算（cameraMode ごとに分離）
    computeCamera(frameState) {
      const p = frameState.player;
      const boostScale = p.isBoosting ? 1.25 : 1.0;

      if (this.cameraMode === 'third_person') {
        // 将来の三人称視点用カメラ定義（プレイヤーの後方・やや上方から追従）
        return {
          mode: 'third_person',
          distance: p.distance - 7.5,
          lane: p.lane * 0.65,
          horizonY: this.height * 0.42,
          bobX: 0,
          bobY: Math.sin(p.stridePhase * 2) * 1.5,
          fovScale: 1.0
        };
      }

      // 一人称視点（first_person）：走行ピッチに合わせたヘッドボブ
      const bobX = Math.cos(p.stridePhase) * 6.5 * boostScale;
      const bobY = Math.sin(p.stridePhase * 2) * 5.2 * boostScale;
      return {
        mode: 'first_person',
        distance: p.distance,
        lane: p.lane,
        horizonY: this.height * 0.45 + bobY,
        bobX,
        bobY,
        fovScale: p.isBoosting ? 1.06 : 1.0
      };
    }

    // コース上の相対距離(m)・相対レーン(-1..1)を2D画面座標へ透視投影
    project(relDist, relLane, camera) {
      const w = this.width;
      const h = this.height;
      const near = 6.0;
      const depth = relDist + near;
      if (depth <= 0.8) return null;

      // 遠近係数 zScale: 手前(relDist=0)で1.0、奥へ行くほど0に近づく
      const zScale = (near / depth) * camera.fovScale;
      const vanishX = w * 0.5 + camera.bobX;
      const horizonY = camera.horizonY;
      const groundH = h - horizonY;

      const screenY = horizonY + groundH * Math.pow(zScale, 0.92);
      const roadHalfWidthAtZ = w * 0.52 * zScale;
      const screenX = vanishX + relLane * roadHalfWidthAtZ * 0.78;

      return { x: screenX, y: screenY, scale: zScale, roadHalfW: roadHalfWidthAtZ };
    }

    render(frameState) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const camera = this.computeCamera(frameState);
      const env = getEnvironmentPalette(frameState.course);

      ctx.clearRect(0, 0, w, h);

      this.drawSkyAndGround(ctx, w, h, camera, env);
      this.drawRoadAndMarkers(ctx, w, h, camera, frameState);
      this.drawFinishGateIfNear(ctx, camera, frameState);
      this.drawRunners(ctx, camera, frameState);

      if (frameState.player.isBoosting) {
        this.drawSpeedLines(ctx, w, h, frameState.simTimeSec, frameState.player.activeAbility);
      }
    }

    drawSkyAndGround(ctx, w, h, camera, env) {
      const hy = camera.horizonY;

      // 空のグラデーション
      const skyGrad = ctx.createLinearGradient(0, 0, 0, hy);
      skyGrad.addColorStop(0, env.skyTop);
      skyGrad.addColorStop(1, env.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, hy + 2);

      // 遠景の山シルエット（ヘッドボブでわずかにパララックス）
      const px = camera.bobX * 0.3;
      ctx.fillStyle = env.mountainFar;
      ctx.beginPath();
      ctx.moveTo(-20, hy + 2);
      ctx.lineTo(w * 0.15 + px, hy - 46);
      ctx.lineTo(w * 0.38 + px, hy - 18);
      ctx.lineTo(w * 0.62 + px, hy - 58);
      ctx.lineTo(w * 0.85 + px, hy - 26);
      ctx.lineTo(w + 20, hy + 2);
      ctx.closePath();
      ctx.fill();

      // 地面グラデーション
      const groundGrad = ctx.createLinearGradient(0, hy, 0, h);
      groundGrad.addColorStop(0, env.groundTop);
      groundGrad.addColorStop(1, env.groundBottom);
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, hy, w, h - hy);
    }

    drawRoadAndMarkers(ctx, w, h, camera, frameState) {
      const hy = camera.horizonY;
      const vx = w * 0.5 + camera.bobX;
      const bottomHalfW = w * 0.56 * camera.fovScale;
      const topHalfW = 11;

      // アスファルト本体（消失点へ向かう直線道路）
      const roadGrad = ctx.createLinearGradient(0, hy, 0, h);
      roadGrad.addColorStop(0, '#334155');
      roadGrad.addColorStop(0.35, '#1e293b');
      roadGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(vx - topHalfW, hy);
      ctx.lineTo(vx + topHalfW, hy);
      ctx.lineTo(vx + bottomHalfW, h + 10);
      ctx.lineTo(vx - bottomHalfW, h + 10);
      ctx.closePath();
      ctx.fill();

      // 左右の路肩ライン（白実線）
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(vx - topHalfW * 0.9, hy);
      ctx.lineTo(vx - bottomHalfW * 0.9, h + 10);
      ctx.moveTo(vx + topHalfW * 0.9, hy);
      ctx.lineTo(vx + bottomHalfW * 0.9, h + 10);
      ctx.stroke();

      // 走行距離に連動して奥から手前へ流れる中央破線（16m間隔）
      const dashSpacing = 16;
      const dashLen = 6.5;
      const offset = camera.distance % dashSpacing;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';

      for (let d = 160 - offset; d > -4; d -= dashSpacing) {
        const pFar = this.project(d + dashLen, 0, camera);
        const pNear = this.project(Math.max(0.2, d), 0, camera);
        if (!pFar || !pNear) continue;

        const wFar = Math.max(1, 5.5 * pFar.scale);
        const wNear = Math.max(1.5, 7.5 * pNear.scale);
        ctx.beginPath();
        ctx.moveTo(pFar.x - wFar * 0.5, pFar.y);
        ctx.lineTo(pFar.x + wFar * 0.5, pFar.y);
        ctx.lineTo(pNear.x + wNear * 0.5, pNear.y);
        ctx.lineTo(pNear.x - wNear * 0.5, pNear.y);
        ctx.closePath();
        ctx.fill();
      }

      // 路肩の距離マーカーポール（32m間隔で奥から手前へ流れる）
      const markerSpacing = 32;
      const mOffset = camera.distance % markerSpacing;
      for (let d = 190 - mOffset; d > 0.5; d -= markerSpacing) {
        const pLeft = this.project(d, -1.26, camera);
        const pRight = this.project(d, 1.26, camera);
        [pLeft, pRight].forEach((pt) => {
          if (!pt || pt.scale < 0.04) return;
          const postH = 26 * pt.scale;
          const postW = Math.max(1.5, 5.2 * pt.scale);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(pt.x - postW * 0.5, pt.y - postH, postW, postH);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(pt.x - postW * 0.5, pt.y - postH, postW, postH * 0.28);
        });
      }
    }

    drawFinishGateIfNear(ctx, camera, frameState) {
      const relDist = frameState.totalDistM - camera.distance;
      if (relDist <= 0.5 || relDist > 210) return;

      const left = this.project(relDist, -1.05, camera);
      const right = this.project(relDist, 1.05, camera);
      if (!left || !right) return;

      const gateH = 95 * left.scale;
      const pillarW = Math.max(3, 12 * left.scale);

      // フィニッシュ柱＆横断幕
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(left.x - pillarW * 0.5, left.y - gateH, pillarW, gateH);
      ctx.fillRect(right.x - pillarW * 0.5, right.y - gateH, pillarW, gateH);

      const bannerH = Math.max(8, 22 * left.scale);
      ctx.fillStyle = '#0f2342';
      ctx.fillRect(left.x, left.y - gateH, right.x - left.x, bannerH);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1, 2 * left.scale);
      ctx.strokeRect(left.x, left.y - gateH, right.x - left.x, bannerH);

      // ゴールテープ
      const tapeY = left.y - 34 * left.scale;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(1.5, 4 * left.scale);
      ctx.beginPath();
      ctx.moveTo(left.x, tapeY);
      ctx.lineTo(right.x, tapeY);
      ctx.stroke();
    }

    drawRunners(ctx, camera, frameState) {
      const visible = frameState.runners
        .filter((r) => {
          if (camera.mode === 'first_person' && r.isPlayer) return false;
          const relDist = r.distance - camera.distance;
          return relDist > 0.6 && relDist < 220;
        })
        .sort((a, b) => b.distance - a.distance); // 奥から手前へ Zソート

      visible.forEach((r) => {
        const relDist = r.distance - camera.distance;
        const relLane = r.lane - camera.lane;
        const pt = this.project(relDist, relLane, camera);
        if (!pt || pt.scale < 0.03) return;
        this.drawRunnerSilhouette(ctx, pt.x, pt.y, pt.scale, r);
      });
    }

    // シンプルな後ろ姿シルエット＋腕振り・脚動きアニメーション
    drawRunnerSilhouette(ctx, x, y, scale, runner) {
      const h = 112 * scale;
      if (h < 4) return;

      const phase = runner.stridePhase;
      const swing = Math.sin(phase);
      const bounce = Math.abs(Math.cos(phase)) * 4.5 * scale;
      const baseY = y - bounce;

      // 足元の影
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 16 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // 脚（左右交互のストライド）
      const hipY = baseY - h * 0.42;
      const legLen = h * 0.42;
      const leftKneeLift = Math.max(0, swing) * h * 0.14;
      const rightKneeLift = Math.max(0, -swing) * h * 0.14;

      ctx.lineCap = 'round';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1.5, 8.5 * scale);
      ctx.beginPath();
      // 左脚
      ctx.moveTo(x - 6 * scale, hipY);
      ctx.lineTo(x - 8 * scale, baseY - leftKneeLift);
      // 右脚
      ctx.moveTo(x + 6 * scale, hipY);
      ctx.lineTo(x + 8 * scale, baseY - rightKneeLift);
      ctx.stroke();

      // ショーツ
      ctx.fillStyle = runner.palette.shorts;
      ctx.fillRect(x - 12 * scale, hipY - 4 * scale, 24 * scale, 14 * scale);

      // 胴体（ユニフォーム）
      const shoulderY = baseY - h * 0.78;
      const torsoH = hipY - shoulderY;
      const torsoW = 26 * scale;
      ctx.fillStyle = runner.palette.jersey;
      ctx.beginPath();
      ctx.roundRect(x - torsoW * 0.5, shoulderY, torsoW, torsoH, Math.max(2, 5 * scale));
      ctx.fill();

      // 斜め襷（後ろ姿のアクセント）
      ctx.strokeStyle = runner.palette.tasuki;
      ctx.lineWidth = Math.max(1, 4.5 * scale);
      ctx.beginPath();
      ctx.moveTo(x - torsoW * 0.42, shoulderY + 2 * scale);
      ctx.lineTo(x + torsoW * 0.42, hipY - 2 * scale);
      ctx.stroke();

      // 腕振り（脚と逆位相）
      ctx.strokeStyle = '#e2c3a4';
      ctx.lineWidth = Math.max(1.2, 6.2 * scale);
      const armLen = h * 0.24;
      ctx.beginPath();
      ctx.moveTo(x - torsoW * 0.52, shoulderY + 5 * scale);
      ctx.lineTo(x - torsoW * 0.68, shoulderY + armLen - swing * 10 * scale);
      ctx.moveTo(x + torsoW * 0.52, shoulderY + 5 * scale);
      ctx.lineTo(x + torsoW * 0.68, shoulderY + armLen + swing * 10 * scale);
      ctx.stroke();

      // 頭部（後ろ姿シルエット）
      const headR = 10.5 * scale;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x, shoulderY - headR * 0.95, headR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 特殊能力発動時の画面端集中線（スピードライン）
    drawSpeedLines(ctx, w, h, simTimeSec, activeAbility) {
      const cx = w * 0.5;
      const cy = h * 0.46;
      const isGold = activeAbility && (activeAbility.category === 'special' || activeAbility.category === 'talent');

      // わずかなビネットグロー
      const rad = ctx.createRadialGradient(cx, cy, w * 0.28, cx, cy, h * 0.65);
      rad.addColorStop(0, 'rgba(255,255,255,0)');
      rad.addColorStop(1, isGold ? 'rgba(245, 158, 11, 0.22)' : 'rgba(56, 189, 248, 0.18)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      // ラジアル集中線
      const lineCount = 26;
      const pulse = Math.floor(simTimeSec * 18);
      ctx.strokeStyle = isGold ? 'rgba(254, 243, 199, 0.62)' : 'rgba(224, 242, 254, 0.52)';

      for (let i = 0; i < lineCount; i++) {
        const angle = (i / lineCount) * Math.PI * 2 + ((pulse * 0.17 + i * 0.31) % 0.18);
        const rInner = Math.min(w, h) * (0.34 + ((i * 7 + pulse) % 5) * 0.035);
        const rOuter = Math.max(w, h) * 0.85;
        ctx.lineWidth = (i % 3 === 0) ? 2.2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
        ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
        ctx.stroke();
      }
    }
  }

  return { Renderer };
})();

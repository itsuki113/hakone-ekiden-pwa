// 画面描画・モーダルUIレンダリングモジュール
window.HAKONE_UI = window.HAKONE_UI || {};

window.HAKONE_UI.Screens = (() => {
  const F = window.HAKONE_UI.Formatters;
  const $ = (id) => document.getElementById(id);

  function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach((el) => el.classList.remove('active'));
    const target = $(screenId);
    if (target) target.classList.add('active');
  }

  function openModal(html) {
    const overlay = $('modal-overlay');
    const content = $('modal-content');
    content.innerHTML = html;
    overlay.classList.remove('hidden');
  }

  function closeModal() {
    $('modal-overlay').classList.add('hidden');
    $('modal-content').innerHTML = '';
  }

  const SURNAMES = [
    '高橋', '佐藤', '鈴木', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤',
    '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水',
    '山崎', '森', '池田', '橋本', '阿部', '石川', '中島', '前田', '藤田', '小川'
  ];
  const GIVEN_NAMES = [
    '翔太', '陽翔', '蓮', '颯太', '蒼空', '大翔', '悠真', '健太', '陸', '拓海',
    '奏太', '海斗', '大和', '翼', '颯', '直樹', '優斗', '航平', '涼介', '晃平',
    '春樹', '俊介', '悠斗', '瑛太', '樹', '隼人', '大輔', '誠', '圭佑', '颯真'
  ];

  function generateRandomRunnerName() {
    const s = SURNAMES[Math.floor(Math.random() * SURNAMES.length)];
    const g = GIVEN_NAMES[Math.floor(Math.random() * GIVEN_NAMES.length)];
    return `${s} ${g}`;
  }

  function formatPace(secPerKm) {
    if (!secPerKm || !Number.isFinite(secPerKm)) return '--:-- /km';
    const rounded = Math.round(secPerKm);
    const m = Math.floor(rounded / 60);
    const s = String(rounded % 60).padStart(2, '0');
    return `${m}:${s} /km`;
  }

  function renderAbilityChip(ab) {
    if (!ab) return '';
    const cls = ab.category === 'special' ? 'special' : ab.category === 'talent' ? 'talent' : '';
    const prefix = ab.category === 'talent' ? '🌟' : '';
    return `<span class="ab-chip ${cls}">${prefix}${F.escapeHtml(ab.name)}</span>`;
  }

  // 1. タイトル画面更新
  function renderTitle(currentSave, completedRunners) {
    const btnContinue = $('btn-continue-game');
    const meta = $('continue-meta');
    if (currentSave) {
      btnContinue.disabled = false;
      meta.textContent = `${currentSave.name}（${F.formatTurnDate(currentSave.turn)}）`;
    } else {
      btnContinue.disabled = true;
      meta.textContent = '進行中のセーブデータなし';
    }
    $('roster-count-badge').textContent = `${completedRunners.length}名`;
  }

  // 2. 育成メイン画面更新（縦3段レイアウト）
  function renderTrainingMain(save, handlers) {
    const Cal = window.HAKONE_ENGINE.Calendar;
    const Tr = window.HAKONE_ENGINE.Training;
    const schedule = Cal.getWeekSchedule(save);
    const turnNum = Cal.getTurnNumber(save.turn);
    const risk = Tr.getInjuryRiskPercent(save.fatigue);
    const fatMeta = Tr.getFatigueLevelLabel(save.fatigue);

    // 上部ゾーン
    $('ui-turn-date').textContent = F.formatTurnDate(save.turn);
    const weekTag = $('ui-week-tag');
    weekTag.textContent = schedule.displayLabel;
    weekTag.className = 'week-tag'
      + (schedule.isSummerCamp ? ' camp' : '')
      + (schedule.effectiveEventType ? ' race' : '');
    $('ui-turn-progress').textContent = `${turnNum}/${window.HAKONE_DATA.TOTAL_TURNS}`;

    $('ui-fatigue-val').textContent = save.fatigue;
    const riskEl = $('ui-injury-risk');
    riskEl.textContent = `怪我率 ${risk}%`;
    riskEl.className = `injury-risk ${fatMeta.tone}`;

    const bar = $('ui-fatigue-bar');
    bar.style.width = `${save.fatigue}%`;
    bar.className = `progress-fill ${fatMeta.tone}`;
    $('ui-exp-val').textContent = save.exp;

    const injBanner = $('ui-injury-banner');
    if (save.injuryWeeks > 0) {
      injBanner.classList.remove('hidden');
      $('ui-injury-weeks').textContent = save.injuryWeeks;
    } else {
      injBanner.classList.add('hidden');
    }

    // 中央ゾーン
    $('ui-runner-name').textContent = save.name;
    const { type: growthTypeObj, multiplier: growthMult, scenario } = Tr.getGrowthInfo(save);
    const seedBadges = $('ui-seed-badges');
    seedBadges.innerHTML = [
      `<span class="growth-badge" style="color:${scenario.accentColor || '#60a5fa'}">${F.escapeHtml(scenario.schoolTier || '')}</span>`,
      `<span class="growth-badge" style="color:${growthTypeObj.color}">${F.escapeHtml(growthTypeObj.name)} ×${growthMult.toFixed(2)}</span>`,
      `<span class="seed-chip ${save.seeds.hakone ? '' : 'off'}">箱根シード:${save.seeds.hakone ? '有' : '無'}</span>`,
      `<span class="seed-chip ${save.seeds.allJapan ? '' : 'off'}">全日本シード:${save.seeds.allJapan ? '有' : '無'}</span>`
    ].join('');

    const prefEl = $('ui-hakone-pref');
    if (save.preferredHakoneSection) {
      prefEl.classList.remove('hidden');
      prefEl.textContent = `箱根希望: ${save.preferredHakoneSection}区`;
    } else {
      prefEl.classList.add('hidden');
    }

    $('ui-pb-5000').textContent = F.formatTime(save.personalBests.m5000);
    $('ui-pb-10000').textContent = F.formatTime(save.personalBests.m10000);
    $('ui-pb-half').textContent = F.formatTime(save.personalBests.half);

    const statsList = $('ui-stats-list');
    statsList.innerHTML = window.HAKONE_DATA.STAT_META.map((m) => {
      const val = save.stats[m.key] || 0;
      return `
        <div class="stat-row">
          <div class="stat-label">
            <span class="stat-short" style="background:${m.color}">${m.short}</span>
            <span>${m.label}</span>
          </div>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:${Math.min(100, val)}%; background:${m.color}"></div>
          </div>
          <div class="stat-num">${F.formatStatValue(val)}</div>
        </div>
      `;
    }).join('');

    const abStrip = $('ui-abilities-strip');
    if (save.abilities.length === 0) {
      abStrip.innerHTML = `<span class="ab-chip" style="opacity:0.5">特殊能力なし（能力アップで獲得）</span>`;
    } else {
      abStrip.innerHTML = save.abilities.map((id) => renderAbilityChip(window.HAKONE_DATA.ABILITY_MAP[id])).join('');
    }

    $('ui-last-log').textContent = save.lastLog || '';

    // 下部ゾーン：親指操作ボタン
    const actionBox = $('ui-action-buttons');
    if (schedule.effectiveEventType) {
      // 大会週
      const isKanto = schedule.effectiveEventType === 'kanto_ic';
      if (isKanto) {
        const elig = Cal.getKantoICEligibility(save);
        const passedList = [
          elig.m5000 ? '5000m' : null,
          elig.m10000 ? '10000m' : null,
          elig.half ? 'ハーフ' : null
        ].filter(Boolean).join(' / ');
        actionBox.innerHTML = `
          <button id="act-kanto-open" class="action-btn act-race span-2">
            <span class="act-title">🏆 関東インカレへ出場</span>
            <span class="act-sub">出場可能：${passedList}（代表選考あり）</span>
          </button>
          <button id="act-ability" class="action-btn act-ability span-2">
            <span class="act-title">⚡ 能力アップ（所持 ${save.exp} EXP）</span>
            <span class="act-sub">レース前に特殊能力を習得できる</span>
          </button>
        `;
        $('act-kanto-open').onclick = () => handlers.onRunRace('kanto_ic');
        $('act-ability').onclick = () => handlers.onOpenAbilities();
      } else {
        const btnLabel = schedule.effectiveEventType === 'hakone_missed_final'
          ? '大学最終週へ進む（結果確認）'
          : `🏆 ${schedule.displayLabel}へ挑む`;
        actionBox.innerHTML = `
          <button id="act-run-race" class="action-btn act-race span-2">
            <span class="act-title">${F.escapeHtml(btnLabel)}</span>
            <span class="act-sub">${save.injuryWeeks > 0 ? '※怪我離脱中のため自動落選' : '選考・レース結果へ進む'}</span>
          </button>
          <button id="act-ability" class="action-btn act-ability span-2">
            <span class="act-title">⚡ 能力アップ（所持 ${save.exp} EXP）</span>
            <span class="act-sub">出走前に経験値で特殊能力を習得</span>
          </button>
        `;
        $('act-run-race').onclick = () => handlers.onRunRace(schedule.effectiveEventType);
        $('act-ability').onclick = () => handlers.onOpenAbilities();
      }
    } else if (save.injuryWeeks > 0) {
      // 怪我離脱中
      actionBox.innerHTML = `
        <button id="act-injury-rest" class="action-btn act-injury span-2">
          <span class="act-title">🩹 怪我療養（自動休養）</span>
          <span class="act-sub">残り${save.injuryWeeks}週・疲労回復 / EXP+1</span>
        </button>
        <button id="act-ability" class="action-btn act-ability span-2">
          <span class="act-title">⚡ 能力アップ（所持 ${save.exp} EXP）</span>
          <span class="act-sub">特殊能力の確認・習得</span>
        </button>
      `;
      $('act-injury-rest').onclick = () => handlers.onInjuryRest();
      $('act-ability').onclick = () => handlers.onOpenAbilities();
    } else {
      // 通常週（または夏合宿週）
      const meetEnabled = Boolean(schedule.canEnterMeet);
      actionBox.innerHTML = `
        <button id="act-training" class="action-btn act-train">
          <span class="act-title">${schedule.isSummerCamp ? '🔥 夏合宿練習' : '🏃 練習選択'}</span>
          <span class="act-sub">${schedule.isSummerCamp ? 'ステ×1.5 / 疲労×1.3' : '7メニューから選択'}</span>
        </button>
        <button id="act-rest" class="action-btn act-rest">
          <span class="act-title">🛌 休む</span>
          <span class="act-sub">疲労 -50 / EXP +1</span>
        </button>
        <button id="act-ability" class="action-btn act-ability">
          <span class="act-title">⚡ 能力アップ</span>
          <span class="act-sub">所持 ${save.exp} EXP</span>
        </button>
        <button id="act-meet" class="action-btn act-meet" ${meetEnabled ? '' : 'disabled'}>
          <span class="act-title">⏱️ 記録会出場</span>
          <span class="act-sub">${meetEnabled ? '5000m / 10000m' : '今週は開催なし'}</span>
        </button>
      `;
      $('act-training').onclick = () => handlers.onOpenTrainingMenu();
      $('act-rest').onclick = () => handlers.onSelectTraining('rest');
      $('act-ability').onclick = () => handlers.onOpenAbilities();
      if (meetEnabled) {
        $('act-meet').onclick = () => handlers.onOpenMeetModal();
      }
    }
  }

  // 新規育成モーダル（4シナリオ選択・成長タイプは完全ランダム・名前自動生成）
  function openNewGameModal(onStart) {
    const scenarios = window.HAKONE_DATA.SCENARIOS;
    let selectedScenarioId = 'scenario_01';
    const autoName = generateRandomRunnerName();

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">新規選手育成</h3>
        <button id="modal-close-x" class="btn-mini">✕</button>
      </div>
      <div class="form-field">
        <label for="input-runner-name">選手名（自動生成・変更可）</label>
        <div class="name-input-row">
          <input id="input-runner-name" class="text-input" type="text" maxlength="16" value="${F.escapeHtml(autoName)}" placeholder="選手名を入力">
          <button id="btn-reroll-name" type="button" class="btn-reroll-name">🎲 自動生成</button>
        </div>
      </div>
      <div class="detail-box">
        🎲 <strong>成長タイプ（超早熟〜大器晩成）</strong>は入部時に完全ランダムで決定されます。
      </div>
      <div class="form-field">
        <label>育成シナリオ（所属大学）を選択</label>
        <div class="list-stack">
          ${scenarios.map((s) => `
            <button type="button" class="menu-card scenario-card ${s.id === selectedScenarioId ? 'selected' : ''}" data-sc-pick="${s.id}">
              <div class="menu-card-top">
                <strong class="menu-card-name" style="color:${s.accentColor || '#fff'}">${F.escapeHtml(s.name)}</strong>
                <span class="pill">${s.initialSeeds.hakone ? 'シード校' : '予選会から'}</span>
              </div>
              <div class="menu-card-desc">${F.escapeHtml(s.description)}</div>
              <div class="menu-card-meta">
                <span class="meta-gain">練習 ×${s.trainingStatMultiplier.toFixed(2)}</span>
                <span class="meta-exp">実戦成長 ×${s.raceStatMultiplier.toFixed(2)}</span>
                <span style="color:#cbd5e1">選考:${s.selectionBorderOffset > 0 ? `+${s.selectionBorderOffset}（難）` : s.selectionBorderOffset < 0 ? `${s.selectionBorderOffset}（出やすい）` : '標準'}</span>
              </div>
            </button>
          `).join('')}
        </div>
      </div>
      <button id="btn-start-career" class="btn btn-primary btn-lg">この大学で育成開始（1年4月1週）</button>
    `);

    $('modal-close-x').onclick = closeModal;
    $('btn-reroll-name').onclick = () => {
      $('input-runner-name').value = generateRandomRunnerName();
    };
    document.querySelectorAll('[data-sc-pick]').forEach((btn) => {
      btn.onclick = () => {
        selectedScenarioId = btn.getAttribute('data-sc-pick');
        document.querySelectorAll('[data-sc-pick]').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
      };
    });

    $('btn-start-career').onclick = () => {
      const name = $('input-runner-name').value.trim() || generateRandomRunnerName();
      closeModal();
      onStart({ name, scenarioId: selectedScenarioId });
    };
  }

  // 練習選択モーダル
  function openTrainingModal(save, isSummerCamp, onPick) {
    const Tr = window.HAKONE_ENGINE.Training;
    const risk = Tr.getInjuryRiskPercent(save.fatigue);
    const { type: growthTypeObj, multiplier: growthMult, scenario, scenarioTrainMult } = Tr.getGrowthInfo(save);
    const menus = window.HAKONE_DATA.TRAININGS.filter((t) => t.category === 'training');

    const statLabelMap = {};
    window.HAKONE_DATA.STAT_META.forEach((m) => { statLabelMap[m.key] = m.short; });

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">${isSummerCamp ? '🔥 夏合宿メニュー選択' : '🏃 練習メニュー選択'}</h3>
        <button id="modal-close-x" class="btn-mini">✕</button>
      </div>
      ${isSummerCamp ? `<div class="modal-banner">夏合宿中！ステータス上昇 ×1.5倍 ／ 疲労増加 ×1.3倍</div>` : ''}
      <div class="detail-box">
        環境：<strong>${F.escapeHtml(scenario.schoolTier || '')}（練習×${scenarioTrainMult.toFixed(2)}）</strong> ／ 成長：<strong style="color:${growthTypeObj.color}">${F.escapeHtml(growthTypeObj.name)}（×${growthMult.toFixed(2)}）</strong>
        ${risk > 0 ? `<br>現在の疲労：<strong>${save.fatigue}</strong>（負荷のある練習での怪我率：<strong>${risk}%</strong>）` : ''}
      </div>
      <div class="list-stack">
        ${menus.map((m) => {
          const prev = Tr.previewTraining(m, isSummerCamp, growthMult, scenarioTrainMult);
          const gains = Object.entries(prev.statGains).map(([k, v]) => {
            const txt = Array.isArray(v) ? `+${v[0]}〜${v[1]}` : `+${v}`;
            return `${statLabelMap[k]}${txt}`;
          }).join(' / ');
          const fatClass = prev.fatigueDelta > 0 ? 'meta-fat-up' : 'meta-fat-down';
          const fatTxt = `疲労 ${prev.fatigueDelta > 0 ? '+' : ''}${prev.fatigueDelta}`;
          return `
            <button class="menu-card" data-train-id="${m.id}">
              <div class="menu-card-top">
                <span class="menu-card-name">${F.escapeHtml(m.name)}</span>
                <span class="${fatClass}">${fatTxt}</span>
              </div>
              <div class="menu-card-desc">${F.escapeHtml(m.shortDesc)}</div>
              <div class="menu-card-meta">
                <span class="meta-gain">${gains}</span>
                <span class="meta-exp">EXP +${prev.expGain}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `);

    $('modal-close-x').onclick = closeModal;
    document.querySelectorAll('[data-train-id]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-train-id');
        closeModal();
        onPick(id);
      };
    });
  }

  // 記録会選択モーダル（予想タイムは非表示）
  function openMeetModal(save, onPickMeet) {
    const targets = ['m5000', 'm10000'].map((id) => window.HAKONE_DATA.COURSES[id]);

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">⏱️ 記録会出場（練習の代わり）</h3>
        <button id="modal-close-x" class="btn-mini">✕</button>
      </div>
      <div class="detail-box">
        出場すると今週の練習はお休みとなり<strong>疲労 +12</strong>。<br>
        自己ベスト更新・EXP獲得・直近2ヶ月以内の<strong>代表選考ボーナス</strong>が得られます。
      </div>
      <div class="list-stack">
        ${targets.map((course) => `
          <button class="menu-card" data-meet-id="${course.id}">
            <div class="menu-card-top">
              <span class="menu-card-name">${F.escapeHtml(course.name)} 記録会</span>
              <span class="meta-fat-up">疲労 +12</span>
            </div>
            <div class="menu-card-desc">${F.escapeHtml(course.description)}</div>
            <div class="menu-card-meta">
              <span class="meta-exp">現在PB：${F.formatTime(save.personalBests[course.pbKey])}</span>
            </div>
          </button>
        `).join('')}
      </div>
    `);

    $('modal-close-x').onclick = closeModal;
    document.querySelectorAll('[data-meet-id]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-meet-id');
        closeModal();
        onPickMeet(id);
      };
    });
  }

  // 能力アップモーダル
  function openAbilitiesModal(save, onPurchase) {
    const talents = window.HAKONE_DATA.ABILITIES.filter((a) => a.category === 'talent');
    const normals = window.HAKONE_DATA.ABILITIES.filter((a) => a.category === 'normal');
    const baseSpecials = window.HAKONE_DATA.ABILITIES.filter((a) => a.category === 'special' && !a.specialistGroup);
    const ownedSpecialists = window.HAKONE_DATA.ABILITIES.filter(
      (a) => a.specialistGroup && save.abilities.includes(a.id)
    );

    const ownedTalent = talents.find((t) => save.abilities.includes(t.id));

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">⚡ 能力アップ・特殊能力一覧</h3>
        <button id="modal-close-x" class="btn-mini">✕</button>
      </div>
      <div class="modal-banner">現在の所持経験値：${save.exp} EXP</div>

      <div class="section-heading">🌟 生まれ持った才能（入部時10%・3種のうち最大1つ）</div>
      <div class="list-stack">
        ${ownedTalent ? `
          <div class="menu-card" style="cursor:default;border-color:#34d399;background:rgba(16,185,129,0.16)">
            <div class="menu-card-top">
              <span class="menu-card-name">🌟 ${F.escapeHtml(ownedTalent.name)}</span>
              <span class="pill" style="background:rgba(16,185,129,0.28);color:#d1fae5">才能開花</span>
            </div>
            <div class="menu-card-desc">${F.escapeHtml(ownedTalent.description)}</div>
          </div>
        ` : `
          <div class="detail-box">
            この選手に初期才能はありません（山登り〇 / 山下り〇 / スターター〇 は入部時に合計10%で1つのみ付与）。
          </div>
        `}
      </div>

      <div class="section-heading">通常特殊能力（EXP消費で習得）</div>
      <div class="list-stack">
        ${normals.map((ab) => {
          const owned = save.abilities.includes(ab.id);
          const canBuy = !owned && save.exp >= ab.costExp;
          return `
            <button class="menu-card" data-buy-ab="${ab.id}" ${canBuy ? '' : 'disabled'}>
              <div class="menu-card-top">
                <span class="menu-card-name">${F.escapeHtml(ab.name)}</span>
                <span class="pill" style="${owned ? 'background:rgba(34,197,94,0.22);color:#86efac' : ''}">
                  ${owned ? '習得済み' : `${ab.costExp} EXP`}
                </span>
              </div>
              <div class="menu-card-desc">${F.escapeHtml(ab.description)}</div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="section-heading">条件獲得型・上位能力（自動獲得）</div>
      <div class="list-stack">
        ${baseSpecials.map((ab) => {
          const owned = save.abilities.includes(ab.id);
          return `
            <div class="menu-card" style="cursor:default; ${owned ? 'border-color:#fbbf24;background:rgba(245,158,11,0.14)' : 'opacity:0.75'}">
              <div class="menu-card-top">
                <span class="menu-card-name">${owned ? '👑 ' : '🔒 '}${F.escapeHtml(ab.name)}</span>
                <span class="pill">${owned ? '獲得済み' : '条件達成'}</span>
              </div>
              <div class="menu-card-desc">${F.escapeHtml(ab.description)}</div>
              <div class="menu-card-meta">
                <span style="color:#cbd5e1">条件：${F.escapeHtml(ab.conditionText)}</span>
              </div>
            </div>
          `;
        }).join('')}
        ${ownedSpecialists.map((ab) => `
          <div class="menu-card" style="cursor:default;border-color:#fbbf24;background:rgba(245,158,11,0.14)">
            <div class="menu-card-top">
              <span class="menu-card-name">👑 ${F.escapeHtml(ab.name)}</span>
              <span class="pill">獲得済み</span>
            </div>
            <div class="menu-card-desc">${F.escapeHtml(ab.description)}</div>
          </div>
        `).join('')}
        ${ownedSpecialists.length === 0 ? `
          <div class="menu-card" style="cursor:default;opacity:0.75">
            <div class="menu-card-top">
              <span class="menu-card-name">🔒 〇区のスペシャリスト（1〜6区）</span>
              <span class="pill">条件達成</span>
            </div>
            <div class="menu-card-desc">三大駅伝すべての該当〇区でタイム -40秒（距離補正あり）</div>
            <div class="menu-card-meta">
              <span style="color:#cbd5e1">条件：同一年度の三大駅伝（出雲・全日本・箱根）すべてで同じ区間（1〜6区）を走り区間賞</span>
            </div>
          </div>
        ` : ''}
      </div>
    `);

    $('modal-close-x').onclick = closeModal;
    document.querySelectorAll('[data-buy-ab]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-buy-ab');
        onPurchase(id);
      };
    });
  }

  // 関東インカレ 種目選択モーダル（5000m / 10000m / ハーフ＋参加標準記録・予想タイム非表示）
  function openKantoICModal(save, onPickDistance) {
    const Cal = window.HAKONE_ENGINE.Calendar;
    const elig = Cal.getKantoICEligibility(save);
    const items = [
      { id: 'm5000', name: '5000m', std: elig.standards.m5000.label, ok: elig.m5000, pb: save.personalBests.m5000 },
      { id: 'm10000', name: '10000m', std: elig.standards.m10000.label, ok: elig.m10000, pb: save.personalBests.m10000 },
      { id: 'half', name: 'ハーフマラソン', std: elig.standards.half.label, ok: elig.half, pb: save.personalBests.half }
    ];

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">🏆 関東インカレ 種目選択</h3>
        <button id="modal-close-x" class="btn-mini">✕</button>
      </div>
      <div class="detail-box">
        参加標準記録を突破した種目のみエントリーできます（学内代表選考あり）。
      </div>
      <div class="list-stack">
        ${items.map((it) => {
          const pbText = it.id === 'half'
            ? `ハーフPB ${F.formatTime(save.personalBests.half)} / 10000mPB ${F.formatTime(save.personalBests.m10000)}`
            : `現在PB ${F.formatTime(it.pb)}`;
          return `
            <button class="menu-card" data-kanto-dist="${it.id}" ${it.ok ? '' : 'disabled'}>
              <div class="menu-card-top">
                <span class="menu-card-name">${it.ok ? '✅ ' : '🔒 '}関東インカレ ${F.escapeHtml(it.name)}</span>
                <span class="pill" style="${it.ok ? 'background:rgba(34,197,94,0.22);color:#86efac' : 'background:rgba(239,68,68,0.2);color:#fca5a5'}">
                  ${it.ok ? '標準突破' : '標準未突破'}
                </span>
              </div>
              <div class="menu-card-desc">参加標準：${F.escapeHtml(it.std)}</div>
              <div class="menu-card-meta">
                <span style="color:#9fb3cc">${pbText}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `);

    $('modal-close-x').onclick = closeModal;
    document.querySelectorAll('[data-kanto-dist]').forEach((btn) => {
      btn.onclick = () => {
        const dist = btn.getAttribute('data-kanto-dist');
        closeModal();
        onPickDistance(dist);
      };
    });
  }

  // 出雲・全日本 希望区間選択モーダル（予想タイム・適性スコア非表示）
  function openEkidenSectionModal(save, eventType, onSelectSection) {
    const Race = window.HAKONE_ENGINE.Race;
    const isIzumo = eventType === 'izumo';
    const sections = isIzumo ? window.HAKONE_DATA.IZUMO_SECTIONS : window.HAKONE_DATA.ALL_JAPAN_SECTIONS;
    const best = Race.pickBestSection(save, sections);
    const title = isIzumo ? '出雲駅伝 希望区間選択（1〜6区）' : '全日本大学駅伝 希望区間選択（1〜8区）';
    const sr = save.seasonRecords || {};
    const wonIzumoSec = sr.izumo?.wonSectionNumber || null;

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">🎽 ${title}</h3>
        <button id="modal-close-x" class="btn-mini">✕</button>
      </div>
      <div class="detail-box">
        希望する区間を選択して出走します。同一年度の三大駅伝すべてで同じ区間（1〜6区）で区間賞を取ると<strong>【〇区のスペシャリスト】</strong>を獲得！
      </div>
      <button id="btn-ekiden-auto" class="btn btn-primary btn-lg">✨ 監督におまかせ</button>
      <div class="list-stack">
        ${sections.map((sec) => {
          const abEval = Race.evaluateAbilities(save.abilities, sec);
          const tags = F.formatCourseTags(sec.tags).join('・');
          const abNames = abEval.triggered.map((a) => a.name).join(' / ');
          const specHint = (!isIzumo && wonIzumoSec === sec.sectionNumber)
            ? `<span class="pill" style="background:rgba(245,158,11,0.25);color:#fde68a">出雲${sec.sectionNumber}区区間賞済!</span>`
            : '';
          return `
            <button class="menu-card" data-ekiden-sec="${sec.sectionNumber}">
              <div class="menu-card-top">
                <span class="menu-card-name">${sec.sectionNumber}区（${sec.distanceKm}km） ${specHint}</span>
              </div>
              <div class="menu-card-desc">${F.escapeHtml(sec.description)}</div>
              <div class="menu-card-meta">
                <span style="color:#9fb3cc">特性: ${tags}</span>
                ${abNames ? `<span class="meta-exp">発動: ${F.escapeHtml(abNames)}</span>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `);

    $('modal-close-x').onclick = closeModal;
    $('btn-ekiden-auto').onclick = () => {
      closeModal();
      onSelectSection(best.sectionNumber);
    };
    document.querySelectorAll('[data-ekiden-sec]').forEach((btn) => {
      btn.onclick = () => {
        const num = Number(btn.getAttribute('data-ekiden-sec'));
        closeModal();
        onSelectSection(num);
      };
    });
  }

  // 箱根駅伝 希望区間選択モーダル（12月2週終了時・予想タイム・適性スコア非表示）
  function openHakoneSectionModal(save, onSelectSection) {
    const Race = window.HAKONE_ENGINE.Race;
    const sections = window.HAKONE_DATA.HAKONE_SECTIONS;

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">🏔️ 箱根駅伝 希望区間エントリー</h3>
      </div>
      <div class="detail-box">
        1月1週の箱根駅伝に向けて希望区間（1〜10区）を選択してください。<br>
        各区間の特徴と発動する特殊能力を参考に、最も輝ける区間を狙おう！
      </div>
      <div class="list-stack">
        ${sections.map((sec) => {
          const abEval = Race.evaluateAbilities(save.abilities, sec);
          const tags = F.formatCourseTags(sec.tags).join('・');
          const abNames = abEval.triggered.map((a) => a.name).join(' / ');
          return `
            <button class="menu-card" data-hakone-sec="${sec.sectionNumber}">
              <div class="menu-card-top">
                <span class="menu-card-name">${sec.sectionNumber}区（${sec.distanceKm}km）</span>
              </div>
              <div class="menu-card-desc">${F.escapeHtml(sec.shortProfile)}</div>
              <div class="menu-card-meta">
                <span style="color:#9fb3cc">特性: ${tags}</span>
                ${abNames ? `<span class="meta-exp">発動: ${F.escapeHtml(abNames)}</span>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `);

    document.querySelectorAll('[data-hakone-sec]').forEach((btn) => {
      btn.onclick = () => {
        const num = Number(btn.getAttribute('data-hakone-sec'));
        closeModal();
        onSelectSection(num);
      };
    });
  }

  // レースアニメーション再生コントローラ（一人称 / 三人称 リアルタイム切替対応）
  let preferredCameraMode = 'first_person';

  function playHakoneRaceAnimation(raceResult, onFinish) {
    const overlay = $('race-anim-overlay');
    const canvas = $('race-anim-canvas');
    const hudSection = $('hud-section-name');
    const hudGrade = $('hud-grade');
    const hudRank = $('hud-rank');
    const hudRemaining = $('hud-remaining');
    const hudPace = $('hud-pace');
    const hudGaps = $('hud-gaps');
    const hudAbility = $('hud-ability-banner');
    const hudOvertake = $('hud-overtake-banner');
    const hudProg = $('hud-progress-bar');
    const btn1x = $('btn-race-1x');
    const btn2x = $('btn-race-2x');
    const btn4x = $('btn-race-4x');
    const btnCamera = $('btn-race-camera');
    const btnSkip = $('btn-race-skip');

    overlay.classList.remove('hidden');

    const model = window.HAKONE_ENGINE.RaceReplayModel.create(raceResult);
    const renderer = new window.HAKONE_UI.RaceCanvasRenderer.Renderer(canvas, {
      cameraMode: preferredCameraMode
    });

    const syncCameraButton = () => {
      if (!btnCamera) return;
      const isThird = preferredCameraMode === 'third_person';
      btnCamera.textContent = isThird ? '🎥 三人称' : '👁 一人称';
      btnCamera.classList.toggle('is-third', isThird);
      btnCamera.setAttribute('aria-pressed', isThird ? 'true' : 'false');
    };
    syncCameraButton();

    let speedMult = 1;
    let simTime = 0;
    let lastTs = null;
    let rafId = null;
    let finishTimer = null;
    let ended = false;

    const setSpeed = (mult) => {
      speedMult = mult;
      btn1x.classList.toggle('active', mult === 1);
      btn2x.classList.toggle('active', mult === 2);
      if (btn4x) btn4x.classList.toggle('active', mult === 4);
    };
    setSpeed(1);

    const onResize = () => renderer.resize();
    window.addEventListener('resize', onResize);

    const cleanupAndFinish = () => {
      if (ended) return;
      ended = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (finishTimer) clearTimeout(finishTimer);
      window.removeEventListener('resize', onResize);
      overlay.classList.add('hidden');
      onFinish();
    };

    btn1x.onclick = () => setSpeed(1);
    btn2x.onclick = () => setSpeed(2);
    if (btn4x) btn4x.onclick = () => setSpeed(4);
    if (btnCamera) {
      btnCamera.onclick = () => {
        preferredCameraMode = preferredCameraMode === 'first_person' ? 'third_person' : 'first_person';
        renderer.setCameraMode(preferredCameraMode);
        syncCameraButton();
      };
    }
    btnSkip.onclick = cleanupAndFinish;

    hudSection.textContent = `${raceResult.course.name}（${raceResult.course.distanceKm}km）`;

    const tick = (ts) => {
      if (ended) return;
      if (lastTs === null) lastTs = ts;
      const dt = Math.min(0.08, (ts - lastTs) / 1000);
      lastTs = ts;

      simTime = Math.min(model.durationSec, simTime + dt * speedMult);
      const state = model.getFrameState(simTime);
      renderer.render(state, dt);

      // HUD更新
      const p = state.player;
      hudRank.textContent = `${p.rank}位 / ${p.totalRunners}`;
      hudRemaining.textContent = p.remainingM >= 1000
        ? `${(p.remainingM / 1000).toFixed(2)} km`
        : `${Math.round(p.remainingM)} m`;
      hudPace.textContent = formatPace(p.paceSecPerKm);

      const aheadStr = p.aheadGapSec === null ? '先頭' : `前+${p.aheadGapSec.toFixed(1)}s`;
      const behindStr = p.behindGapSec === null ? '最後尾' : `後-${p.behindGapSec.toFixed(1)}s`;
      hudGaps.textContent = `${aheadStr} / ${behindStr}`;
      hudProg.style.width = `${(state.progress * 100).toFixed(1)}%`;

      if (hudGrade) {
        if (state.hasMountainProfile) {
          const g = state.gradePercent;
          const absG = Math.abs(g).toFixed(1);
          hudGrade.classList.remove('hidden', 'is-uphill', 'is-downhill', 'is-steep');
          if (g > 0.3) {
            hudGrade.textContent = g >= 8.5 ? `⛰ 激坂 +${absG}%` : `⛰ 上り +${absG}%`;
            hudGrade.classList.add('is-uphill');
            if (g >= 8.5) hudGrade.classList.add('is-steep');
          } else if (g < -0.3) {
            hudGrade.textContent = g <= -8.5 ? `💨 激下り -${absG}%` : `💨 下り -${absG}%`;
            hudGrade.classList.add('is-downhill');
            if (g <= -8.5) hudGrade.classList.add('is-steep');
          } else {
            hudGrade.textContent = '⛰ 最高地点 0.0%';
          }
        } else {
          hudGrade.classList.add('hidden');
        }
      }

      if (p.activeAbility) {
        hudAbility.textContent = `⚡ ${p.activeAbility.name} 発動！`;
        hudAbility.classList.remove('hidden');
      } else {
        hudAbility.classList.add('hidden');
      }

      if (p.overtakeBanner) {
        hudOvertake.textContent = p.overtakeBanner;
        hudOvertake.classList.remove('hidden');
      } else {
        hudOvertake.classList.add('hidden');
      }

      if (state.finished) {
        const posLabel = raceResult.course.sectionNumber === 1
          ? `区間${raceResult.rank}位`
          : `通過${state.endRank}位（区間${raceResult.rank}位）`;
        hudAbility.textContent = `🏁 FINISH! ${posLabel}・${F.formatTime(raceResult.run.finalTimeSec)}`;
        hudAbility.classList.remove('hidden');
        finishTimer = setTimeout(cleanupAndFinish, 900);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }

  // 大会・記録会結果モーダル
  function openRaceResultModal(result, onContinue, onReplay) {
    const course = result.course;
    const tags = F.formatCourseTags(course.tags).join(' / ');

    let bodyHtml = '';
    if (!result.selected) {
      bodyHtml = `
        <div class="result-hero not-selected">
          <div style="font-size:13px;color:#cbd5e1">メンバー選考結果</div>
          <div class="result-rank" style="color:#f87171;margin:6px 0">代表落選</div>
          <div style="font-size:12px;color:#e2e8f0">${F.escapeHtml(result.selection?.reason || '')}</div>
        </div>
        ${result.teamResult ? `<div class="modal-banner">${F.escapeHtml(result.teamResult.summary)}</div>` : ''}
        <div class="detail-box">獲得EXP：+${result.expGain}</div>
      `;
    } else {
      const r = result.run;
      const abHtml = r.triggeredAbilities.length
        ? r.triggeredAbilities.map((a) => {
            const cls = a.category === 'special' ? 'special' : a.category === 'talent' ? 'talent' : '';
            const prefix = a.category === 'talent' ? '🌟' : '';
            const label = a.labelOverride
              ? `${prefix}${F.escapeHtml(a.labelOverride)}`
              : `${prefix}${F.escapeHtml(a.name)} (-${a.bonusSec}s)`;
            return `<span class="ab-chip ${cls}">${label}</span>`;
          }).join('')
        : '<span style="color:#6e85a3">発動した特殊能力なし</span>';

      const moodLine = r.moodPercent !== null && r.moodPercent !== undefined
        ? `<div><strong>🎲 気分屋：</strong>本日の実力発揮率 <strong style="color:${r.moodPercent >= 100 ? '#86efac' : '#fca5a5'}">${r.moodPercent}%</strong></div>`
        : '';

      const unlockHtml = (result.newSpecialAbilities || []).map((u) => `
        <div class="special-unlock-box">
          <div class="special-unlock-title">✨ 伝説の条件達成・上位特殊能力獲得 ✨</div>
          <div class="special-unlock-name">【${F.escapeHtml(u.ability.name)}】</div>
          <div style="font-size:12px;color:#fef3c7">${F.escapeHtml(u.reason)}</div>
        </div>
      `).join('');

      const ekidenDrama = course.isEkiden && course.sectionNumber > 1
        ? `<div>中継時：${result.handoffRank}位（先頭と${F.formatDurationJp(result.handoffGapSec)}差）→ 通過時：${result.finishTeamPos}位${result.overtookToFirst ? ' 🔥先頭奪取!' : ''}</div>`
        : '';

      const raceStatStr = result.raceStatDeltas
        ? window.HAKONE_DATA.STAT_META
            .filter((m) => result.raceStatDeltas[m.key] > 0)
            .map((m) => `${m.short}+${result.raceStatDeltas[m.key].toFixed(1)}`)
            .join(' / ')
        : '';

      bodyHtml = `
        <div class="result-hero">
          <div style="font-size:12px;color:#bae6fd">${result.selection ? '代表入り・出走完了' : '記録会完走'}</div>
          <div class="result-time">${F.formatTime(r.finalTimeSec)}</div>
          <div class="result-rank">
            ${course.isEkiden ? `区間 ${result.rank}位` : `${result.rank}位`} / ${result.totalRunners}名
            ${result.rank === 1 ? (course.isEkiden ? ' 🏅区間賞!' : ' 🥇優勝!') : ''}
            ${result.isSectionRecord ? ' 🔥区間新記録!' : ''}
          </div>
          ${result.pb?.updated ? `<div style="margin-top:6px;color:#86efac;font-weight:800;font-size:13px">🎉 自己ベスト更新！${result.pb.prevSec ? `（前PB: ${F.formatTime(result.pb.prevSec)}）` : ''}</div>` : ''}
        </div>

        ${unlockHtml}
        ${result.teamResult ? `<div class="modal-banner">🏁 ${F.escapeHtml(result.teamResult.summary)}</div>` : ''}

        <div class="detail-box">
          <div><strong>コース特性：</strong>${F.escapeHtml(course.name)}（${course.distanceKm}km / ${tags || '標準'}）</div>
          ${ekidenDrama}
          ${moodLine}
          <div><strong>タイム内訳：</strong>基準 ${F.formatTime(r.baseTimeSec)} − 実力 ${r.statReductionSec}秒 − 能力 ${r.abilityBonusSec}秒 ＋ 疲労 ${r.fatiguePenaltySec}秒 ＋ 展開 ${r.varianceSec >= 0 ? '+' : ''}${r.varianceSec}秒</div>
          <div><strong>報酬：</strong>EXP +${result.expGain} ／ 疲労 +${result.fatigueDelta}${raceStatStr ? `<br><strong>実戦成長：</strong><span style="color:#86efac">${raceStatStr}</span>` : ''}</div>
          <div style="margin-top:6px"><strong>発動した特殊能力：</strong><div class="abilities-strip" style="margin-top:4px">${abHtml}</div></div>
        </div>
      `;
    }

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">🏁 ${F.escapeHtml(result.eventTitle)}</h3>
      </div>
      ${bodyHtml}
      <div class="list-stack">
        ${onReplay ? `<button id="btn-race-replay" class="btn btn-secondary btn-lg">🎬 レース映像をもう一度見る</button>` : ''}
        <button id="btn-race-next" class="btn btn-primary btn-lg">次へ進む</button>
      </div>
    `);

    if (onReplay && $('btn-race-replay')) {
      $('btn-race-replay').onclick = () => {
        closeModal();
        onReplay();
      };
    }
    $('btn-race-next').onclick = () => {
      closeModal();
      onContinue();
    };
  }

  // イベントモーダル（選択肢 → 結果表示）
  function openEventModal(event, onSelectChoice, onDone) {
    const tagLabel = event.scenarioId === 'common' ? '共通イベント' : 'ストーリーイベント';

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">📖 ${F.escapeHtml(event.title)}</h3>
        <span class="pill">${tagLabel}</span>
      </div>
      <div class="event-body">${F.escapeHtml(event.text)}</div>
      <div id="event-choices-area" class="list-stack">
        ${event.choices.map((ch, idx) => `
          <button class="menu-card" data-ev-choice="${idx}">
            <span class="menu-card-name">▶ ${F.escapeHtml(ch.label)}</span>
          </button>
        `).join('')}
      </div>
    `);

    document.querySelectorAll('[data-ev-choice]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-ev-choice'));
        const outcome = onSelectChoice(idx);
        const statText = window.HAKONE_DATA.STAT_META
          .filter((m) => outcome.statDeltas[m.key])
          .map((m) => `${m.short}${outcome.statDeltas[m.key] > 0 ? '+' : ''}${outcome.statDeltas[m.key].toFixed(1)}`)
          .join(' / ');

        const effectLines = [
          statText ? `能力変化：${statText}` : null,
          outcome.expGain ? `EXP +${outcome.expGain}` : null,
          outcome.fatigueDelta ? `疲労 ${outcome.fatigueDelta > 0 ? '+' : ''}${outcome.fatigueDelta}` : null,
          outcome.grantedAbility ? `特殊能力【${outcome.grantedAbility.name}】習得！` : null
        ].filter(Boolean).join(' ｜ ');

        openModal(`
          <div class="modal-title-row">
            <h3 class="modal-title">📖 ${F.escapeHtml(event.title)}</h3>
          </div>
          <div class="event-body">${F.escapeHtml(outcome.resultText)}</div>
          ${effectLines ? `<div class="modal-banner">${F.escapeHtml(effectLines)}</div>` : ''}
          <button id="btn-event-done" class="btn btn-primary btn-lg">続ける</button>
        `);
        $('btn-event-done').onclick = () => {
          closeModal();
          onDone();
        };
      };
    });
  }

  // 怪我発生アラートモーダル
  function openInjuryAlertModal(trainResult, onClose) {
    const statText = window.HAKONE_DATA.STAT_META
      .filter((m) => trainResult.statDeltas[m.key] < 0)
      .map((m) => `${m.short}${trainResult.statDeltas[m.key].toFixed(1)}`)
      .join(' / ');

    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">🩹 ${trainResult.severity === 'severe' ? '重症発生…！' : '軽症発生'}</h3>
      </div>
      <div class="event-body">${F.escapeHtml(trainResult.summary)}</div>
      <div class="detail-box">
        <div><strong>離脱期間：</strong>${trainResult.injuryWeeks}週間（自動休養）</div>
        <div><strong>能力低下：</strong>${statText || 'なし'}</div>
      </div>
      <button id="btn-inj-ok" class="btn btn-primary btn-lg">確認</button>
    `);
    $('btn-inj-ok').onclick = () => {
      closeModal();
      onClose();
    };
  }

  // 4年間育成完了モーダル
  function openCareerCompleteModal(runner, onGoRoster, onGoTitle) {
    const abChips = runner.abilities.length
      ? runner.abilities.map((id) => renderAbilityChip(window.HAKONE_DATA.ABILITY_MAP[id])).join('')
      : '<span style="color:#6e85a3">なし</span>';

    const highlights = runner.careerHighlights.length
      ? runner.careerHighlights.slice(-6).map((h) => `<li>${F.escapeHtml(h)}</li>`).join('')
      : '<li>大学4年間を走り抜いた！</li>';

    const gType = (window.HAKONE_DATA.GROWTH_TYPE_MAP || {})[runner.growthType] || { name: '普通', color: '#38bdf8' };
    openModal(`
      <div class="result-hero">
        <div style="font-size:12px;color:#fde68a;font-weight:800">🎓 4年間の大学陸上 育成完了！</div>
        <div style="font-size:24px;font-weight:900;margin:6px 0">${F.escapeHtml(runner.name)}</div>
        <div style="margin-bottom:4px"><span class="growth-badge" style="color:${gType.color}">成長タイプ：${F.escapeHtml(gType.name)}</span></div>
        <div style="font-size:12px;color:#bae6fd">完成選手としてローカルデータに保存されました</div>
      </div>

      <div class="roster-stats-mini">
        ${window.HAKONE_DATA.STAT_META.map((m) => `
          <div><span>${m.short}</span><strong>${F.formatStatValue(runner.stats[m.key])}</strong></div>
        `).join('')}
      </div>

      <div class="detail-box">
        <div><strong>自己ベスト：</strong>5000m ${F.formatTime(runner.personalBests.m5000)} ／ 10000m ${F.formatTime(runner.personalBests.m10000)} ／ ハーフ ${F.formatTime(runner.personalBests.half)}</div>
        <div style="margin-top:6px"><strong>習得能力：</strong><div class="abilities-strip" style="margin-top:4px">${abChips}</div></div>
        <div style="margin-top:6px"><strong>主な戦績：</strong><ul style="margin:4px 0 0 18px;padding:0">${highlights}</ul></div>
      </div>

      <div class="list-stack">
        <button id="btn-complete-roster" class="btn btn-primary btn-lg">📋 育成済み選手一覧・JSONを見る</button>
        <button id="btn-complete-title" class="btn btn-ghost btn-lg">🏠 タイトル画面へ戻る</button>
      </div>
    `);

    $('btn-complete-roster').onclick = () => { closeModal(); onGoRoster(); };
    $('btn-complete-title').onclick = () => { closeModal(); onGoTitle(); };
  }

  // 3. 育成済み選手一覧画面
  function renderRoster(runners, onViewJson, onDelete) {
    $('roster-order-progress').textContent = `${runners.length} / 10名`;
    const list = $('roster-list');

    if (runners.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          まだ完成した選手はいません。<br>
          「新規育成」から4年1月1週（箱根駅伝）まで育てると、<br>
          ここに保存されJSONデータを確認できます。
        </div>
      `;
      return;
    }

    list.innerHTML = runners.map((r) => {
      const dateStr = r.createdAt ? new Date(r.createdAt).toLocaleDateString('ja-JP') : '';
      const gType = (window.HAKONE_DATA.GROWTH_TYPE_MAP || {})[r.growthType] || { name: '普通', color: '#38bdf8' };
      const abChips = (r.abilities || []).map((id) => renderAbilityChip(window.HAKONE_DATA.ABILITY_MAP[id])).join('');

      return `
        <article class="roster-card">
          <div class="roster-card-head">
            <h3>${F.escapeHtml(r.name)} <span class="growth-badge" style="color:${gType.color}">${F.escapeHtml(gType.name)}</span></h3>
            <span class="roster-date">${dateStr} / ${F.escapeHtml(r.scenarioId)}</span>
          </div>
          <div class="roster-stats-mini">
            ${window.HAKONE_DATA.STAT_META.map((m) => `
              <div><span>${m.short}</span><strong>${F.formatStatValue(r.stats[m.key])}</strong></div>
            `).join('')}
          </div>
          <div style="font-size:11px;color:#9fb3cc">
            PB：5000m ${F.formatTime(r.personalBests?.m5000)} / 10000m ${F.formatTime(r.personalBests?.m10000)} / ハーフ ${F.formatTime(r.personalBests?.half)}
          </div>
          ${abChips ? `<div class="abilities-strip">${abChips}</div>` : ''}
          <div class="roster-card-actions">
            <button class="btn btn-secondary" data-json-id="${r.id}">JSON確認</button>
            <button class="btn btn-danger" data-del-id="${r.id}">削除</button>
          </div>
        </article>
      `;
    }).join('');

    list.querySelectorAll('[data-json-id]').forEach((btn) => {
      btn.onclick = () => {
        const runner = runners.find((r) => r.id === btn.getAttribute('data-json-id'));
        if (runner) onViewJson(runner);
      };
    });

    list.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-del-id');
        if (confirm('この完成選手データを削除しますか？')) {
          onDelete(id);
        }
      };
    });
  }

  function openJsonModal(runner) {
    const jsonStr = JSON.stringify(runner, null, 2);
    openModal(`
      <div class="modal-title-row">
        <h3 class="modal-title">📄 完成選手JSON：${F.escapeHtml(runner.name)}</h3>
        <button id="modal-close-x" class="btn-mini">✕</button>
      </div>
      <pre class="json-viewer">${F.escapeHtml(jsonStr)}</pre>
      <button id="btn-copy-json" class="btn btn-primary btn-lg">JSONをクリップボードにコピー</button>
    `);
    $('modal-close-x').onclick = closeModal;
    $('btn-copy-json').onclick = async () => {
      try {
        await navigator.clipboard.writeText(jsonStr);
        $('btn-copy-json').textContent = 'コピーしました！';
      } catch {
        $('btn-copy-json').textContent = '手動で選択してコピーしてください';
      }
    };
  }

  return {
    showScreen,
    openModal,
    closeModal,
    renderTitle,
    renderTrainingMain,
    openNewGameModal,
    openTrainingModal,
    openMeetModal,
    openAbilitiesModal,
    openKantoICModal,
    openEkidenSectionModal,
    openHakoneSectionModal,
    playHakoneRaceAnimation,
    openRaceResultModal,
    openEventModal,
    openInjuryAlertModal,
    openCareerCompleteModal,
    renderRoster,
    openJsonModal
  };
})();

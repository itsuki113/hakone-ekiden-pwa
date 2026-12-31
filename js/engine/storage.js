// localStorage 永続化・セーブデータ生成エンジン
window.HAKONE_ENGINE = window.HAKONE_ENGINE || {};

window.HAKONE_ENGINE.Storage = (() => {
  const KEYS = {
    CURRENT_SAVE: 'hakone_mvp_currentSave',
    COMPLETED_RUNNERS: 'hakone_mvp_completedRunners'
  };

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function randRange1(min, max) {
    return round1(min + Math.random() * (max - min));
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function createEmptySeasonRecords(year) {
    return {
      year,
      izumo: { wonSectionPrize: false, isSectionRecord: false, wonSectionNumber: null },
      allJapan: { wonSectionPrize: false, isSectionRecord: false, wonSectionNumber: null },
      hakone: { wonSectionPrize: false, isSectionRecord: false, wonSectionNumber: null }
    };
  }

  function rollInitialTalent() {
    const rate = typeof window.HAKONE_DATA.TALENT_RATE === 'number' ? window.HAKONE_DATA.TALENT_RATE : 0.10;
    const ids = window.HAKONE_DATA.TALENT_IDS || [];
    if (ids.length === 0 || Math.random() >= rate) return null;
    return ids[Math.floor(Math.random() * ids.length)];
  }

  function createNewSave({ name, scenarioId = 'scenario_01' }) {
    const scenario = (window.HAKONE_DATA.SCENARIO_MAP && window.HAKONE_DATA.SCENARIO_MAP[scenarioId])
      || (window.HAKONE_DATA.SCENARIOS || []).find((s) => s.id === scenarioId)
      || window.HAKONE_DATA.SCENARIOS[0];
    const seeds = {
      hakone: Boolean(scenario?.initialSeeds?.hakone),
      allJapan: Boolean(scenario?.initialSeeds?.allJapan)
    };

    // 成長タイプは常に完全ランダムで決定（プレイヤー選択不可）
    const resolvedGrowth = window.HAKONE_DATA.pickRandomGrowthType
      ? window.HAKONE_DATA.pickRandomGrowthType()
      : { id: 'normal', name: '普通', initialStatRange: [22, 29] };
    const [minInit, maxInit] = resolvedGrowth.initialStatRange || [22, 29];

    // 入部時10%の確率で才能3種（山登り〇・山下り〇・スターター〇）のうち1つのみ付与
    const initialTalentId = rollInitialTalent();
    const initialAbilities = initialTalentId ? [initialTalentId] : [];
    const talentObj = initialTalentId ? (window.HAKONE_DATA.ABILITY_MAP || {})[initialTalentId] : null;
    const talentNote = talentObj ? ` 🌟生まれ持った才能【${talentObj.name}】を秘めている！` : '';

    const save = {
      id: generateId('runner'),
      name: (name || '箱根 太郎').trim() || '箱根 太郎',
      scenarioId: scenario.id,
      growthType: resolvedGrowth.id,
      createdAt: new Date().toISOString(),
      stats: {
        speed: randRange1(minInit, maxInit),
        stamina: randRange1(minInit, maxInit),
        speedEndurance: randRange1(minInit, maxInit),
        physical: randRange1(Math.max(12, minInit - 1), Math.max(16, maxInit - 1)),
        raceIQ: randRange1(Math.max(12, minInit - 1), Math.max(16, maxInit - 1))
      },
      abilities: initialAbilities,
      personalBests: {
        m5000: null,
        m10000: null,
        half: null
      },
      careerHighlights: talentObj ? [`入部時 才能【${talentObj.name}】を確認`] : [],
      turn: { year: 1, month: 4, week: 1 },
      fatigue: 0,
      injuryWeeks: 0,
      exp: 10,
      seeds,
      qualified: {
        allJapan: seeds.allJapan,
        hakone: seeds.hakone
      },
      recentRecords: [],
      seasonRecords: createEmptySeasonRecords(1),
      hakoneSectionWinStreak: {},
      hakoneWonSections: [],
      hakoneCareerHistory: {
        appearances: [],
        sectionPrizeYears: []
      },
      triggeredEvents: [],
      preferredHakoneSection: null,
      lastLog: `【${scenario.schoolTier || scenario.name}】へ入部！（成長タイプ：${resolvedGrowth.name}）${talentNote}`
    };

    saveCurrentSave(save);
    return save;
  }

  function loadCurrentSave() {
    try {
      const raw = localStorage.getItem(KEYS.CURRENT_SAVE);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      console.error('Failed to load currentSave:', e);
      return null;
    }
  }

  function saveCurrentSave(save) {
    try {
      localStorage.setItem(KEYS.CURRENT_SAVE, JSON.stringify(save));
    } catch (e) {
      console.error('Failed to save currentSave:', e);
    }
  }

  function clearCurrentSave() {
    localStorage.removeItem(KEYS.CURRENT_SAVE);
  }

  function loadCompletedRunners() {
    try {
      const raw = localStorage.getItem(KEYS.COMPLETED_RUNNERS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error('Failed to load completedRunners:', e);
      return [];
    }
  }

  function saveCompletedRunners(list) {
    try {
      localStorage.setItem(KEYS.COMPLETED_RUNNERS, JSON.stringify(list));
    } catch (e) {
      console.error('Failed to save completedRunners:', e);
    }
  }

  function finalizeRunner(save) {
    const completed = {
      id: save.id,
      name: save.name,
      scenarioId: save.scenarioId,
      growthType: save.growthType || 'normal',
      createdAt: new Date().toISOString(),
      stats: {
        speed: round1(save.stats.speed),
        stamina: round1(save.stats.stamina),
        speedEndurance: round1(save.stats.speedEndurance),
        physical: round1(save.stats.physical),
        raceIQ: round1(save.stats.raceIQ)
      },
      abilities: [...save.abilities],
      personalBests: {
        m5000: save.personalBests.m5000,
        m10000: save.personalBests.m10000,
        half: save.personalBests.half
      },
      careerHighlights: [...save.careerHighlights]
    };

    const runners = loadCompletedRunners();
    runners.unshift(completed);
    saveCompletedRunners(runners);
    clearCurrentSave();
    return completed;
  }

  function deleteCompletedRunner(id) {
    const runners = loadCompletedRunners().filter((r) => r.id !== id);
    saveCompletedRunners(runners);
    return runners;
  }

  return {
    KEYS,
    createEmptySeasonRecords,
    createNewSave,
    loadCurrentSave,
    saveCurrentSave,
    clearCurrentSave,
    loadCompletedRunners,
    finalizeRunner,
    deleteCompletedRunner
  };
})();

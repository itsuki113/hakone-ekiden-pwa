// 練習・夏合宿補正・疲労/怪我率・怪我発生ロジック
window.HAKONE_ENGINE = window.HAKONE_ENGINE || {};

window.HAKONE_ENGINE.Training = (() => {
  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function randRange1(min, max) {
    return round1(min + Math.random() * (max - min));
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // 疲労度に応じた怪我率（%）
  // 0-39: 0% / 40-59: 5-15% / 60-79: 25-45% / 80-100: 60-85%
  function getInjuryRiskPercent(fatigue) {
    const f = clamp(fatigue, 0, 100);
    if (f <= 39) return 0;
    if (f <= 59) return Math.round(5 + ((f - 40) / 19) * 10);
    if (f <= 79) return Math.round(25 + ((f - 60) / 19) * 20);
    return Math.round(60 + ((f - 80) / 20) * 25);
  }

  // 疲労度に応じたレースタイムペナルティ倍率
  function getFatigueRacePenaltyRate(fatigue) {
    const f = clamp(fatigue, 0, 100);
    if (f <= 39) return 0;
    if (f <= 59) return 0.005;
    if (f <= 79) return 0.015;
    return 0.030;
  }

  function getFatigueLevelLabel(fatigue) {
    if (fatigue <= 39) return { label: '良好', tone: 'good' };
    if (fatigue <= 59) return { label: '注意', tone: 'warn' };
    if (fatigue <= 79) return { label: '危険', tone: 'danger' };
    return { label: '限界', tone: 'critical' };
  }

  function getTrainingById(id) {
    return window.HAKONE_DATA.TRAININGS.find((t) => t.id === id);
  }

  function getScenarioInfo(save) {
    const map = window.HAKONE_DATA.SCENARIO_MAP || {};
    return map[save?.scenarioId] || (window.HAKONE_DATA.SCENARIOS && window.HAKONE_DATA.SCENARIOS[0]) || {
      id: 'scenario_01',
      schoolTier: '箱根常連校',
      trainingStatMultiplier: 1.0,
      raceStatMultiplier: 1.0,
      raceExpMultiplier: 1.0,
      selectionBorderOffset: 0,
      teamBaseRank: { allJapanQual: 6, hakoneQual: 7, allJapan: 10, hakone: 11 }
    };
  }

  function getGrowthInfo(save) {
    const map = window.HAKONE_DATA.GROWTH_TYPE_MAP || {};
    const g = map[save?.growthType] || map.normal || {
      id: 'normal',
      name: '普通',
      yearMultipliers: { 1: 1, 2: 1, 3: 1, 4: 1 },
      color: '#38bdf8'
    };
    const year = save?.turn?.year || 1;
    const multiplier = (g.yearMultipliers && g.yearMultipliers[year]) || 1.0;
    const scenario = getScenarioInfo(save);
    const scenarioTrainMult = scenario.trainingStatMultiplier || 1.0;
    return { type: g, multiplier, scenario, scenarioTrainMult };
  }

  function previewTraining(training, isSummerCamp, growthMultiplier = 1.0, scenarioTrainMult = 1.0) {
    const mod = window.HAKONE_DATA.SUMMER_CAMP_MODIFIERS;
    const statMult = (isSummerCamp ? mod.statMultiplier : 1) * growthMultiplier * scenarioTrainMult;
    const fatDelta = (isSummerCamp && training.fatigueDelta > 0)
      ? Math.round(training.fatigueDelta * mod.fatigueIncreaseMultiplier)
      : training.fatigueDelta;

    const gains = {};
    Object.entries(training.statGains).forEach(([k, v]) => {
      if (Array.isArray(v)) {
        gains[k] = [round1(v[0] * statMult), round1(v[1] * statMult)];
      } else {
        gains[k] = round1(v * statMult);
      }
    });

    return { fatigueDelta: fatDelta, expGain: training.expGain, statGains: gains, growthMultiplier, scenarioTrainMult };
  }

  function executeTraining(save, trainingId, isSummerCamp) {
    const training = getTrainingById(trainingId);
    if (!training) throw new Error(`Unknown training: ${trainingId}`);

    const { multiplier: growthMult, scenarioTrainMult } = getGrowthInfo(save);
    const preview = previewTraining(training, isSummerCamp, growthMult, scenarioTrainMult);
    const risk = preview.fatigueDelta > 0 ? getInjuryRiskPercent(save.fatigue) : 0;

    // 怪我判定（疲労が増えるメニューのみ判定）
    if (risk > 0 && Math.random() * 100 < risk) {
      const isSevere = Math.random() >= 0.70; // 軽症70%, 重症30%
      const statDeltas = {};

      if (isSevere) {
        const weeks = randInt(3, 4);
        save.injuryWeeks = weeks;
        save.fatigue = clamp(save.fatigue - 20, 0, 100);
        Object.keys(save.stats).forEach((k) => {
          const loss = -randRange1(1.5, 2.5);
          const before = save.stats[k];
          save.stats[k] = round1(clamp(before + loss, 0, 100));
          statDeltas[k] = round1(save.stats[k] - before);
        });

        const summary = `【重症発生】${training.name}中に故障…！全治${weeks}週（大会選考自動落選・全能力低下）`;
        save.lastLog = summary;
        return {
          injured: true,
          severity: 'severe',
          injuryWeeks: weeks,
          trainingName: training.name,
          statDeltas,
          expGain: 0,
          fatigueDelta: -20,
          summary
        };
      } else {
        const weeks = randInt(1, 2);
        save.injuryWeeks = weeks;
        save.fatigue = clamp(save.fatigue - 25, 0, 100);
        Object.keys(save.stats).forEach((k) => {
          if (k === 'physical') {
            statDeltas[k] = 0;
            return;
          }
          const loss = -randRange1(0.5, 1.0);
          const before = save.stats[k];
          save.stats[k] = round1(clamp(before + loss, 0, 100));
          statDeltas[k] = round1(save.stats[k] - before);
        });

        const summary = `【軽症発生】${training.name}中に軽い違和感。${weeks}週間の療養が必要（疲労-25・一部能力低下）`;
        save.lastLog = summary;
        return {
          injured: true,
          severity: 'mild',
          injuryWeeks: weeks,
          trainingName: training.name,
          statDeltas,
          expGain: 0,
          fatigueDelta: -25,
          summary
        };
      }
    }

    // 通常成功
    const statDeltas = {};
    Object.entries(preview.statGains).forEach(([k, val]) => {
      const gain = Array.isArray(val) ? randRange1(val[0], val[1]) : val;
      const before = save.stats[k];
      save.stats[k] = round1(clamp(before + gain, 0, 100));
      statDeltas[k] = round1(save.stats[k] - before);
    });

    const prevFatigue = save.fatigue;
    save.fatigue = clamp(save.fatigue + preview.fatigueDelta, 0, 100);
    const actualFatigueDelta = save.fatigue - prevFatigue;
    save.exp += preview.expGain;

    const gainTexts = window.HAKONE_DATA.STAT_META
      .filter((m) => statDeltas[m.key] > 0)
      .map((m) => `${m.short}+${statDeltas[m.key].toFixed(1)}`);

    const campTag = isSummerCamp && training.category === 'training' ? '【夏合宿】' : '';
    const summary = `${campTag}${training.name}を実施！${gainTexts.length ? ` ${gainTexts.join(' / ')}` : ''} / EXP+${preview.expGain} / 疲労${actualFatigueDelta >= 0 ? '+' : ''}${actualFatigueDelta}`;
    save.lastLog = summary;

    return {
      injured: false,
      trainingName: training.name,
      isSummerCamp,
      statDeltas,
      expGain: preview.expGain,
      fatigueDelta: actualFatigueDelta,
      summary
    };
  }

  function executeInjuryRecoveryTurn(save) {
    save.injuryWeeks = Math.max(0, save.injuryWeeks - 1);
    const prevFatigue = save.fatigue;
    save.fatigue = clamp(save.fatigue - 22, 0, 100);
    const fatigueDelta = save.fatigue - prevFatigue;
    save.exp += 1;

    const recovered = save.injuryWeeks === 0;
    const summary = recovered
      ? `怪我の治療が完了！来週から練習に復帰できる。（疲労${fatigueDelta} / EXP+1）`
      : `怪我療養（自動休養）。復帰まであと${save.injuryWeeks}週。（疲労${fatigueDelta} / EXP+1）`;
    save.lastLog = summary;

    return {
      recovered,
      remainingWeeks: save.injuryWeeks,
      fatigueDelta,
      expGain: 1,
      summary
    };
  }

  return {
    round1,
    clamp,
    getInjuryRiskPercent,
    getFatigueRacePenaltyRate,
    getFatigueLevelLabel,
    getTrainingById,
    getScenarioInfo,
    getGrowthInfo,
    previewTraining,
    executeTraining,
    executeInjuryRecoveryTurn
  };
})();

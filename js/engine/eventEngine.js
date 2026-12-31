// イベント抽選・条件判定・選択肢適用エンジン
window.HAKONE_ENGINE = window.HAKONE_ENGINE || {};

window.HAKONE_ENGINE.Event = (() => {
  const { round1, clamp } = window.HAKONE_ENGINE.Training;

  function matchesConditions(event, save) {
    if (event.once && save.triggeredEvents.includes(event.id)) return false;
    if (event.scenarioId !== 'common' && event.scenarioId !== save.scenarioId) return false;

    const c = event.conditions || {};
    if (c.minYear && save.turn.year < c.minYear) return false;
    if (c.maxYear && save.turn.year > c.maxYear) return false;
    if (Array.isArray(c.months) && c.months.length > 0 && !c.months.includes(save.turn.month)) {
      return false;
    }
    if (c.requiresInjury === true && save.injuryWeeks <= 0) return false;
    if (c.requiresInjury === false && save.injuryWeeks > 0) return false;
    if (typeof c.minFatigue === 'number' && save.fatigue < c.minFatigue) return false;

    return true;
  }

  function getIntroEvent(save) {
    return window.HAKONE_DATA.EVENTS.find(
      (ev) => ev.type === 'fixed_intro'
        && ev.scenarioId === save.scenarioId
        && !save.triggeredEvents.includes(ev.id)
    ) || null;
  }

  function rollRandomEvent(save, probability = 0.20) {
    if (Math.random() > probability) return null;

    const candidates = window.HAKONE_DATA.EVENTS.filter(
      (ev) => ev.type === 'random' && matchesConditions(ev, save)
    );
    if (candidates.length === 0) return null;

    const totalWeight = candidates.reduce((sum, ev) => sum + (ev.weight || 10), 0);
    let r = Math.random() * totalWeight;
    for (const ev of candidates) {
      r -= (ev.weight || 10);
      if (r <= 0) return ev;
    }
    return candidates[candidates.length - 1];
  }

  function applyChoice(save, event, choiceIndex) {
    const choice = event.choices[choiceIndex];
    if (!choice) throw new Error('Invalid choice index');

    if (event.once && !save.triggeredEvents.includes(event.id)) {
      save.triggeredEvents.push(event.id);
    }

    const eff = choice.effects || {};
    const statDeltas = {};

    const { multiplier: growthMult } = window.HAKONE_ENGINE.Training.getGrowthInfo(save);
    if (eff.stats) {
      Object.entries(eff.stats).forEach(([k, delta]) => {
        if (typeof save.stats[k] !== 'number') return;
        const scaled = delta > 0 ? round1(delta * growthMult) : delta;
        const before = save.stats[k];
        save.stats[k] = round1(clamp(before + scaled, 0, 100));
        statDeltas[k] = round1(save.stats[k] - before);
      });
    }

    // EXP総量バランス調整（イベント報酬は×0.25）
    let expGain = eff.exp ? Math.max(1, Math.round(eff.exp * 0.25)) : 0;
    const prevFatigue = save.fatigue;
    if (typeof eff.fatigue === 'number') {
      save.fatigue = clamp(save.fatigue + eff.fatigue, 0, 100);
    }
    const fatigueDelta = save.fatigue - prevFatigue;

    let grantedAbility = null;
    let duplicateAbilityConverted = null;

    if (eff.grantAbility) {
      const ab = window.HAKONE_DATA.ABILITY_MAP[eff.grantAbility];
      if (ab) {
        if (save.abilities.includes(ab.id)) {
          // 既に取得済みの特殊能力は自動で EXP +25 に変換
          expGain += 25;
          duplicateAbilityConverted = ab;
        } else {
          save.abilities.push(ab.id);
          grantedAbility = ab;
        }
      }
    }

    save.exp += expGain;

    let resultText = choice.resultText || 'イベントが完了した。';
    if (duplicateAbilityConverted) {
      resultText += `\n（※【${duplicateAbilityConverted.name}】は習得済みのため、自動で EXP +25 に変換されました！）`;
    }

    save.lastLog = `イベント「${event.title}」完了`;

    return {
      resultText,
      statDeltas,
      expGain,
      fatigueDelta,
      grantedAbility,
      duplicateAbilityConverted
    };
  }

  // 通常特殊能力のEXP購入
  function purchaseAbility(save, abilityId) {
    const ab = window.HAKONE_DATA.ABILITY_MAP[abilityId];
    if (!ab || ab.category !== 'normal') {
      return { ok: false, message: '購入できない能力です。' };
    }
    if (save.abilities.includes(ab.id)) {
      return { ok: false, message: 'すでに習得済みです。' };
    }
    if (save.exp < ab.costExp) {
      return { ok: false, message: `経験値が不足しています（必要: ${ab.costExp} EXP）` };
    }

    save.exp -= ab.costExp;
    save.abilities.push(ab.id);
    save.lastLog = `特殊能力【${ab.name}】を習得！（-${ab.costExp} EXP）`;
    return { ok: true, ability: ab };
  }

  return {
    getIntroEvent,
    rollRandomEvent,
    applyChoice,
    purchaseAbility
  };
})();

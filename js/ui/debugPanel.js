// MVP検証用 開閉式デバッグパネル
window.HAKONE_UI = window.HAKONE_UI || {};

window.HAKONE_UI.DebugPanel = (() => {
  const { round1, clamp } = window.HAKONE_ENGINE.Training;

  function init(getSave, onMutated, onForceEvent) {
    const panel = document.getElementById('debug-panel');
    const btnToggle = document.getElementById('btn-debug-toggle');
    const btnClose = document.getElementById('btn-debug-close');

    btnToggle.onclick = () => panel.classList.toggle('hidden');
    btnClose.onclick = () => panel.classList.add('hidden');

    panel.querySelectorAll('[data-debug]').forEach((btn) => {
      btn.onclick = () => {
        const save = getSave();
        if (!save) return;
        const action = btn.getAttribute('data-debug');
        const Cal = window.HAKONE_ENGINE.Calendar;

        if (action === 'skip4') {
          for (let i = 0; i < 4; i++) {
            if (Cal.isFinalTurn(save.turn)) break;
            Cal.advanceTurn(save);
          }
          save.lastLog = '【DEBUG】+4週スキップしました。';
          onMutated();
        } else if (action === 'resetFatigue') {
          save.fatigue = 0;
          save.lastLog = '【DEBUG】疲労を 0 にリセットしました。';
          onMutated();
        } else if (action === 'addExp200') {
          save.exp += 200;
          save.lastLog = '【DEBUG】経験値を +200 付与しました。';
          onMutated();
        } else if (action === 'boostStats') {
          Object.keys(save.stats).forEach((k) => {
            save.stats[k] = round1(clamp(save.stats[k] + 10, 0, 100));
          });
          save.lastLog = '【DEBUG】全ステータスを +10 強化しました。';
          onMutated();
        } else if (action === 'healInjury') {
          save.injuryWeeks = 0;
          save.lastLog = '【DEBUG】怪我離脱を解除しました。';
          onMutated();
        } else if (action === 'toggleSeeds') {
          const next = !save.seeds.hakone;
          save.seeds.hakone = next;
          save.seeds.allJapan = next;
          save.qualified.hakone = next;
          save.qualified.allJapan = next;
          save.lastLog = `【DEBUG】箱根・全日本シード権を「${next ? '有' : '無'}」に切替ました。`;
          onMutated();
        } else if (action === 'jumpDec2') {
          save.turn = { year: save.turn.year, month: 12, week: 2 };
          save.qualified.hakone = true;
          save.lastLog = '【DEBUG】12月2週（箱根希望区間選択直前・箱根出場権付与）へジャンプしました。';
          onMutated();
        } else if (action === 'jumpFinal') {
          save.turn = { year: 4, month: 12, week: 4 };
          save.qualified.hakone = true;
          save.seeds.hakone = true;
          save.lastLog = '【DEBUG】4年12月4週（最後の箱根駅伝直前）へジャンプしました。';
          onMutated();
        } else if (action === 'triggerEvent') {
          panel.classList.add('hidden');
          onForceEvent();
        }
      };
    });
  }

  return { init };
})();

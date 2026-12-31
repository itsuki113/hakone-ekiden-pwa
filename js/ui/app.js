// アプリメインコントローラ・状態遷移・Service Worker登録
(() => {
  const Storage = window.HAKONE_ENGINE.Storage;
  const Cal = window.HAKONE_ENGINE.Calendar;
  const Tr = window.HAKONE_ENGINE.Training;
  const Race = window.HAKONE_ENGINE.Race;
  const Ev = window.HAKONE_ENGINE.Event;
  const Screens = window.HAKONE_UI.Screens;

  let currentSave = Storage.loadCurrentSave();

  function refreshTitle() {
    currentSave = Storage.loadCurrentSave();
    Screens.renderTitle(currentSave, Storage.loadCompletedRunners());
    Screens.showScreen('screen-title');
  }

  function refreshRoster() {
    const runners = Storage.loadCompletedRunners();
    Screens.renderRoster(
      runners,
      (runner) => Screens.openJsonModal(runner),
      (id) => {
        Storage.deleteCompletedRunner(id);
        refreshRoster();
      }
    );
    Screens.showScreen('screen-roster');
  }

  function refreshTraining() {
    if (!currentSave) {
      refreshTitle();
      return;
    }
    Storage.saveCurrentSave(currentSave);
    Screens.renderTrainingMain(currentSave, {
      onOpenTrainingMenu: () => {
        const schedule = Cal.getWeekSchedule(currentSave);
        Screens.openTrainingModal(currentSave, schedule.isSummerCamp, handleSelectTraining);
      },
      onSelectTraining: handleSelectTraining,
      onInjuryRest: handleInjuryRest,
      onOpenAbilities: handleOpenAbilities,
      onOpenMeetModal: () => Screens.openMeetModal(currentSave, handleRunMeet),
      onRunRace: handleRunScheduledRace
    });
    Screens.showScreen('screen-training');
  }

  // 週のアクション完了後の共通フロー（希望区間選択 → ターン進行 → ランダムイベント）
  function completeWeekAndAdvance({ allowRandomEvent, wasFinalRace = false }) {
    if (!currentSave) return;

    if (wasFinalRace || Cal.isFinalTurn(currentSave.turn)) {
      const completed = Storage.finalizeRunner(currentSave);
      currentSave = null;
      Screens.openCareerCompleteModal(completed, refreshRoster, refreshTitle);
      return;
    }

    const completedTurn = { ...currentSave.turn };

    const proceedAdvance = () => {
      Cal.advanceTurn(currentSave);
      Storage.saveCurrentSave(currentSave);
      refreshTraining();

      // 大会のない通常週の終了後に約20%の確率でランダムイベントを抽選
      if (allowRandomEvent) {
        const ev = Ev.rollRandomEvent(currentSave, 0.20);
        if (ev) {
          Screens.openEventModal(
            ev,
            (choiceIdx) => {
              const out = Ev.applyChoice(currentSave, ev, choiceIdx);
              Storage.saveCurrentSave(currentSave);
              return out;
            },
            () => refreshTraining()
          );
        }
      }
    };

    // 12月2週終了時に箱根出場権があれば希望区間選択を提示
    if (Cal.shouldPromptHakoneSection(currentSave, completedTurn)) {
      Screens.openHakoneSectionModal(currentSave, (sectionNum) => {
        currentSave.preferredHakoneSection = sectionNum;
        currentSave.lastLog = `箱根駅伝の希望区間を【${sectionNum}区】で提出した！`;
        Storage.saveCurrentSave(currentSave);
        proceedAdvance();
      });
    } else {
      proceedAdvance();
    }
  }

  function handleSelectTraining(trainingId) {
    const schedule = Cal.getWeekSchedule(currentSave);
    const result = Tr.executeTraining(currentSave, trainingId, schedule.isSummerCamp);
    Storage.saveCurrentSave(currentSave);

    if (result.injured) {
      refreshTraining();
      Screens.openInjuryAlertModal(result, () => {
        completeWeekAndAdvance({ allowRandomEvent: true });
      });
    } else {
      completeWeekAndAdvance({ allowRandomEvent: true });
    }
  }

  function handleInjuryRest() {
    Tr.executeInjuryRecoveryTurn(currentSave);
    Storage.saveCurrentSave(currentSave);
    completeWeekAndAdvance({ allowRandomEvent: true });
  }

  function handleOpenAbilities() {
    Screens.openAbilitiesModal(currentSave, (abilityId) => {
      const res = Ev.purchaseAbility(currentSave, abilityId);
      if (res.ok) {
        Storage.saveCurrentSave(currentSave);
        refreshTraining();
        handleOpenAbilities();
      }
    });
  }

  function handleRunMeet(courseId) {
    const result = Race.runTrackMeet(currentSave, courseId);
    Storage.saveCurrentSave(currentSave);
    refreshTraining();
    Screens.openRaceResultModal(result, () => {
      completeWeekAndAdvance({ allowRandomEvent: false });
    });
  }

  function handleRunScheduledRace(eventType, options = {}) {
    if (eventType === 'kanto_ic' && !options.distanceId) {
      Screens.openKantoICModal(currentSave, (distanceId) => {
        handleRunScheduledRace('kanto_ic', { ...options, distanceId });
      });
      return;
    }

    if ((eventType === 'izumo' || eventType === 'all_japan') && !options.sectionNumber && currentSave.injuryWeeks === 0) {
      Screens.openEkidenSectionModal(currentSave, eventType, (sectionNumber) => {
        handleRunScheduledRace(eventType, { ...options, sectionNumber });
      });
      return;
    }

    const result = Race.runScheduledRace(currentSave, eventType, options);
    const isFinal = Cal.isFinalTurn(currentSave.turn);
    Storage.saveCurrentSave(currentSave);
    refreshTraining();

    const showResultModal = () => {
      const replayFn = (eventType === 'hakone' && result.selected && result.run)
        ? () => Screens.playHakoneRaceAnimation(result, showResultModal)
        : null;
      Screens.openRaceResultModal(
        result,
        () => completeWeekAndAdvance({ allowRandomEvent: false, wasFinalRace: isFinal }),
        replayFn
      );
    };

    if (eventType === 'hakone' && result.selected && result.run) {
      Screens.playHakoneRaceAnimation(result, showResultModal);
    } else {
      showResultModal();
    }
  }

  function startNewCareer({ name, scenarioId }) {
    currentSave = Storage.createNewSave({ name, scenarioId });
    refreshTraining();

    // 1年4月1週 開始直後の導入イベント
    const intro = Ev.getIntroEvent(currentSave);
    if (intro) {
      Screens.openEventModal(
        intro,
        (choiceIdx) => {
          const out = Ev.applyChoice(currentSave, intro, choiceIdx);
          Storage.saveCurrentSave(currentSave);
          return out;
        },
        () => refreshTraining()
      );
    }
  }

  function bindGlobalEvents() {
    document.getElementById('btn-new-game').onclick = () => {
      if (currentSave && !confirm('進行中のセーブデータを上書きして新規育成を始めますか？')) {
        return;
      }
      Screens.openNewGameModal(startNewCareer);
    };

    document.getElementById('btn-continue-game').onclick = () => {
      currentSave = Storage.loadCurrentSave();
      if (currentSave) refreshTraining();
    };

    document.getElementById('btn-roster').onclick = refreshRoster;
    document.getElementById('btn-roster-back').onclick = refreshTitle;
    document.getElementById('btn-back-title').onclick = () => {
      document.getElementById('debug-panel').classList.add('hidden');
      refreshTitle();
    };

    window.HAKONE_UI.DebugPanel.init(
      () => currentSave,
      () => refreshTraining(),
      () => {
        if (!currentSave) return;
        const ev = Ev.rollRandomEvent(currentSave, 1.0);
        if (ev) {
          Screens.openEventModal(
            ev,
            (choiceIdx) => {
              const out = Ev.applyChoice(currentSave, ev, choiceIdx);
              Storage.saveCurrentSave(currentSave);
              return out;
            },
            () => refreshTraining()
          );
        } else {
          currentSave.lastLog = '【DEBUG】現在条件に合う未消化ランダムイベントがありません。';
          refreshTraining();
        }
      }
    );
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW registration skipped:', err);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindGlobalEvents();
    registerServiceWorker();
    refreshTitle();
  });
})();

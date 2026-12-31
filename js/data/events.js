// シナリオ定義（4校完全実装） & イベントデータ（common / scenario_01〜04 分離設計）
window.HAKONE_DATA = window.HAKONE_DATA || {};

window.HAKONE_DATA.SCENARIOS = [
  {
    id: 'scenario_02',
    schoolTier: '箱根強豪校',
    name: '箱根強豪校｜常勝軍団・王座防衛編',
    subtitle: '学内競争は超激戦。最高の練習環境で頂点へ',
    unlocked: true,
    initialSeeds: { hakone: true, allJapan: true },
    selectionBorderOffset: 18,
    trainingStatMultiplier: 1.07,
    raceStatMultiplier: 0.70,
    raceExpMultiplier: 1.0,
    teamBaseRank: { allJapanQual: 2, hakoneQual: 2, allJapan: 3, hakone: 3 },
    accentColor: '#f59e0b',
    description: '大学駅伝の優勝常連校。試合出場枠は超激戦だが、最高峰の練習環境（練習×1.07）で着実に実力を伸ばせる。'
  },
  {
    id: 'scenario_03',
    schoolTier: 'シード常連校',
    name: 'シード常連校｜堅実育成・上位挑戦編',
    subtitle: 'シードは常連。あと一歩の壁を突き破れ',
    unlocked: true,
    initialSeeds: { hakone: true, allJapan: true },
    selectionBorderOffset: 8,
    trainingStatMultiplier: 1.02,
    raceStatMultiplier: 0.90,
    raceExpMultiplier: 1.0,
    teamBaseRank: { allJapanQual: 4, hakoneQual: 5, allJapan: 7, hakone: 8 },
    accentColor: '#38bdf8',
    description: 'シード権は毎年確保する安定校。上位争いにはまだ一歩届かないが、予選会免除と良好な練習（×1.02）で飛躍を狙う。'
  },
  {
    id: 'scenario_01',
    schoolTier: '箱根常連校',
    name: '箱根常連校｜古豪再建・紺碧の襷編',
    subtitle: '予選会を突破し、悲願のシード権を取り戻せ',
    unlocked: true,
    initialSeeds: { hakone: false, allJapan: false },
    selectionBorderOffset: 0,
    trainingStatMultiplier: 0.96,
    raceStatMultiplier: 1.15,
    raceExpMultiplier: 1.05,
    teamBaseRank: { allJapanQual: 6, hakoneQual: 7, allJapan: 10, hakone: 11 },
    accentColor: '#60a5fa',
    description: '箱根出場は続けるもシードには一歩届かない常連校。練習と実戦（試合成長×1.15）のバランスが良く王道に戦える。'
  },
  {
    id: 'scenario_04',
    schoolTier: '箱根を目指す弱小校',
    name: '箱根を目指す弱小校｜雑草魂・初出場編',
    subtitle: '1年目から即エース！実戦経験で歴史を塗り替えろ',
    unlocked: true,
    initialSeeds: { hakone: false, allJapan: false },
    selectionBorderOffset: -15,
    trainingStatMultiplier: 0.85,
    raceStatMultiplier: 1.85,
    raceExpMultiplier: 1.25,
    teamBaseRank: { allJapanQual: 13, hakoneQual: 14, allJapan: 15, hakone: 16 },
    accentColor: '#22c55e',
    description: '箱根初出場を目指す挑戦校。練習環境は厳しい（×0.85）が1年目から全試合に出やすく、実戦での爆発成長（×1.85）が武器！'
  }
];

window.HAKONE_DATA.SCENARIO_MAP = window.HAKONE_DATA.SCENARIOS.reduce((acc, s) => {
  acc[s.id] = s;
  return acc;
}, {});

window.HAKONE_DATA.EVENTS = [
  // ===== 固定導入イベント（全4シナリオ） =====
  {
    id: 'intro_scenario_01',
    scenarioId: 'scenario_01',
    type: 'fixed_intro',
    rarity: 'common',
    title: '入寮の日、古びた襷',
    text: '桜舞う4月。箱根常連・青藍大学陸上部の門を叩いた。本戦出場は続けているものの、シード権にはあと一歩届かない日々が続いている。監督が静かに語りかける。「お前の4年間で、もう一度シード校へ返り咲くぞ」。',
    once: true,
    conditions: { minYear: 1, maxYear: 1, months: [4], requiresInjury: false, minFatigue: 0 },
    weight: 100,
    choices: [
      {
        label: '「1年目から主力になります！」（スピード重視）',
        effects: { stats: { speed: 2.0, speedEndurance: 1.0 }, exp: 20, fatigue: 0 },
        resultText: '力強い宣言に部内の空気が引き締まった！スピードとスピード持久力が伸びた。'
      },
      {
        label: '「誰よりも距離を踏みます！」（スタミナ重視）',
        effects: { stats: { stamina: 2.0, physical: 1.0 }, exp: 20, fatigue: 0 },
        resultText: '堅実な姿勢に監督が小さく頷いた。スタミナとフィジカルの土台が固まった。'
      },
      {
        label: '「箱根を知り尽くします！」（頭脳派）',
        effects: { stats: { raceIQ: 2.5 }, exp: 35, fatigue: 0 },
        resultText: '過去の箱根データを読み込み始めた。レースIQと経験値を大きく獲得！'
      }
    ]
  },
  {
    id: 'intro_scenario_02',
    scenarioId: 'scenario_02',
    type: 'fixed_intro',
    rarity: 'common',
    title: '常勝軍団の門、激戦のスタートライン',
    text: '全国から高校トップランナーが集う優勝常連・王道大学陸上部へ入部した。トラックには27分台の先輩がずらりと並ぶ。「ここではエントリー16人に入るだけでも戦いだ。だが、食らいつけば日本一が見える」。',
    once: true,
    conditions: { minYear: 1, maxYear: 1, months: [4], requiresInjury: false, minFatigue: 0 },
    weight: 100,
    choices: [
      {
        label: '「Aチームのハイペースに食らいつきます！」',
        effects: { stats: { speed: 1.8, speedEndurance: 1.5 }, exp: 20, fatigue: 6 },
        resultText: '圧倒的なスピードに食らいつき、いきなりトップ基準を体感した！'
      },
      {
        label: '「まずは先輩たちの練習理論を盗みます！」',
        effects: { stats: { raceIQ: 2.0, stamina: 1.2 }, exp: 35, fatigue: 0 },
        resultText: '常勝校のメソッドを吸収し、経験値と戦術眼が大きく伸びた！'
      }
    ]
  },
  {
    id: 'intro_scenario_03',
    scenarioId: 'scenario_03',
    type: 'fixed_intro',
    rarity: 'common',
    title: 'シード常連校・あと一歩の壁を越えて',
    text: '毎年安定してシード権を守り続ける堅実校・東都学院大学へ入部した。部室の壁には過去5年の総合7〜9位の結果表が貼られている。「俺たちはシード校だ。だが今年こそ、表彰台を本気で狙うチームへ変わろう」。',
    once: true,
    conditions: { minYear: 1, maxYear: 1, months: [4], requiresInjury: false, minFatigue: 0 },
    weight: 100,
    choices: [
      {
        label: '「上位校に負けないスタミナを作ります！」',
        effects: { stats: { stamina: 2.0, speedEndurance: 1.2 }, exp: 25, fatigue: 0 },
        resultText: '粘り強いチームカラーにぴったりの土台づくりが始まった！'
      },
      {
        label: '「流れを変える勝負強さを磨きます！」',
        effects: { stats: { speed: 1.5, physical: 1.5 }, exp: 25, fatigue: 0 },
        resultText: '堅実さの中に鋭い武器を宿す決意を固めた！'
      }
    ]
  },
  {
    id: 'intro_scenario_04',
    scenarioId: 'scenario_04',
    type: 'fixed_intro',
    rarity: 'common',
    title: '土のグラウンドから、夢の箱根路へ',
    text: '部員わずか15名、土の400mトラックで練習する無名校・若葉大学陸上部。専任コーチも豪華な寮もないが、全員の目には「箱根初出場」の炎が燃えている。「お前が初日からエースだ。試合に出まくって強くなれ！」。',
    once: true,
    conditions: { minYear: 1, maxYear: 1, months: [4], requiresInjury: false, minFatigue: 0 },
    weight: 100,
    choices: [
      {
        label: '「全レースに出てチームを引っ張ります！」',
        effects: { stats: { stamina: 1.5, physical: 1.5, raceIQ: 1.0 }, exp: 35, fatigue: 0 },
        resultText: 'エースの自覚が芽生えた！仲間たちの士気も最高潮に高まった。'
      },
      {
        label: '「まずは記録会で全国に名前を売ります！」',
        effects: { stats: { speed: 2.0, speedEndurance: 1.5 }, exp: 30, fatigue: 0 },
        resultText: '下剋上の狼煙を上げるべく、スピードに磨きをかける決意を固めた！'
      }
    ]
  },

  // ===== 共通ランダムイベント (common: 8件) =====
  {
    id: 'common_shoes_fitting',
    scenarioId: 'common',
    type: 'random',
    rarity: 'common',
    title: '新作カーボンシューズの試し履き',
    text: 'メーカーの担当者が寮を訪れ、最新の厚底レーシングシューズの試走会が開かれた。反発力は凄まじいが、使いこなすには脚づくりも必要らしい。',
    once: false,
    conditions: { minYear: 1, maxYear: 4, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 15,
    choices: [
      {
        label: 'トラックで全力疾走を試す',
        effects: { stats: { speed: 1.5, speedEndurance: 0.8 }, exp: 15, fatigue: 8 },
        resultText: '反発に乗る感覚を掴んだ！少し疲れたが大きな手応えを得た。'
      },
      {
        label: '接地感覚をじっくり研究する',
        effects: { stats: { raceIQ: 1.2, physical: 0.8 }, exp: 20, fatigue: 2 },
        resultText: 'シューズの特性と自分のフォームの相性を深く理解した。'
      }
    ]
  },
  {
    id: 'common_hill_dash',
    scenarioId: 'common',
    type: 'random',
    rarity: 'rare',
    title: '先輩との早朝・激坂ダッシュ',
    text: '朝練習の帰り道、山登り志望の先輩から「近くの急坂で10本だけ付き合え！」と誘われた。脚は張りそうだが、登坂のコツを盗む絶好の機会だ。',
    once: true,
    conditions: { minYear: 1, maxYear: 4, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 12,
    choices: [
      {
        label: '食らいついて上りのコツを学ぶ',
        effects: { stats: { physical: 1.5, stamina: 1.0 }, exp: 15, fatigue: 14, grantAbility: 'uphill' },
        resultText: '重心移動と腕振りのコツを体得した！特殊能力【上り】を獲得！'
      },
      {
        label: '無理せずジョグで並走する',
        effects: { stats: { stamina: 0.8 }, exp: 12, fatigue: 3 },
        resultText: '負荷を抑えつつ先輩のフォームを観察できた。'
      }
    ]
  },
  {
    id: 'common_downhill_clinic',
    scenarioId: 'common',
    type: 'random',
    rarity: 'rare',
    title: '下り坂のフォーム解析会',
    text: 'OBで元6区経験者の先輩が指導にやってきた。「下りはブレーキをかけない接地が命だ」と実演を交えて教えてくれるという。',
    once: true,
    conditions: { minYear: 1, maxYear: 4, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 11,
    choices: [
      {
        label: '実技指導に志願する',
        effects: { stats: { speed: 1.2, physical: 1.0 }, exp: 15, fatigue: 10, grantAbility: 'downhill' },
        resultText: '衝撃を逃がす柔らかな接地を習得！特殊能力【下り】を獲得！'
      },
      {
        label: 'メモを取りながら講義を聞く',
        effects: { stats: { raceIQ: 1.5 }, exp: 25, fatigue: 0 },
        resultText: '下り区間のペース配分と攻略法を頭に叩き込んだ。'
      }
    ]
  },
  {
    id: 'common_video_study',
    scenarioId: 'common',
    type: 'random',
    rarity: 'common',
    title: '深夜の駅伝名勝負・徹底分析',
    text: '談話室で過去の箱根駅伝ダイジェストが流れていた。給水のタイミング、集団での風除け、仕掛けるポイント……見どころが尽きない。',
    once: false,
    conditions: { minYear: 1, maxYear: 4, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 14,
    choices: [
      {
        label: 'ラスト勝負の駆け引きを研究する',
        effects: { stats: { raceIQ: 1.8 }, exp: 30, fatigue: -4 },
        resultText: 'レース展開を読む目が一段と冴え渡った！'
      },
      {
        label: '気合を入れて明日の練習に備え早く寝る',
        effects: { stats: { stamina: 0.5 }, exp: 10, fatigue: -14 },
        resultText: 'ぐっすり眠れて疲労がスッキリ抜けた。'
      }
    ]
  },
  {
    id: 'common_recovery_meal',
    scenarioId: 'common',
    type: 'random',
    rarity: 'common',
    title: '寮母さん特製リカバリー定食',
    text: 'ハードな練習が続いた週末、寮母さんが鉄分とタンパク質たっぷりの特別メニューを振る舞ってくれた！',
    once: false,
    conditions: { minYear: 1, maxYear: 4, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 16,
    choices: [
      {
        label: 'おかわりして体づくりに活かす',
        effects: { stats: { physical: 1.5, stamina: 0.8 }, exp: 10, fatigue: -16 },
        resultText: '体の芯からエネルギーが湧いてきた！疲労も大きく回復。'
      },
      {
        label: '栄養バランスを聞きながら味わう',
        effects: { stats: { raceIQ: 0.8, physical: 0.6 }, exp: 18, fatigue: -12 },
        resultText: 'コンディショニングの知識が増え、体調も整った。'
      }
    ]
  },
  {
    id: 'common_fatigue_warning',
    scenarioId: 'common',
    type: 'random',
    rarity: 'common',
    title: 'トレーナーからの緊急ケア提案',
    text: '疲労が溜まったふくらはぎを見て、帯同トレーナーが声をかけてきた。「かなり張りが出てるぞ。今日のうちにケアを入れるか？」',
    once: false,
    conditions: { minYear: 1, maxYear: 4, months: null, requiresInjury: false, minFatigue: 50 },
    weight: 22,
    choices: [
      {
        label: '念入りにマッサージとアイシングを受ける',
        effects: { stats: {}, exp: 10, fatigue: -22 },
        resultText: '脚の張りがすっと引いた！怪我のリスクを大きく下げられた。'
      },
      {
        label: 'セルフケアのストレッチ法も教わる',
        effects: { stats: { physical: 0.8, raceIQ: 0.8 }, exp: 15, fatigue: -12 },
        resultText: '今後の故障予防に繋がるケア習慣を身につけた。'
      }
    ]
  },
  {
    id: 'common_injury_rehab',
    scenarioId: 'common',
    type: 'random',
    rarity: 'common',
    title: '怪我からの焦りと先輩の言葉',
    text: '走れないもどかしさで沈んでいたところ、過去に大怪我を乗り越えた先輩が隣に座った。「走れない時間こそ、頭と体幹を鍛えるチャンスだぞ」。',
    once: false,
    conditions: { minYear: 1, maxYear: 4, months: null, requiresInjury: true, minFatigue: 0 },
    weight: 30,
    choices: [
      {
        label: '体幹トレーニングと映像研究に打ち込む',
        effects: { stats: { physical: 1.2, raceIQ: 1.5 }, exp: 30, fatigue: -10 },
        resultText: '焦りが消え、復帰後の走りに活きる武器を磨けた！'
      },
      {
        label: '今は完全に心を休めて回復に専念する',
        effects: { stats: {}, exp: 15, fatigue: -25 },
        resultText: '心身の強張りがほぐれ、コンディションが整ってきた。'
      }
    ]
  },
  {
    id: 'common_summer_rival',
    scenarioId: 'common',
    type: 'random',
    rarity: 'rare',
    title: '夏合宿・他校エースとの合同クロカン',
    text: '高原のクロスカントリーコースで、強豪校の主力選手と鉢合わせた。「せっかくだ、後半10km一緒に上げようぜ」と挑発的な笑みを浮かべている。',
    once: true,
    conditions: { minYear: 1, maxYear: 4, months: [8], requiresInjury: false, minFatigue: 0 },
    weight: 28,
    choices: [
      {
        label: '受けて立つ！先頭で引っ張り切る',
        effects: { stats: { speedEndurance: 2.0, stamina: 1.5 }, exp: 25, fatigue: 16, grantAbility: 'front_race' },
        resultText: '強豪エースと互角にやり合った！特殊能力【フロントレース】を獲得！'
      },
      {
        label: '起伏の走り方を後ろから徹底観察する',
        effects: { stats: { stamina: 1.2, raceIQ: 1.5 }, exp: 20, fatigue: 8, grantAbility: 'up_down' },
        resultText: 'クロカン特有の重心運びを盗んだ！特殊能力【アップダウン】を獲得！'
      }
    ]
  },

  // ===== シナリオ1（箱根常連校）個別イベント =====
  {
    id: 'sc01_coach_blueprint',
    scenarioId: 'scenario_01',
    type: 'random',
    rarity: 'rare',
    title: '【箱根常連校】監督のシード奪還プラン',
    text: '練習後、監督室に呼ばれた。机の上には過去のシード獲得時のラップ表と、今年のチーム分析資料が並んでいる。「シード奪還の鍵は、お前の成長にかかっている」。',
    once: true,
    conditions: { minYear: 1, maxYear: 2, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 20,
    choices: [
      {
        label: '「エース区間を任せられる選手になります」',
        effects: { stats: { speed: 1.5, speedEndurance: 1.5, stamina: 1.0 }, exp: 30, fatigue: 5 },
        resultText: '監督の期待を背負い、練習への意識が一段階引き上がった！'
      },
      {
        label: '「どんな展開でも崩れない安定感を磨きます」',
        effects: { stats: { raceIQ: 1.8, stamina: 1.2 }, exp: 25, fatigue: 0, grantAbility: 'race_master' },
        resultText: '冷静な判断力が開花！特殊能力【レース巧者】を獲得！'
      }
    ]
  },
  {
    id: 'sc01_captain_tasuki',
    scenarioId: 'scenario_01',
    type: 'random',
    rarity: 'rare',
    title: '【箱根常連校】ボロボロの練習用襷',
    text: '主将から汗の染み込んだ練習用の紺碧の襷を手渡された。「シードを落とした悔しさを忘れないために、毎日これを見て走ってきた。次は、お前が一人で流れを変える番だ」。',
    once: true,
    conditions: { minYear: 2, maxYear: 3, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 22,
    choices: [
      {
        label: '単独走の30kmペース走で覚悟を示す',
        effects: { stats: { stamina: 2.0, physical: 1.2 }, exp: 25, fatigue: 14, grantAbility: 'solo_run' },
        resultText: '誰の背中も借りず設定タイムを完遂！特殊能力【単独走】を獲得！'
      },
      {
        label: '仲間と声を掛け合いチーム練習を牽引する',
        effects: { stats: { speedEndurance: 1.5, raceIQ: 1.5 }, exp: 35, fatigue: 8 },
        resultText: 'チームの結束が高まり、自身も大きく成長した！'
      }
    ]
  },
  {
    id: 'sc01_final_autumn',
    scenarioId: 'scenario_01',
    type: 'random',
    rarity: 'rare',
    title: '【箱根常連校】最後の秋、大手町への誓い',
    text: '大学生活最後の秋。夕暮れの競技場でスパイクの紐を結び直す。1年目の春から積み重ねてきた距離と悔しさ、そのすべてを最後の箱根にぶつける時が近づいている。',
    once: true,
    conditions: { minYear: 4, maxYear: 4, months: [9, 10, 11, 12], requiresInjury: false, minFatigue: 0 },
    weight: 35,
    choices: [
      {
        label: '最後の1kmを絞り出すスパート練習を敢行',
        effects: { stats: { speed: 2.0, speedEndurance: 2.0 }, exp: 35, fatigue: 12, grantAbility: 'spurt' },
        resultText: '極限のラストスパートが研ぎ澄まされた！特殊能力【スパート】を獲得！'
      },
      {
        label: '心技体を整え、最高のピークを箱根に合わせる',
        effects: { stats: { stamina: 1.5, physical: 1.5, raceIQ: 1.5 }, exp: 40, fatigue: -15 },
        resultText: '研ぎ澄まされた静かな闘志が宿った。コンディションも万全だ！'
      }
    ]
  },

  // ===== シナリオ2（箱根強豪校）個別イベント =====
  {
    id: 'sc02_internal_tt',
    scenarioId: 'scenario_02',
    type: 'random',
    rarity: 'rare',
    title: '【箱根強豪校】熾烈な部内5000mタイムトライアル',
    text: '週末、レギュラー枠を懸けた部内タイムトライアルが開催された。まるで全国大会の決勝のようなハイペースが繰り広げられている！',
    once: true,
    conditions: { minYear: 1, maxYear: 2, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 22,
    choices: [
      {
        label: '先頭集団の先輩に真っ向勝負を挑む',
        effects: { stats: { speed: 2.0, speedEndurance: 1.8 }, exp: 30, fatigue: 12, grantAbility: 'front_race' },
        resultText: '常勝軍団の先頭で堂々と渡り合った！特殊能力【フロントレース】を獲得！'
      },
      {
        label: 'ラスト1周の切り替えにすべてを懸ける',
        effects: { stats: { speed: 1.5, raceIQ: 1.5 }, exp: 30, fatigue: 8, grantAbility: 'spurt' },
        resultText: '鋭いキレで先輩陣を抜き去った！特殊能力【スパート】を獲得！'
      }
    ]
  },
  {
    id: 'sc02_ace_mentorship',
    scenarioId: 'scenario_02',
    type: 'random',
    rarity: 'rare',
    title: '【箱根強豪校】学生最強エースとのマンツーマン練',
    text: '卒業を控えた絶対的エースの先輩が「今日のポイント練、お前が後ろにつけ」と指名してくれた。日本トップの走りを間近で体感できる絶好の機会だ。',
    once: true,
    conditions: { minYear: 2, maxYear: 3, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 24,
    choices: [
      {
        label: '限界まで食らいつき、極限の持久力を引き出す',
        effects: { stats: { stamina: 2.2, speedEndurance: 2.0, physical: 1.2 }, exp: 35, fatigue: 15 },
        resultText: 'かつてない領域のスピード持久力を体感し、殻を破った！'
      },
      {
        label: 'ペースメイクと呼吸のリズムを徹底的に吸収する',
        effects: { stats: { raceIQ: 2.2, stamina: 1.2 }, exp: 40, fatigue: 6, grantAbility: 'race_master' },
        resultText: '王者のレース運びを体得！特殊能力【レース巧者】を獲得！'
      }
    ]
  },
  {
    id: 'sc02_championship_pressure',
    scenarioId: 'scenario_02',
    type: 'random',
    rarity: 'rare',
    title: '【箱根強豪校】王座防衛の重圧と誇り',
    text: '最終学年の秋、テレビや新聞の取材が連日グラウンドに押し寄せる。「優勝して当たり前」という空気の中、自分がチームの柱となる覚悟が試される。',
    once: true,
    conditions: { minYear: 4, maxYear: 4, months: [9, 10, 11, 12], requiresInjury: false, minFatigue: 0 },
    weight: 34,
    choices: [
      {
        label: '「全区間で圧倒して総合優勝を決めます」と宣言',
        effects: { stats: { speed: 1.8, stamina: 1.8, physical: 1.5 }, exp: 45, fatigue: 6 },
        resultText: '王者の風格が全身に宿った！ステータスが大きく上昇！'
      },
      {
        label: '静かに己と向き合い、極限まで心身を整える',
        effects: { stats: { raceIQ: 2.0, speedEndurance: 1.5 }, exp: 40, fatigue: -16 },
        resultText: 'プレッシャーを力に変え、最高峰のコンディションに仕上がった！'
      }
    ]
  },

  // ===== シナリオ3（シード常連校）個別イベント =====
  {
    id: 'sc03_seed_meeting',
    scenarioId: 'scenario_03',
    type: 'random',
    rarity: 'rare',
    title: '【シード常連校】「7位の壁」を破る作戦会議',
    text: '部員全員で「なぜ毎年シードは取れるのにトップ3に届かないのか」を徹底討論した。出た結論は「つなぎ区間での単独走の強さと、勝負どころの仕掛け」だ。',
    once: true,
    conditions: { minYear: 1, maxYear: 2, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 22,
    choices: [
      {
        label: '一人でペースを刻む単独走強化を提案し実践',
        effects: { stats: { stamina: 1.8, raceIQ: 1.4 }, exp: 25, fatigue: 8, grantAbility: 'solo_run' },
        resultText: '崩れない堅実な走りに磨きがかかった！特殊能力【単独走】を獲得！'
      },
      {
        label: '起伏コースでの攻めの走りを強化する',
        effects: { stats: { physical: 1.6, speedEndurance: 1.4 }, exp: 25, fatigue: 10, grantAbility: 'up_down' },
        resultText: '坂で攻め切る脚ができた！特殊能力【アップダウン】を獲得！'
      }
    ]
  },
  {
    id: 'sc03_steady_camp',
    scenarioId: 'scenario_03',
    type: 'random',
    rarity: 'rare',
    title: '【シード常連校】伝統の40km距離走チャレンジ',
    text: 'シード常連校の代名詞とも言える「全員完走40km走」の日がやってきた。ここを余裕を持って押し切れれば、強豪校とも真っ向勝負できるはずだ。',
    once: true,
    conditions: { minYear: 2, maxYear: 3, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 24,
    choices: [
      {
        label: 'ラスト5kmをフリーにして一気にビルドアップ',
        effects: { stats: { stamina: 2.4, speedEndurance: 1.6 }, exp: 30, fatigue: 16 },
        resultText: '圧巻のビルドアップで部内トップフィニッシュ！大きく成長した！'
      },
      {
        label: '設定ペースを一秒も狂わせず完璧に刻む',
        effects: { stats: { stamina: 1.6, raceIQ: 1.8 }, exp: 35, fatigue: 8, grantAbility: 'race_master' },
        resultText: '精密機械のようなペース感覚を体得！特殊能力【レース巧者】を獲得！'
      }
    ]
  },
  {
    id: 'sc03_podium_oath',
    scenarioId: 'scenario_03',
    type: 'random',
    rarity: 'rare',
    title: '【シード常連校】「シードで満足しない」最後の誓い',
    text: '4年目の秋。OBたちから「今年もシード頼むぞ」と声をかけられたが、同期たちの目はもっと上を見ている。「俺たちの代で、初めて総合3位以内に入るんだ」。',
    once: true,
    conditions: { minYear: 4, maxYear: 4, months: [9, 10, 11, 12], requiresInjury: false, minFatigue: 0 },
    weight: 34,
    choices: [
      {
        label: '強豪校エースに勝つラストスパートを磨く',
        effects: { stats: { speed: 2.0, speedEndurance: 1.8 }, exp: 35, fatigue: 10, grantAbility: 'spurt' },
        resultText: '殻を破る切れ味を手に入れた！特殊能力【スパート】を獲得！'
      },
      {
        label: 'チーム全員の疲労管理と調整を牽引する',
        effects: { stats: { stamina: 1.5, physical: 1.5, raceIQ: 1.5 }, exp: 40, fatigue: -14 },
        resultText: '万全の状態で上位撃破へ挑む準備が整った！'
      }
    ]
  },

  // ===== シナリオ4（箱根を目指す弱小校）個別イベント =====
  {
    id: 'sc04_dirt_track',
    scenarioId: 'scenario_04',
    type: 'random',
    rarity: 'rare',
    title: '【弱小校】ボコボコの土トラック整備と決意',
    text: '雨上がりの土グラウンドは水たまりだらけ。だが文句を言っている暇はない。部員みんなでトンボをかけ、泥だらけになりながら走り込んだ。',
    once: true,
    conditions: { minYear: 1, maxYear: 2, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 24,
    choices: [
      {
        label: 'ぬかるんだ土の上で足腰を徹底的に鍛え上げる',
        effects: { stats: { physical: 2.2, stamina: 1.6 }, exp: 30, fatigue: 10, grantAbility: 'up_down' },
        resultText: '悪路をもろともしない強靭な脚が育った！特殊能力【アップダウン】を獲得！'
      },
      {
        label: '近くの河川敷ロードで単独ペース走に切り替え',
        effects: { stats: { stamina: 1.8, raceIQ: 1.5 }, exp: 35, fatigue: 6, grantAbility: 'solo_run' },
        resultText: '一人でも折れないメンタルが宿った！特殊能力【単独走】を獲得！'
      }
    ]
  },
  {
    id: 'sc04_local_support',
    scenarioId: 'scenario_04',
    type: 'random',
    rarity: 'rare',
    title: '【弱小校】商店街からの差し入れと応援旗',
    text: '大学近くの商店街の人たちが、手作りの応援旗と大量の果物を届けてくれた。「弱小なんて言わせるな！お前たちが箱根を走る日を町中で待ってるぞ！」。',
    once: true,
    conditions: { minYear: 2, maxYear: 3, months: null, requiresInjury: false, minFatigue: 0 },
    weight: 26,
    choices: [
      {
        label: '期待を力に変えてロードで猛ダッシュ！',
        effects: { stats: { speed: 1.8, speedEndurance: 1.8, stamina: 1.2 }, exp: 40, fatigue: -8 },
        resultText: '地元の声援が背中を押し、気力も体力もみなぎってきた！'
      },
      {
        label: '感謝を胸に、本番で負けない勝負勘を研ぐ',
        effects: { stats: { raceIQ: 2.0, physical: 1.5 }, exp: 45, fatigue: -14, grantAbility: 'race_master' },
        resultText: '雑草魂の勝負強さが開花！特殊能力【レース巧者】を獲得！'
      }
    ]
  },
  {
    id: 'sc04_dream_debut',
    scenarioId: 'scenario_04',
    type: 'random',
    rarity: 'rare',
    title: '【弱小校】雑草軍団、歴史を塗り替える最終章',
    text: '大学4年目の秋。1年目の頃は誰も見向きもしなかった無名校が、今や全国から注目されるダークホースに成長した。最後の一歩で、夢を現実にする時だ。',
    once: true,
    conditions: { minYear: 4, maxYear: 4, months: [9, 10, 11, 12], requiresInjury: false, minFatigue: 0 },
    weight: 36,
    choices: [
      {
        label: '「俺が全部ごぼう抜きして歴史を作る！」',
        effects: { stats: { speed: 2.4, speedEndurance: 2.2, stamina: 1.8 }, exp: 50, fatigue: 10, grantAbility: 'spurt' },
        resultText: '常識を覆す鬼気迫る走りが完成した！特殊能力【スパート】を獲得！'
      },
      {
        label: '仲間と円陣を組み、最高の状態で本番へ向かう',
        effects: { stats: { stamina: 2.0, physical: 2.0, raceIQ: 2.0 }, exp: 50, fatigue: -18 },
        resultText: '雑草軍団の絆が頂点に達し、疲労も完全に吹き飛んだ！'
      }
    ]
  }
];

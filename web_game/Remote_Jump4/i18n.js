const SUPPORTED_LOCALES = ['zh-TW', 'zh-CN', 'ja', 'en'];

const localeAliases = {
    'zh-hant': 'zh-TW',
    'zh-hant-tw': 'zh-TW',
    'zh-tw': 'zh-TW',
    'zh-hk': 'zh-TW',
    'zh-mo': 'zh-TW',
    zh: 'zh-TW',
    'zh-hans': 'zh-CN',
    'zh-hans-cn': 'zh-CN',
    'zh-cn': 'zh-CN',
    'zh-sg': 'zh-CN',
    ja: 'ja',
    'ja-jp': 'ja',
    en: 'en',
    'en-us': 'en',
    'en-gb': 'en',
};

const messages = {
    'zh-TW': {
        meta: {
            htmlLang: 'zh-Hant',
            title: '跨域跳繩大亂鬥',
        },
        static: {
            settingsButtonTitle: '遊戲設定',
            playerLabel: '玩家 {index}',
            speedLabel: 'SPEED',
            countLabel: 'COUNT',
            connectPlayer: '📡 連接 P{index}',
            overlayStartButton: '🕹️ 點擊開始遊戲倒數',
            playAgain: '再玩一次',
            repairRope: '重新配對跳繩',
            timeUp: '時間到',
            settingsTitle: '⚙️ 跳繩大亂鬥設定',
            settingsSubtitle: '快速設定：選人數、調時間、決定是否挑戰大魔王。',
            playerCountLabel: '⚔️ 對戰人數',
            playerUnit: '人',
            timeLabel: '⏱️ 遊戲時間',
            timeRangeMin: '20秒',
            timeRangeMid: '90秒',
            timeRangeMax: '180秒',
            performanceModeLabel: '🎛️ 效能模式',
            performanceModeAuto: '自動',
            performanceModeQuality: '高畫質',
            performanceModeSmooth: '流暢優先',
            performanceModeHint: '自動：依裝置自動選擇；高畫質：保留完整特效；流暢優先：降低特效提升穩定幀率。',
            rulesTitle: '📖 簡易規則',
            rulesSubtitle: '三步就懂，現場操作也不迷路。',
            cancel: '取消',
            save: '✓ 套用設定',
        },
        dynamic: {
            disconnected: '尚未連跳繩',
            deviceConnectedTitle: '跳繩 {index} 已連好：{name}',
            deviceDisconnectedTitle: '跳繩 {index} 尚未連接',
            deviceReadyTitle: '跳繩 {index} 已就緒：{name}',
            readyInitialTitle: '請準備好你的跳繩',
            readyAllConnectedTitle: '太棒了！跳繩都連好了！',
            readyWaitingCard: '第 {index} 位 等待中...',
            readyConnectedCard: '第 {index} 位 ✅\n{name}',
            readyCardReady: '第 {index} 位 準備好了!\n{name}',
            readyHint: '請握好跳繩準備，看到「GO!」就開始跳喔！',
            durationSeconds: '{value} 秒',
            startReady: '🚀 點此開始比賽',
            startPlaying: '🏃 比賽進行中...',
            countdownGo: 'GO!',
            invalidMatch: '這場沒有計分紀錄',
            firstPlaceTie: '🏆 平手並列第一：{players}',
            firstPlaceSingle: '🏆 玩家 {index} 第一名!',
            repairConfirm: '確定要重新整理畫面並重新連接跳繩嗎？',
            notSupportedBluetooth: '這個瀏覽器不支援藍牙連跳繩喔！\n請改用 Google Chrome 或 Microsoft Edge 瀏覽器開啟網頁。',
            reconnectConfirm: '第 {index} 支跳繩已經連好了，要換連別支跳繩嗎？',
            deviceInUse: '這支跳繩已經連在別的位置囉！請拿起另一支跳繩。',
            scanning: '尋找跳繩中...',
            connecting: '連線中...',
            connectedLog: '連線成功!',
            disconnectedLog: '已斷線',
            connectionFailed: '連線失敗: {message}',
            sendFailed: '發送指令失敗',
            keyboardDeviceName: '鍵盤試玩 P{index}',
            keyboardEnabledLog: '已開啟鍵盤試玩模式',
        },
        rules: [
            '依設定顯示 P1 到 P4，玩家面板由左至右縱向排列。',
            '在時間內跳最多下的優勝。',
            '中央按鈕可重新開始或重新配對，不遮住各玩家成績。',
        ],
    },
    'zh-CN': {
        meta: { htmlLang: 'zh-CN', title: '跨域跳绳大乱斗' },
        static: {
            settingsButtonTitle: '游戏设置', playerLabel: '玩家 {index}', speedLabel: 'SPEED', countLabel: 'COUNT',
            connectPlayer: '📡 连接 P{index}', overlayStartButton: '🕹️ 点击开始游戏倒计时', playAgain: '再玩一次', repairRope: '重新配对跳绳', timeUp: '时间到',
            settingsTitle: '⚙️ 跳绳大乱斗设置', settingsSubtitle: '使用快速设置：选人数、调时间、决定是否挑战大魔王。', playerCountLabel: '⚔️ 对战人数', playerUnit: '人', timeLabel: '⏱️ 游戏时间',
            timeRangeMin: '20秒', timeRangeMid: '90秒', timeRangeMax: '180秒', performanceModeLabel: '🎛️ 性能模式', performanceModeAuto: '自动', performanceModeQuality: '高画质', performanceModeSmooth: '流畅优先', performanceModeHint: '自动：根据设备自动选择；高画质：保留完整特效；流畅优先：降低特效并提升稳定帧率。',
            rulesTitle: '📖 简易规则', rulesSubtitle: '三步就懂，现场操作也不迷路。', cancel: '取消', save: '✓ 应用设置',
        },
        dynamic: {
            disconnected: '未连接', deviceConnectedTitle: 'P{index} 已连接：{name}', deviceDisconnectedTitle: 'P{index} 未连接', deviceReadyTitle: 'P{index} 已就绪：{name}', readyInitialTitle: '等待硬件发送「Ready」', readyAllConnectedTitle: '所有硬件已连接！', readyWaitingCard: 'P{index} 等待中...', readyConnectedCard: 'P{index}\n{name}', readyCardReady: 'P{index} READY!\n{name}', readyHint: '按下设备按钮或使用键盘模拟 (Q/O/Z/M 为 Ready)', durationSeconds: '{value} 秒', startReady: '准备就绪', startPlaying: '游戏进行中...', countdownGo: 'GO!', invalidMatch: '无效对决', firstPlaceTie: '并列第一：{players}', firstPlaceSingle: '玩家 {index} 第一名!', repairConfirm: '确定要重新配对所有设备吗？这将重新整理页面。', notSupportedBluetooth: '不支持 Web Bluetooth', reconnectConfirm: 'P{index} 已连接，要重新连接吗?', deviceInUse: '此设备已被其他玩家连接!', scanning: '扫描中...', connecting: '连接中...', connectedLog: '连接成功!', disconnectedLog: '已断线', connectionFailed: '连接失败: {message}', sendFailed: '发送指令失败', keyboardDeviceName: '键盘模拟设备 P{index}', keyboardEnabledLog: '已启用键盘模拟模式',
        },
        rules: ['依设置显示 P1 到 P4，玩家面板由左至右纵向排列。', '在时间内跳最多下者获胜。', '中央按钮可重新开始或重新配对，不遮住各玩家成绩。'],
    },
    ja: {
        meta: { htmlLang: 'ja', title: 'ネオンなわとびバトル' },
        static: {
            settingsButtonTitle: 'ゲーム設定', playerLabel: 'プレイヤー {index}', speedLabel: 'SPEED', countLabel: 'COUNT', connectPlayer: '📡 P{index} 接続', overlayStartButton: '🕹️ カウントダウンを開始', playAgain: 'もう一度遊ぶ', repairRope: 'なわとびを再ペアリング', timeUp: '時間切れ', settingsTitle: '⚙️ なわとびバトル設定', settingsSubtitle: '設定画面で、人数・時間をすばやく調整できます。', playerCountLabel: '⚔️ プレイヤー数', playerUnit: '人', timeLabel: '⏱️ 試合時間', timeRangeMin: '20秒', timeRangeMid: '90秒', timeRangeMax: '180秒', performanceModeLabel: '🎛️ パフォーマンスモード', performanceModeAuto: '自動', performanceModeQuality: '高画質', performanceModeSmooth: '滑らかさ優先', performanceModeHint: '自動：端末に合わせて自動調整。高画質：演出を維持。滑らかさ優先：演出を軽くして安定したフレームレートを優先。', rulesTitle: '📖 かんたんルール', rulesSubtitle: '3つ読めば、すぐ現場で使えます。', cancel: 'キャンセル', save: '✓ 設定を適用',
        },
        dynamic: {
            disconnected: '未接続', deviceConnectedTitle: 'P{index} 接続済み：{name}', deviceDisconnectedTitle: 'P{index} 未接続', deviceReadyTitle: 'P{index} 準備完了：{name}', readyInitialTitle: '機器の「Ready」を待っています', readyAllConnectedTitle: 'すべての機器が接続されました！', readyWaitingCard: 'P{index} 待機中...', readyConnectedCard: 'P{index}\n{name}', readyCardReady: 'P{index} READY!\n{name}', readyHint: '機器ボタン、またはキーボードデモ (Q/O/Z/M が Ready)', durationSeconds: '{value} 秒', startReady: '準備完了', startPlaying: 'ゲーム進行中...', countdownGo: 'GO!', invalidMatch: '無効な対戦', firstPlaceTie: '同率1位：{players}', firstPlaceSingle: 'プレイヤー {index} が1位!', repairConfirm: 'すべての機器を再ペアリングしますか？ページを再読み込みします。', notSupportedBluetooth: 'Web Bluetooth に対応していません', reconnectConfirm: 'P{index} は接続済みです。再接続しますか?', deviceInUse: 'この機器は他のプレイヤーが使用中です!', scanning: 'スキャン中...', connecting: '接続中...', connectedLog: '接続成功!', disconnectedLog: '切断されました', connectionFailed: '接続失敗: {message}', sendFailed: '送信失敗', keyboardDeviceName: 'キーボードデモ P{index}', keyboardEnabledLog: 'キーボードデモを有効化',
        },
        rules: ['設定人数に応じて P1〜P4 を左から右へ縦パネルで表示します。', '時間内に最も多く跳んだプレイヤーが勝利します。', '中央ボタンで再プレイ／再ペアリングできます。スコア表示を邪魔しません。'],
    },
    en: {
        meta: { htmlLang: 'en', title: 'Neon Jump Rope Battle' },
        static: {
            settingsButtonTitle: 'Game settings', playerLabel: 'Player {index}', speedLabel: 'SPEED', countLabel: 'COUNT', connectPlayer: '📡 Connect P{index}', overlayStartButton: '🕹️ Start countdown', playAgain: 'Play again', repairRope: 'Reconnect ropes', timeUp: 'Time up', settingsTitle: '⚙️ Jump Battle Settings', settingsSubtitle: 'Quick setup: player count, layout, and match time.', playerCountLabel: '⚔️ Players', playerUnit: 'players', timeLabel: '⏱️ Match time', timeRangeMin: '20s', timeRangeMid: '90s', timeRangeMax: '180s', performanceModeLabel: '🎛️ Performance mode', performanceModeAuto: 'Auto', performanceModeQuality: 'High quality', performanceModeSmooth: 'Smooth first', performanceModeHint: 'Auto adapts to device conditions; High quality keeps full effects; Smooth first reduces effects for steadier FPS.', rulesTitle: '📖 Quick rules', rulesSubtitle: 'Three rules so operators can run the game without getting lost.', cancel: 'Cancel', save: '✓ Apply settings',
        },
        dynamic: {
            disconnected: 'Not connected', deviceConnectedTitle: 'P{index} connected: {name}', deviceDisconnectedTitle: 'P{index} not connected', deviceReadyTitle: 'P{index} ready: {name}', readyInitialTitle: 'Waiting for hardware “Ready”', readyAllConnectedTitle: 'All devices are connected!', readyWaitingCard: 'P{index} waiting...', readyConnectedCard: 'P{index}\n{name}', readyCardReady: 'P{index} READY!\n{name}', readyHint: 'Press device buttons or use keyboard demo (Q/O/Z/M for Ready)', durationSeconds: '{value} sec', startReady: 'Ready', startPlaying: 'Game running...', countdownGo: 'GO!', invalidMatch: 'Invalid match', firstPlaceTie: 'Tied for first: {players}', firstPlaceSingle: 'Player {index} is #1!', repairConfirm: 'Reconnect all devices? This will reload the page.', notSupportedBluetooth: 'Web Bluetooth is not supported', reconnectConfirm: 'P{index} is already connected. Reconnect it?', deviceInUse: 'This device is already connected by another player!', scanning: 'Scanning...', connecting: 'Connecting...', connectedLog: 'Connected!', disconnectedLog: 'Disconnected', connectionFailed: 'Connection failed: {message}', sendFailed: 'Send failed', keyboardDeviceName: 'Keyboard demo P{index}', keyboardEnabledLog: 'Keyboard demo enabled',
        },
        rules: ['Show P1 to P4 from left to right as vertical player panels.', 'Player with the most jumps within the time wins.', 'Use the center buttons to play again or reconnect without blocking score viewing.'],
    },
};

function normalizeLocale(locale) {
    if (!locale) return 'en';
    const normalized = String(locale).trim().replace(/_/g, '-').toLowerCase();
    if (localeAliases[normalized]) return localeAliases[normalized];
    const direct = SUPPORTED_LOCALES.find((supported) => supported.toLowerCase() === normalized);
    if (direct) return direct;
    return localeAliases[normalized.split('-')[0]] || 'en';
}

function getPath(object, path) {
    return path.split('.').reduce((current, segment) => current?.[segment], object);
}

function resolveMessage(bundle, key) {
    return getPath(bundle, key)
        ?? getPath(bundle.static, key)
        ?? getPath(bundle.dynamic, key)
        ?? getPath(bundle.meta, key);
}

export function detectLocale() {
    const browserLocales = typeof navigator !== 'undefined'
        ? (Array.isArray(navigator.languages) && navigator.languages.length > 0 ? navigator.languages : [navigator.language])
        : [];
    const documentLocale = typeof document !== 'undefined' ? [document.documentElement?.lang] : [];

    for (const candidate of [...browserLocales, ...documentLocale, 'en']) {
        const normalized = normalizeLocale(candidate);
        if (SUPPORTED_LOCALES.includes(normalized)) return normalized;
    }

    return 'en';
}

export function createI18n(initialLocale = detectLocale()) {
    let currentLocale = normalizeLocale(initialLocale);

    function t(key, params = {}) {
        const value = resolveMessage(messages[currentLocale], key) ?? resolveMessage(messages.en, key) ?? key;
        if (typeof value !== 'string') return value;
        return value.replace(/\{(\w+)\}/g, (_, token) => {
            const replacement = params[token];
            return replacement === undefined || replacement === null ? '' : String(replacement);
        });
    }

    return {
        get locale() {
            return currentLocale;
        },
        setLocale(nextLocale) {
            currentLocale = normalizeLocale(nextLocale);
            return currentLocale;
        },
        t,
        getRules() {
            return messages[currentLocale]?.rules ?? messages.en.rules;
        },
    };
}

export { SUPPORTED_LOCALES };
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
            title: '霓虹跳繩大亂鬥',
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
            bossTitle: '😈 挑戰大魔王',
            bossHint: '打勾後，P1 角色才會切換為魔王。',
            bossSwitchLabel: '挑戰大魔王開關',
            rulesTitle: '📖 簡易規則',
            rulesSubtitle: '三步就懂，現場操作也不迷路。',
            cancel: '取消',
            save: '✓ 套用設定',
            authTitle: '使用者登入',
            email: 'Email',
            password: '密碼',
            login: '登入',
            register: '註冊',
            anonTrial: '訪客試玩 (匿名)',
            forgotPassword: '忘記密碼?',
            historyTitle: '歷史戰績 (每日限量)',
            historyLoading: '正在讀取資料庫...',
            historySource: '資料來源: Google Firestore',
        },
        dynamic: {
            disconnected: '未連線',
            deviceConnectedTitle: 'P{index} 已連線：{name}',
            deviceDisconnectedTitle: 'P{index} 未連線',
            deviceReadyTitle: 'P{index} 已就緒：{name}',
            readyInitialTitle: '等待硬體發送「Ready」',
            readyAllConnectedTitle: '所有硬體已連線！',
            readyWaitingCard: 'P{index} 等待中...',
            readyConnectedCard: 'P{index}\n{name}',
            readyCardReady: 'P{index} READY!\n{name}',
            readyHint: '按下裝置按鈕或使用鍵盤模擬 (Q/O/Z/M 為 Ready)',
            durationSeconds: '{value} 秒',
            startReady: '準備就緒',
            startPlaying: '遊戲進行中...',
            countdownGo: 'GO!',
            invalidMatch: '無效對決',
            firstPlaceTie: '並列第一：{players}',
            firstPlaceSingle: '玩家 {index} 第一名!',
            repairConfirm: '確定要重新配對所有裝置嗎？這將會重新整理頁面。',
            notSupportedBluetooth: '不支援 Web Bluetooth',
            reconnectConfirm: 'P{index} 已連線，要重新連線嗎?',
            deviceInUse: '此裝置已被其他玩家連線!',
            firebaseError: 'Firebase Error',
            inputRequired: '請輸入資料',
            resetEmailRequired: '請先輸入 Email',
            resetEmailSent: '重設信已發送',
            resetEmailFailed: '發送失敗: {message}',
            userNotFound: '找不到此帳號',
            wrongPassword: '密碼錯誤',
            weakPassword: '密碼太弱',
            emailInUse: 'Email 已被使用',
            guest: '訪客',
            notLoggedIn: '未登入',
            scanning: '掃描中...',
            connecting: '連線中...',
            connectedLog: '連線成功!',
            disconnectedLog: '已斷線',
            connectionFailed: '連線失敗: {message}',
            sendFailed: '發送指令失敗',
            keyboardDeviceName: '鍵盤模擬裝置 P{index}',
            keyboardEnabledLog: '已啟用鍵盤模擬模式',
            noHistory: '尚無紀錄',
            readLimitReached: '今日查詢次數已達上限',
            remainingReads: '今日剩餘: {count}次',
        },
        rules: [
            '依設定顯示 P1 到 P4，玩家面板由左至右縱向排列。',
            '在時間內跳最多下的優勝。',
            '中央按鈕可重新開始或重新配對，不遮住各玩家成績。',
        ],
    },
    'zh-CN': {
        meta: { htmlLang: 'zh-CN', title: '霓虹跳绳大乱斗' },
        static: {
            settingsButtonTitle: '游戏设置', playerLabel: '玩家 {index}', speedLabel: 'SPEED', countLabel: 'COUNT',
            connectPlayer: '📡 连接 P{index}', overlayStartButton: '🕹️ 点击开始游戏倒计时', playAgain: '再玩一次', repairRope: '重新配对跳绳', timeUp: '时间到',
            settingsTitle: '⚙️ 跳绳大乱斗设置', settingsSubtitle: '使用快速设置：选人数、调时间、决定是否挑战大魔王。', playerCountLabel: '⚔️ 对战人数', playerUnit: '人', timeLabel: '⏱️ 游戏时间',
            timeRangeMin: '20秒', timeRangeMid: '90秒', timeRangeMax: '180秒', performanceModeLabel: '🎛️ 性能模式', performanceModeAuto: '自动', performanceModeQuality: '高画质', performanceModeSmooth: '流畅优先', performanceModeHint: '自动：根据设备自动选择；高画质：保留完整特效；流畅优先：降低特效并提升稳定帧率。', bossTitle: '😈 挑战大魔王', bossHint: '勾选后，P1 角色才会切换为 boss。', bossSwitchLabel: '挑战大魔王开关',
            rulesTitle: '📖 简易规则', rulesSubtitle: '三步就懂，现场操作也不迷路。', cancel: '取消', save: '✓ 应用设置', authTitle: '用户登录', email: 'Email', password: '密码', login: '登录', register: '注册', anonTrial: '访客试玩 (匿名)', forgotPassword: '忘记密码?', historyTitle: '历史战绩 (每日限量)', historyLoading: '正在读取数据库...', historySource: '数据来源: Google Firestore',
        },
        dynamic: {
            disconnected: '未连接', deviceConnectedTitle: 'P{index} 已连接：{name}', deviceDisconnectedTitle: 'P{index} 未连接', deviceReadyTitle: 'P{index} 已就绪：{name}', readyInitialTitle: '等待硬件发送「Ready」', readyAllConnectedTitle: '所有硬件已连接！', readyWaitingCard: 'P{index} 等待中...', readyConnectedCard: 'P{index}\n{name}', readyCardReady: 'P{index} READY!\n{name}', readyHint: '按下设备按钮或使用键盘模拟 (Q/O/Z/M 为 Ready)', durationSeconds: '{value} 秒', startReady: '准备就绪', startPlaying: '游戏进行中...', countdownGo: 'GO!', invalidMatch: '无效对决', firstPlaceTie: '并列第一：{players}', firstPlaceSingle: '玩家 {index} 第一名!', repairConfirm: '确定要重新配对所有设备吗？这将重新整理页面。', notSupportedBluetooth: '不支持 Web Bluetooth', reconnectConfirm: 'P{index} 已连接，要重新连接吗?', deviceInUse: '此设备已被其他玩家连接!', firebaseError: 'Firebase Error', inputRequired: '请输入资料', resetEmailRequired: '请先输入 Email', resetEmailSent: '重设信已发送', resetEmailFailed: '发送失败: {message}', userNotFound: '找不到此账号', wrongPassword: '密码错误', weakPassword: '密码太弱', emailInUse: 'Email 已被使用', guest: '访客', notLoggedIn: '未登录', scanning: '扫描中...', connecting: '连接中...', connectedLog: '连接成功!', disconnectedLog: '已断线', connectionFailed: '连接失败: {message}', sendFailed: '发送指令失败', keyboardDeviceName: '键盘模拟设备 P{index}', keyboardEnabledLog: '已启用键盘模拟模式', noHistory: '尚无记录', readLimitReached: '今日查询次数已达上限', remainingReads: '今日剩余: {count}次',
        },
        rules: ['依设置显示 P1 到 P4，玩家面板由左至右纵向排列。', '在时间内跳最多下者获胜。', '中央按钮可重新开始或重新配对，不遮住各玩家成绩。'],
    },
    ja: {
        meta: { htmlLang: 'ja', title: 'ネオンなわとびバトル' },
        static: {
            settingsButtonTitle: 'ゲーム設定', playerLabel: 'プレイヤー {index}', speedLabel: 'SPEED', countLabel: 'COUNT', connectPlayer: '📡 P{index} 接続', overlayStartButton: '🕹️ カウントダウンを開始', playAgain: 'もう一度遊ぶ', repairRope: 'なわとびを再ペアリング', timeUp: '時間切れ', settingsTitle: '⚙️ なわとびバトル設定', settingsSubtitle: '設定画面で、人数・時間・ボス挑戦をすばやく調整できます。', playerCountLabel: '⚔️ プレイヤー数', playerUnit: '人', timeLabel: '⏱️ 試合時間', timeRangeMin: '20秒', timeRangeMid: '90秒', timeRangeMax: '180秒', performanceModeLabel: '🎛️ パフォーマンスモード', performanceModeAuto: '自動', performanceModeQuality: '高画質', performanceModeSmooth: '滑らかさ優先', performanceModeHint: '自動：端末に合わせて自動調整。高画質：演出を維持。滑らかさ優先：演出を軽くして安定したフレームレートを優先。', bossTitle: '😈 ボスに挑戦', bossHint: 'オンにすると P1 が boss 画像になります。', bossSwitchLabel: 'ボス挑戦スイッチ', rulesTitle: '📖 かんたんルール', rulesSubtitle: '3つ読めば、すぐ現場で使えます。', cancel: 'キャンセル', save: '✓ 設定を適用', authTitle: 'ユーザーログイン', email: 'Email', password: 'パスワード', login: 'ログイン', register: '登録', anonTrial: 'ゲストで試す (匿名)', forgotPassword: 'パスワードを忘れた?', historyTitle: '履歴 (1日上限あり)', historyLoading: 'データベースを読み込み中...', historySource: 'データ元: Google Firestore',
        },
        dynamic: {
            disconnected: '未接続', deviceConnectedTitle: 'P{index} 接続済み：{name}', deviceDisconnectedTitle: 'P{index} 未接続', deviceReadyTitle: 'P{index} 準備完了：{name}', readyInitialTitle: '機器の「Ready」を待っています', readyAllConnectedTitle: 'すべての機器が接続されました！', readyWaitingCard: 'P{index} 待機中...', readyConnectedCard: 'P{index}\n{name}', readyCardReady: 'P{index} READY!\n{name}', readyHint: '機器ボタン、またはキーボードデモ (Q/O/Z/M が Ready)', durationSeconds: '{value} 秒', startReady: '準備完了', startPlaying: 'ゲーム進行中...', countdownGo: 'GO!', invalidMatch: '無効な対戦', firstPlaceTie: '同率1位：{players}', firstPlaceSingle: 'プレイヤー {index} が1位!', repairConfirm: 'すべての機器を再ペアリングしますか？ページを再読み込みします。', notSupportedBluetooth: 'Web Bluetooth に対応していません', reconnectConfirm: 'P{index} は接続済みです。再接続しますか?', deviceInUse: 'この機器は他のプレイヤーが使用中です!', firebaseError: 'Firebase Error', inputRequired: '入力してください', resetEmailRequired: '先に Email を入力してください', resetEmailSent: 'リセットメールを送信しました', resetEmailFailed: '送信失敗: {message}', userNotFound: 'アカウントが見つかりません', wrongPassword: 'パスワードが違います', weakPassword: 'パスワードが弱すぎます', emailInUse: 'Email は使用済みです', guest: 'ゲスト', notLoggedIn: '未ログイン', scanning: 'スキャン中...', connecting: '接続中...', connectedLog: '接続成功!', disconnectedLog: '切断されました', connectionFailed: '接続失敗: {message}', sendFailed: '送信失敗', keyboardDeviceName: 'キーボードデモ P{index}', keyboardEnabledLog: 'キーボードデモを有効化', noHistory: '記録はまだありません', readLimitReached: '本日の照会回数が上限に達しました', remainingReads: '本日の残り: {count}回',
        },
        rules: ['設定人数に応じて P1〜P4 を左から右へ縦パネルで表示します。', '時間内に最も多く跳んだプレイヤーが勝利します。', '中央ボタンで再プレイ／再ペアリングできます。スコア表示を邪魔しません。'],
    },
    en: {
        meta: { htmlLang: 'en', title: 'Neon Jump Rope Battle' },
        static: {
            settingsButtonTitle: 'Game settings', playerLabel: 'Player {index}', speedLabel: 'SPEED', countLabel: 'COUNT', connectPlayer: '📡 Connect P{index}', overlayStartButton: '🕹️ Start countdown', playAgain: 'Play again', repairRope: 'Reconnect ropes', timeUp: 'Time up', settingsTitle: '⚙️ Jump Battle Settings', settingsSubtitle: 'Quick setup: player count, match time, and boss challenge mode.', playerCountLabel: '⚔️ Players', playerUnit: 'players', timeLabel: '⏱️ Match time', timeRangeMin: '20s', timeRangeMid: '90s', timeRangeMax: '180s', performanceModeLabel: '🎛️ Performance mode', performanceModeAuto: 'Auto', performanceModeQuality: 'High quality', performanceModeSmooth: 'Smooth first', performanceModeHint: 'Auto adapts to device conditions; High quality keeps full effects; Smooth first reduces effects for steadier FPS.', bossTitle: '😈 Challenge the Boss', bossHint: 'When enabled, P1 switches to the boss image.', bossSwitchLabel: 'Challenge the Boss toggle', rulesTitle: '📖 Quick rules', rulesSubtitle: 'Three rules so operators can run the game without getting lost.', cancel: 'Cancel', save: '✓ Apply settings', authTitle: 'User login', email: 'Email', password: 'Password', login: 'Login', register: 'Register', anonTrial: 'Guest trial (anonymous)', forgotPassword: 'Forgot password?', historyTitle: 'History (daily limit)', historyLoading: 'Loading database...', historySource: 'Source: Google Firestore',
        },
        dynamic: {
            disconnected: 'Not connected', deviceConnectedTitle: 'P{index} connected: {name}', deviceDisconnectedTitle: 'P{index} not connected', deviceReadyTitle: 'P{index} ready: {name}', readyInitialTitle: 'Waiting for hardware “Ready”', readyAllConnectedTitle: 'All devices are connected!', readyWaitingCard: 'P{index} waiting...', readyConnectedCard: 'P{index}\n{name}', readyCardReady: 'P{index} READY!\n{name}', readyHint: 'Press device buttons or use keyboard demo (Q/O/Z/M for Ready)', durationSeconds: '{value} sec', startReady: 'Ready', startPlaying: 'Game running...', countdownGo: 'GO!', invalidMatch: 'Invalid match', firstPlaceTie: 'Tied for first: {players}', firstPlaceSingle: 'Player {index} is #1!', repairConfirm: 'Reconnect all devices? This will reload the page.', notSupportedBluetooth: 'Web Bluetooth is not supported', reconnectConfirm: 'P{index} is already connected. Reconnect it?', deviceInUse: 'This device is already connected by another player!', firebaseError: 'Firebase Error', inputRequired: 'Please enter all required fields', resetEmailRequired: 'Please enter Email first', resetEmailSent: 'Password reset email sent', resetEmailFailed: 'Failed to send: {message}', userNotFound: 'Account not found', wrongPassword: 'Wrong password', weakPassword: 'Password is too weak', emailInUse: 'Email is already in use', guest: 'Guest', notLoggedIn: 'Not logged in', scanning: 'Scanning...', connecting: 'Connecting...', connectedLog: 'Connected!', disconnectedLog: 'Disconnected', connectionFailed: 'Connection failed: {message}', sendFailed: 'Send failed', keyboardDeviceName: 'Keyboard demo P{index}', keyboardEnabledLog: 'Keyboard demo enabled', noHistory: 'No records yet', readLimitReached: 'Daily query limit reached', remainingReads: 'Remaining today: {count}',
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
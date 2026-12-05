// =====================================================
//  STEP-BY-STEP INTERACTIVE ONBOARDING GUIDE
//  Designed for elementary school students & non-tech adults.
//  Asks every launch (default: YES) and highlights real UI elements.
// =====================================================

import { PLAY_MODES } from './gameLogic.js';

export function initTutorialGuide({
    getPlayMode,
    setPlayMode,
    connectFirstRope,
    enableKeyboardDemo,
    isFirstRopeConnected,
    openRoomLobby,
    openSettings,
    hasActiveRoom,
    onClose,
}) {
    const askModal = document.getElementById('guide-ask-modal');
    const askYesBtn = document.getElementById('guide-ask-yes-btn');
    const askNoBtn = document.getElementById('guide-ask-no-btn');
    const headerHelpBtn = document.getElementById('guide-open-btn');

    const stepOverlay = document.getElementById('guide-step-overlay');
    const spotlightRing = document.getElementById('guide-spotlight-ring');
    const stepCard = document.getElementById('guide-step-card');
    const stepBadgeEl = document.getElementById('guide-step-badge');
    const stepDotsEl = document.getElementById('guide-step-dots');
    const stepIconEl = document.getElementById('guide-step-icon');
    const stepTitleEl = document.getElementById('guide-step-title');
    const stepBodyEl = document.getElementById('guide-step-body');
    const stepActionsEl = document.getElementById('guide-step-actions');
    const prevBtn = document.getElementById('guide-prev-btn');
    const nextBtn = document.getElementById('guide-next-btn');
    const closeBtn = document.getElementById('guide-close-btn');

    if (!askModal || !stepOverlay) return;

    let currentStepIdx = 0;
    let currentSpotlightSelector = null;

    function updateSpotlightPosition() {
        if (!spotlightRing) return;
        if (!currentSpotlightSelector) {
            spotlightRing.classList.add('hidden');
            stepOverlay.classList.add('no-target-dim');
            return;
        }
        const el = document.querySelector(currentSpotlightSelector);
        if (!el || el.classList.contains('hidden')) {
            spotlightRing.classList.add('hidden');
            stepOverlay.classList.add('no-target-dim');
            return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
            spotlightRing.classList.add('hidden');
            stepOverlay.classList.add('no-target-dim');
            return;
        }
        const pad = 8;
        stepOverlay.classList.remove('no-target-dim');
        spotlightRing.classList.remove('hidden');
        spotlightRing.style.top = `${Math.max(2, rect.top - pad)}px`;
        spotlightRing.style.left = `${Math.max(2, rect.left - pad)}px`;
        spotlightRing.style.width = `${rect.width + pad * 2}px`;
        spotlightRing.style.height = `${rect.height + pad * 2}px`;
    }

    function clearSpotlight() {
        currentSpotlightSelector = null;
        if (spotlightRing) spotlightRing.classList.add('hidden');
        stepOverlay.classList.remove('no-target-dim');
    }

    function applySpotlight(selector) {
        currentSpotlightSelector = selector || null;
        updateSpotlightPosition();
    }

    function positionCardNearTarget(placement = 'center') {
        if (!stepCard) return;
        stepCard.dataset.placement = placement;
    }

    function buildSteps() {
        const isOnline = getPlayMode() === PLAY_MODES.ONLINE;

        return [
            {
                icon: '👋',
                title: '第一步：今天想怎麼玩？',
                spotlight: null,
                placement: 'center',
                renderBody() {
                    const mode = getPlayMode();
                    return `
                        <p class="guide-lead">請點選下面其中一種玩法（點一下就會幫你設定好喔！）：</p>
                        <div class="guide-mode-choices">
                            <button type="button" class="guide-choice-card ${mode === PLAY_MODES.ONLINE ? 'selected' : ''}" data-guide-mode="online">
                                <span class="choice-emoji">🌐</span>
                                <span class="choice-title">跟不同電腦的朋友連線比賽</span>
                                <span class="choice-desc">適合教室連線、跨班對抗（最多 12 人一起跳）</span>
                            </button>
                            <button type="button" class="guide-choice-card ${mode === PLAY_MODES.LOCAL ? 'selected' : ''}" data-guide-mode="local">
                                <span class="choice-emoji">🏠</span>
                                <span class="choice-title">只用這台電腦自己跳</span>
                                <span class="choice-desc">不用連網路房號，1～4 人在這台電腦前直接比賽</span>
                            </button>
                        </div>
                    `;
                },
                bindContentEvents(container) {
                    container.querySelectorAll('[data-guide-mode]').forEach((btn) => {
                        btn.addEventListener('click', () => {
                            const nextMode = btn.dataset.guideMode === 'local' ? PLAY_MODES.LOCAL : PLAY_MODES.ONLINE;
                            setPlayMode(nextMode);
                            renderCurrentStep();
                        });
                    });
                },
                renderActions: () => '',
            },
            {
                icon: '📡',
                title: '第二步：把藍牙跳繩連上電腦',
                spotlight: '#p1-connect-widget',
                placement: 'bottom-left',
                renderBody() {
                    const connected = isFirstRopeConnected();
                    return `
                        <ol class="guide-steps-list">
                            <li>先把你手上的跳繩手把<strong>打開電源</strong>（指示燈亮起）。</li>
                            <li>點發光框框裡的 <strong>「📡 連跳繩 1」</strong>（也可以直接點下方藍色按鈕）。</li>
                            <li>電腦跳出小視窗時，<strong>點一下跳繩的名字</strong>，再按<strong>「配對」</strong>就完成囉！</li>
                        </ol>
                        <div class="guide-status-pill ${connected ? 'ok' : ''}">
                            ${connected ? '✅ 太棒了！第 1 支跳繩已經連好囉！' : '💡 小提示：如果現在手邊沒有跳繩，可以點右邊「鍵盤試玩」先體驗！'}
                        </div>
                    `;
                },
                renderActions() {
                    return `
                        <button type="button" class="guide-inline-btn primary" id="guide-act-ble">📡 點我連第 1 支跳繩</button>
                        <button type="button" class="guide-inline-btn secondary" id="guide-act-kbd">⌨️ 沒跳繩？點我用鍵盤試玩</button>
                    `;
                },
                bindActionEvents(container) {
                    container.querySelector('#guide-act-ble')?.addEventListener('click', async () => {
                        await connectFirstRope();
                        renderCurrentStep();
                    });
                    container.querySelector('#guide-act-kbd')?.addEventListener('click', () => {
                        enableKeyboardDemo();
                        renderCurrentStep();
                    });
                },
            },
            isOnline
                ? {
                    icon: '🌐',
                    title: '第三步：選人數並開房間／加入比賽',
                    spotlight: '#lobby-open-btn',
                    placement: 'bottom',
                    renderBody: () => `
                        <p class="guide-lead">點左上角發光的 <strong>「🌐 選房間」</strong> 按鈕，照著視窗裡兩步做：</p>
                        <ul class="guide-steps-list">
                            <li><strong>① 先選這台電腦有幾人要跳</strong>（系統會自動依藍芽跳繩後 4 碼命名）。</li>
                            <li><strong>② 接著看你是「開新房」還是「加入別人」：</strong><br>
                                • <strong>👑 開新房間</strong>：選好幾秒 ➡️ 按 <strong>「🏠 開新房間」</strong> ➡️ 把 6 碼房號告訴朋友。<br>
                                • <strong>🎒 加入別人的房間（有兩種選擇）</strong>：<br>
                                  　1️⃣ <strong>輸入房號</strong>：輸入朋友給你的 6 個字房號，按 <strong>「🔑 加入」</strong>。<br>
                                  　2️⃣ <strong>點選已經開啟的房間</strong>：在下方「目前已開好的房間」列表直接點 <strong>「加入」</strong>！
                            </li>
                        </ul>
                    `,
                    renderActions: () => '',
                }
                : {
                    icon: '⚙️',
                    title: '第三步：調整人數與跳繩秒數',
                    spotlight: '#settings-open-btn',
                    placement: 'bottom',
                    renderBody: () => `
                        <p class="guide-lead">看右上角發光的 <strong>「⚙️ 設定」</strong> 按鈕：</p>
                        <ul class="guide-steps-list">
                            <li>可以選擇 <strong>1 人自己練習</strong>，或是 <strong>2～4 人同台比賽</strong>。</li>
                            <li>也可以拉動滑桿，決定每一場要跳幾秒鐘（預設 30 秒）。</li>
                        </ul>
                    `,
                    renderActions: () => `
                        <button type="button" class="guide-inline-btn secondary" id="guide-act-settings">⚙️ 看一下設定畫面</button>
                    `,
                    bindActionEvents(container) {
                        container.querySelector('#guide-act-settings')?.addEventListener('click', () => {
                            stopGuide({ notifyClose: false });
                            openSettings();
                        });
                    },
                },
            {
                icon: '🚀',
                title: '第四步：看上方大按鈕，一起倒數開跳！',
                spotlight: '.header-center',
                placement: 'bottom',
                renderBody: () => (isOnline
                    ? `
                        <ul class="guide-steps-list">
                            <li>進房間後，至少要有 <strong>2 個人</strong>才能開始比賽。</li>
                            <li>只有<strong>👑 開房間的房主</strong>需要按上方發光的 <strong>「🚀 開始比賽」</strong>！</li>
                            <li>參加的朋友不用按任何按鈕，只要握好跳繩，大家的電腦就會<strong>自動同步 3、2、1、GO!</strong></li>
                        </ul>
                    `
                    : `
                        <ul class="guide-steps-list">
                            <li>當這台電腦的跳繩都連好後，會自動跳出準備畫面。</li>
                            <li>按下黃色大按鈕 <strong>「🕹️ 點擊開始遊戲倒數」</strong>，倒數完看到 <strong>「GO!」</strong> 就可以開始跳囉！</li>
                        </ul>
                    `),
                renderActions: () => '',
            },
            {
                icon: '🏆',
                title: '第五步：看分數 & 房主一鍵「再比一次」！',
                spotlight: '#p1-panel .hud-widget-count',
                placement: 'bottom-left',
                renderBody: () => `
                    <ul class="guide-steps-list">
                        <li>跳繩時，左邊看<strong>速度（每秒幾下）</strong>，右邊看<strong>總共跳幾下</strong>；超過 4 個人時最右邊還會有<strong>全班排行榜</strong>！</li>
                        <li>時間到會頒發 <strong>🏆 第一名獎盃</strong>！</li>
                        <li>想再比一場超簡單：只要等<strong>房主按「🔄 再比一次」</strong>，所有人就會一起回到準備畫面，<strong>不用重連跳繩、也不用重打房號</strong>喔！</li>
                    </ul>
                `,
                renderActions: () => '',
            },
        ];
    }

    function renderCurrentStep() {
        const steps = buildSteps();
        const total = steps.length;
        currentStepIdx = Math.max(0, Math.min(total - 1, currentStepIdx));
        const step = steps[currentStepIdx];

        if (stepBadgeEl) stepBadgeEl.textContent = `教學步驟 ${currentStepIdx + 1} / ${total}`;
        if (stepDotsEl) {
            stepDotsEl.innerHTML = steps
                .map((_, idx) => `<span class="guide-dot ${idx === currentStepIdx ? 'active' : (idx < currentStepIdx ? 'done' : '')}"></span>`)
                .join('');
        }
        if (stepIconEl) stepIconEl.textContent = step.icon;
        if (stepTitleEl) stepTitleEl.textContent = step.title;
        if (stepBodyEl) {
            stepBodyEl.innerHTML = step.renderBody();
            step.bindContentEvents?.(stepBodyEl);
        }
        if (stepActionsEl) {
            const actionsHtml = step.renderActions ? step.renderActions() : '';
            stepActionsEl.innerHTML = actionsHtml;
            stepActionsEl.classList.toggle('hidden', !actionsHtml.trim());
            step.bindActionEvents?.(stepActionsEl);
        }

        if (prevBtn) {
            prevBtn.classList.toggle('hidden', currentStepIdx === 0);
        }
        if (nextBtn) {
            const isLast = currentStepIdx === total - 1;
            if (isLast) {
                const wantOpenLobby = getPlayMode() === PLAY_MODES.ONLINE && !hasActiveRoom();
                nextBtn.textContent = wantOpenLobby
                    ? '🎉 我學會了！打開「選房間」'
                    : '🎉 我學會了！開始玩吧！';
            } else {
                nextBtn.textContent = '下一步 ➡️';
            }
        }

        applySpotlight(step.spotlight);
        positionCardNearTarget(step.placement);
        requestAnimationFrame(() => nextBtn?.focus());
    }

    function startGuide() {
        askModal.classList.add('hidden');
        currentStepIdx = 0;
        stepOverlay.classList.remove('hidden');
        renderCurrentStep();
    }

    function stopGuide({ notifyClose = true } = {}) {
        const wasOpen = !askModal.classList.contains('hidden') || !stepOverlay.classList.contains('hidden');
        clearSpotlight();
        stepOverlay.classList.add('hidden');
        askModal.classList.add('hidden');
        if (wasOpen && notifyClose) {
            onClose?.();
        }
    }

    function openAskPrompt() {
        clearSpotlight();
        stepOverlay.classList.add('hidden');
        askModal.classList.remove('hidden');
        // Default selection is YES ("需要") — pre-focus so Enter/Space starts immediately
        requestAnimationFrame(() => askYesBtn?.focus());
    }

    askYesBtn?.addEventListener('click', startGuide);
    askNoBtn?.addEventListener('click', () => stopGuide());
    headerHelpBtn?.addEventListener('click', startGuide);
    closeBtn?.addEventListener('click', () => stopGuide());

    prevBtn?.addEventListener('click', () => {
        if (currentStepIdx > 0) {
            currentStepIdx--;
            renderCurrentStep();
        }
    });

    nextBtn?.addEventListener('click', () => {
        const steps = buildSteps();
        if (currentStepIdx < steps.length - 1) {
            currentStepIdx++;
            renderCurrentStep();
        } else {
            const shouldOpenLobby = getPlayMode() === PLAY_MODES.ONLINE && !hasActiveRoom();
            stopGuide({ notifyClose: !shouldOpenLobby });
            if (shouldOpenLobby) {
                openRoomLobby();
            }
        }
    });

    document.addEventListener('keydown', (e) => {
        if (!askModal.classList.contains('hidden')) {
            if (e.key === 'Escape') {
                e.preventDefault();
                stopGuide();
            } else if (e.key === 'Enter' && document.activeElement !== askNoBtn) {
                e.preventDefault();
                startGuide();
            }
            return;
        }

        if (!stepOverlay.classList.contains('hidden')) {
            if (e.key === 'Escape') {
                e.preventDefault();
                stopGuide();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                nextBtn?.click();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                prevBtn?.click();
            }
        }
    });

    window.addEventListener('resize', () => {
        if (!stepOverlay.classList.contains('hidden')) {
            updateSpotlightPosition();
        }
    });

    // Always ask on every page load, with "需要" focused by default
    openAskPrompt();

    return {
        openAskPrompt,
        startGuide,
        stopGuide,
        isOpen() {
            return !askModal.classList.contains('hidden') || !stepOverlay.classList.contains('hidden');
        },
        refreshIfOpen() {
            if (!stepOverlay.classList.contains('hidden')) {
                renderCurrentStep();
            }
        },
    };
}

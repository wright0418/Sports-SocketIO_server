import {
    DEFAULT_GAME_CONFIG,
    GAME_PHASES,
    LAYOUT_MODES,
    PLAYER_INDICES,
    PLAY_MODES,
    assignArenaSlots,
    buildAutoPlayerName,
    computeRemainingSeconds,
    createInitialPlayers,
    extractBleSuffix,
    formatTimer,
    getActivePlayerIndices,
    getBleDeviceName as resolveBleDeviceName,
    getConnectedAndEligibleIndices,
    getConnectedIndices as selectConnectedIndices,
    getDeviceTotalUpdate,
    getSeatTheme,
    normalizeServerUrl,
    parseDeviceTotalLine,
    resetRoundState,
    resolveArenaLayoutClass,
    resolveFirstPlace,
} from './gameLogic.js?v=1.1.0';
import { createI18n } from './i18n.js?v=1.1.0';
import { JumpNetworkClient } from './networkClient.js?v=1.1.0';
import { initTutorialGuide } from './tutorialGuide.js?v=1.1.0';

// --- STORAGE KEYS ---
const STORAGE_KEYS = Object.freeze({
    PERF_MODE: 'jump4_performance_mode',
    SERVER_URL: 'jump4_server_url',
    PLAY_MODE: 'jump4_play_mode',
    LAYOUT_MODE: 'jump4_layout_mode',
    BGM_MUTED: 'jump4_bgm_muted',
});

// --- GLOBAL STATE ---
let gamePhase = GAME_PHASES.SETUP;
let configuredDuration = DEFAULT_GAME_CONFIG.duration;
let targetPlayerCount = DEFAULT_GAME_CONFIG.playerCount;
let playMode = localStorage.getItem(STORAGE_KEYS.PLAY_MODE) || DEFAULT_GAME_CONFIG.playMode;
let layoutMode = localStorage.getItem(STORAGE_KEYS.LAYOUT_MODE) || DEFAULT_GAME_CONFIG.layoutMode;
let savedServerUrl = normalizeServerUrl(localStorage.getItem(STORAGE_KEYS.SERVER_URL) || DEFAULT_GAME_CONFIG.serverUrl);
let bgmMuted = localStorage.getItem(STORAGE_KEYS.BGM_MUTED) === 'true';

let timeLeft = configuredDuration;
let timerInterval = null;
let countdownInterval = null;
let animationFrame = null;
let isGridMode = false;
let currentRoom = null;
let latestRemoteScores = new Map();
let activeArenaSlots = [];
let lastLeaderboardSignature = '';
let lastWaitingListSignature = '';
let tutorialGuide = null;

// --- PERFORMANCE MODE ---
const PERFORMANCE_MODES = Object.freeze({
    AUTO: 'auto',
    QUALITY: 'quality',
    SMOOTH: 'smooth',
});

const normalizePerformanceMode = (mode) => (
    mode === PERFORMANCE_MODES.AUTO || mode === PERFORMANCE_MODES.SMOOTH || mode === PERFORMANCE_MODES.QUALITY
        ? mode
        : PERFORMANCE_MODES.AUTO
);

const detectDeviceSuggestedPerformanceMode = () => {
    const viewportWidth = window.innerWidth || 0;
    const viewportHeight = window.innerHeight || 0;
    const area = viewportWidth * viewportHeight;
    const maxSide = Math.max(viewportWidth, viewportHeight);
    const isAndroid = /Android/i.test(navigator.userAgent || '');
    const coarsePointer = typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)').matches
        : false;
    const prefersReducedMotion = typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    const androidLargeScreen = isAndroid && coarsePointer && (maxSide >= 1100 || area >= 900000);
    return (prefersReducedMotion || androidLargeScreen) ? PERFORMANCE_MODES.SMOOTH : PERFORMANCE_MODES.QUALITY;
};

const resolveEffectivePerformanceMode = (mode) => (
    mode === PERFORMANCE_MODES.AUTO
        ? detectDeviceSuggestedPerformanceMode()
        : (mode === PERFORMANCE_MODES.SMOOTH ? PERFORMANCE_MODES.SMOOTH : PERFORMANCE_MODES.QUALITY)
);

const readStoredPerformanceMode = () => {
    try {
        const value = localStorage.getItem(STORAGE_KEYS.PERF_MODE);
        return value === PERFORMANCE_MODES.AUTO || value === PERFORMANCE_MODES.SMOOTH || value === PERFORMANCE_MODES.QUALITY
            ? value
            : null;
    } catch (_) {
        return null;
    }
};

let performanceMode = readStoredPerformanceMode() || PERFORMANCE_MODES.AUTO;
let effectivePerformanceMode = PERFORMANCE_MODES.QUALITY;

const perfProfile = {
    lowPowerMode: false,
    canvasScale: 1,
    particleBurst: 10,
    maxParticles: 220,
    particleFade: 0.03,
    ropeShadowBlur: 15,
    ropeLineWidth: 4,
    hudUpdateIntervalMs: 50,
};

const buildPerformanceProfile = (mode) => {
    const smooth = mode === PERFORMANCE_MODES.SMOOTH;
    return smooth
        ? {
            lowPowerMode: true,
            canvasScale: 0.72,
            particleBurst: 4,
            maxParticles: 70,
            particleFade: 0.048,
            ropeShadowBlur: 0,
            ropeLineWidth: 3.5,
            hudUpdateIntervalMs: 110,
        }
        : {
            lowPowerMode: false,
            canvasScale: 1,
            particleBurst: 10,
            maxParticles: 220,
            particleFade: 0.03,
            ropeShadowBlur: 15,
            ropeLineWidth: 4,
            hudUpdateIntervalMs: 50,
        };
};

// --- BLE CONSTANTS ---
const BLE_SERVICE_UUID = '524cacc0-3c17-d293-8e48-14fe2e4da212';
const BLE_TX_UUID = '0000d002-0000-1000-8000-00805f9b34fb';
const BLE_RX_UUID = '0000d001-0000-1000-8000-00805f9b34fb';
const decoder = new TextDecoder('utf-8');
const encoder = new TextEncoder();

// --- PLAYERS & NETWORK ---
const players = createInitialPlayers();
const network = new JumpNetworkClient();
const syncingLocalPlayerIndices = new Set();
const pendingSyncPlayerIndices = new Set();

// --- DOM ELEMENTS ---
const arena = document.getElementById('arena');
const timerEl = document.getElementById('timer');
const startBtn = document.getElementById('start-btn');
const modal = document.getElementById('game-over-modal');
const winnerText = document.getElementById('winner-text');
const restartBtn = document.getElementById('restart-btn');
const rePairBtn = document.getElementById('re-pair-btn');
const readyOverlay = document.getElementById('ready-overlay');
const readyCountdownEl = document.getElementById('ready-countdown');
const bgMusic = document.getElementById('bg-music');
const bgmToggleBtn = document.getElementById('bgm-toggle-btn');

const netStatusDot = document.getElementById('net-status-dot');
const netStatusText = document.getElementById('net-status-text');
const roomBadge = document.getElementById('room-badge');
const roomBadgeText = document.getElementById('room-badge-text');
const roomStatusBanner = document.getElementById('room-status-banner');
const roomBannerText = document.getElementById('room-banner-text');
const roomWaitingList = document.getElementById('room-waiting-list');
const liveLeaderboard = document.getElementById('live-leaderboard');
const leaderboardTitle = document.getElementById('leaderboard-title');
const leaderboardList = document.getElementById('leaderboard-list');
const readyTitleEl = document.getElementById('ready-title');
const overlayCancelBtn = document.getElementById('overlay-cancel-btn');
const autoRestartHint = document.getElementById('auto-restart-hint');
const durationLockHint = document.getElementById('duration-lock-hint');

// Lobby Modal DOM
const lobbyModal = document.getElementById('lobby-modal');
const lobbyServerUrlInput = document.getElementById('lobby-server-url');
const lobbyConnectBtn = document.getElementById('lobby-connect-btn');
const lobbyKeyboardBtn = document.getElementById('lobby-keyboard-btn');
const lobbyConnMeta = document.getElementById('lobby-conn-meta');
const lobbyRoomActions = document.getElementById('lobby-room-actions');
const lobbyCurrentRoom = document.getElementById('lobby-current-room');
const lobbyCurrentCode = document.getElementById('lobby-current-code');
const lobbyCurrentStatus = document.getElementById('lobby-current-status');
const lobbyMemberList = document.getElementById('lobby-member-list');
const lobbyPlayerPreviewList = document.getElementById('lobby-player-preview-list');
const lobbyHostStartBtn = document.getElementById('lobby-host-start-btn');
const lobbyLeaveRoomBtn = document.getElementById('lobby-leave-room-btn');
const lobbyRoomsList = document.getElementById('lobby-rooms-list');
const lobbyCreateRoomBtn = document.getElementById('lobby-create-room-btn');
const lobbyJoinCodeInput = document.getElementById('lobby-join-code-input');
const lobbyJoinCodeBtn = document.getElementById('lobby-join-code-btn');
const lobbySpectatorToggle = document.getElementById('lobby-spectator-toggle');

// Settings Modal DOM
const settingsModal = document.getElementById('settings-modal');
const playerCountSelect = document.getElementById('player-count-select');
const performanceModeSelect = document.getElementById('performance-mode-select');
const timeSliderTab = document.getElementById('time-slider-tab');
const timeDisplayTab = document.getElementById('time-display-tab');

const i18n = createI18n();
const t = (key, params = {}) => i18n.t(key, params);

const uiByPlayer = Object.freeze(
    PLAYER_INDICES.reduce((acc, idx) => {
        acc[idx] = {
            panel: document.getElementById(`p${idx}-panel`),
            trophy: document.getElementById(`p${idx}-trophy`),
            roleTag: document.getElementById(`p${idx}-role-tag`),
            topName: document.getElementById(`p${idx}-top-name`),
            core: document.getElementById(`p${idx}-core`),
            avatar: document.getElementById(`p${idx}-avatar`),
            coreLabel: document.getElementById(`p${idx}-core-label`),
            label: document.getElementById(`p${idx}-label`),
            connStatus: document.getElementById(`p${idx}-conn-status`),
            connectBtn: document.getElementById(`p${idx}-connect-btn`),
            connectWidget: document.getElementById(`p${idx}-connect-widget`),
            hudSpeed: document.getElementById(`p${idx}-speed`),
            hudCount: document.getElementById(`p${idx}-count`),
            hudBar: document.getElementById(`p${idx}-bar`),
            readyBox: document.getElementById(`p${idx}-ready-box`),
            bleBadge: document.getElementById(`p${idx}-ble-badge`),
        };
        return acc;
    }, {}),
);

const getUI = (idx) => uiByPlayer[idx];

// --- PERFORMANCE MODE APPLICATION ---
function applyPerformanceMode(mode, { persist = true, resizeCanvases = true } = {}) {
    performanceMode = normalizePerformanceMode(mode);
    effectivePerformanceMode = resolveEffectivePerformanceMode(performanceMode);
    Object.assign(perfProfile, buildPerformanceProfile(effectivePerformanceMode));
    document.body.classList.toggle('perf-lite', perfProfile.lowPowerMode);

    if (persist) {
        try { localStorage.setItem(STORAGE_KEYS.PERF_MODE, performanceMode); } catch (_) { /* ignore */ }
    }

    PLAYER_INDICES.forEach((idx) => {
        const playerObj = players[idx]?.obj;
        if (!playerObj) return;
        playerObj.renderScale = perfProfile.canvasScale;
        if (resizeCanvases) playerObj.resizeCanvas();
    });
}

let perfResizeTimer = null;
function scheduleAutoPerformanceRefresh(delayMs = 180) {
    if (performanceMode !== PERFORMANCE_MODES.AUTO) return;
    if (perfResizeTimer) clearTimeout(perfResizeTimer);
    perfResizeTimer = setTimeout(() => applyPerformanceMode(PERFORMANCE_MODES.AUTO, { persist: false }), delayMs);
}

applyPerformanceMode(performanceMode, { persist: false, resizeCanvases: false });

// --- BGM CONTROLS ---
function updateBgmButtonUI() {
    if (!bgmToggleBtn) return;
    bgmToggleBtn.textContent = bgmMuted ? '🔇' : '🔊';
    if (bgMusic) bgMusic.muted = bgmMuted;
}

if (bgmToggleBtn) {
    bgmToggleBtn.addEventListener('click', () => {
        bgmMuted = !bgmMuted;
        localStorage.setItem(STORAGE_KEYS.BGM_MUTED, String(bgmMuted));
        updateBgmButtonUI();
        if (!bgmMuted && gamePhase === GAME_PHASES.PLAYING && bgMusic) {
            bgMusic.play().catch(() => {});
        }
    });
}
updateBgmButtonUI();

// --- AUDIO BUZZER ---
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function playBuzzer(type) {
    try {
        if (!audioCtx) audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        if (type === 'countdown') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(440, audioCtx.currentTime);
            gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.18);
        } else if (type === 'start') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(880, audioCtx.currentTime);
            gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.5);
        }
    } catch (_) { /* ignore */ }
}

function detachBleListeners(p) {
    if (p.txChar && p.onDataInput) {
        try { p.txChar.removeEventListener('characteristicvaluechanged', p.onDataInput); } catch (_) { /* ignore */ }
    }
    if (p.device && p.onGattDisconnected && typeof p.device.removeEventListener === 'function') {
        try { p.device.removeEventListener('gattserverdisconnected', p.onGattDisconnected); } catch (_) { /* ignore */ }
    }
    p.onDataInput = null;
    p.onGattDisconnected = null;
}

// --- AUTO-NAME, ROOM SEAT COLOR & BLE READINESS HELPERS ---
function getEffectiveLocalSeatIndex(idx) {
    const seat = players[idx]?.seatIndex;
    return Number.isInteger(seat) && seat >= 1 ? seat : idx;
}

function refreshLocalPlayerIdentity(idx) {
    const p = players[idx];
    if (!p) return;
    const seatIndex = playMode === PLAY_MODES.ONLINE && currentRoom ? p.seatIndex : null;
    p.displayName = buildAutoPlayerName({
        seatIndex,
        localIndex: idx,
        bleSuffix: p.bleSuffix,
        virtualCode: p.virtualCode,
        isSimulated: p.isSimulated,
    });
    const theme = getSeatTheme(getEffectiveLocalSeatIndex(idx));
    p.color = theme.color;
}

function getRoomPlayerSeatIndex(roomPlayer, fallbackIndex = 1) {
    if (Number.isInteger(roomPlayer?.seatIndex) && roomPlayer.seatIndex >= 1) {
        return roomPlayer.seatIndex;
    }
    if (currentRoom?.players && roomPlayer?.playerId) {
        const nonSpec = currentRoom.players.filter((rp) => rp.role !== 'SPECTATOR');
        const pos = nonSpec.findIndex((rp) => rp.playerId === roomPlayer.playerId);
        if (pos >= 0) return pos + 1;
    }
    return fallbackIndex;
}

function isRoomPlayerBleConnected(roomPlayer) {
    if (!roomPlayer) return false;
    if (typeof roomPlayer.deviceConnected === 'boolean') {
        return roomPlayer.deviceConnected;
    }
    return Boolean(roomPlayer.ready);
}

function getWaitingBlePlayers(room) {
    if (!room?.players) return [];
    return room.players.filter((rp) => rp.role !== 'SPECTATOR' && !isRoomPlayerBleConnected(rp));
}

function applyPanelTheme(slotNum, seatIndex) {
    const ui = getUI(slotNum);
    const theme = getSeatTheme(seatIndex);
    if (ui?.panel) {
        ui.panel.style.setProperty('--slot-color', theme.color);
        ui.panel.style.setProperty('--slot-glow', theme.glow);
        ui.panel.style.setProperty('--slot-border', theme.border);
    }
    const pObj = players[slotNum]?.obj;
    if (pObj && pObj.color !== theme.color) {
        pObj.color = theme.color;
        if (!animationFrame) {
            pObj.drawStaticIdleFrame();
        }
    }
    return theme;
}

function updatePanelBleBadge(ui, connected) {
    if (!ui?.bleBadge) return;
    const hideDuringPlay = gamePhase === GAME_PHASES.PLAYING;
    ui.bleBadge.classList.toggle('hidden', hideDuringPlay);
    if (hideDuringPlay) return;
    ui.bleBadge.classList.toggle('connected', Boolean(connected));
    ui.bleBadge.classList.toggle('waiting', !connected);
    ui.bleBadge.textContent = connected ? '🟢 跳繩已連線' : '🔴 等待藍芽連線';
}

async function syncLocalPlayerStateToServer(idx) {
    const p = players[idx];
    if (!p) return;
    refreshLocalPlayerIdentity(idx);
    if (playMode !== PLAY_MODES.ONLINE || !network.isConnected || !p.sdkPlayerId) return;
    if (syncingLocalPlayerIndices.has(idx)) {
        pendingSyncPlayerIndices.add(idx);
        return;
    }
    syncingLocalPlayerIndices.add(idx);

    const deviceId = p.device?.name || (p.isSimulated ? `SIM_${idx}` : `PENDING_${idx}`);
    try {
        const roomPlayer = currentRoom?.players?.find((rp) => rp.playerId === p.sdkPlayerId) || null;
        const needsName = !roomPlayer || roomPlayer.displayName !== p.displayName;
        if (needsName) {
            await network.registerLocalPlayer({
                playerId: p.sdkPlayerId,
                displayName: p.displayName,
                deviceId: p.connected ? deviceId : (p.bleSuffix ? deviceId : null),
            });
        }

        const needsDevice = !roomPlayer || isRoomPlayerBleConnected(roomPlayer) !== Boolean(p.connected);
        if (needsDevice) {
            await network.updateDeviceStatus({
                deviceId,
                connectionStatus: p.connected ? 'CONNECTED' : 'DISCONNECTED',
                assignedPlayerId: p.sdkPlayerId,
            });
        }

        if (
            currentRoom &&
            !isSpectatingCurrentRoom() &&
            (currentRoom.status === 'WAITING' || currentRoom.status === 'READY')
        ) {
            const latestRoomPlayer = currentRoom.players?.find((rp) => rp.playerId === p.sdkPlayerId);
            if (!latestRoomPlayer || Boolean(latestRoomPlayer.ready) !== Boolean(p.connected)) {
                await network.setPlayerReady(p.sdkPlayerId, Boolean(p.connected));
            }
        }
    } catch (err) {
        console.warn(`[P${idx}] syncLocalPlayerStateToServer failed:`, err);
    } finally {
        syncingLocalPlayerIndices.delete(idx);
        if (pendingSyncPlayerIndices.delete(idx)) {
            void syncLocalPlayerStateToServer(idx);
        }
    }
}

function syncRoomSeatAssignments(room) {
    if (!room?.players) return;
    const activeIndices = getActivePlayerIndices(targetPlayerCount);
    for (const idx of activeIndices) {
        const p = players[idx];
        if (!p.sdkPlayerId) continue;
        const roomPlayer = room.players.find((rp) => rp.playerId === p.sdkPlayerId);
        if (!roomPlayer || roomPlayer.role === 'SPECTATOR') {
            p.seatIndex = null;
            continue;
        }
        p.seatIndex = getRoomPlayerSeatIndex(roomPlayer, idx);
        refreshLocalPlayerIdentity(idx);

        const needsNameSync = roomPlayer.displayName !== p.displayName;
        const serverBle = isRoomPlayerBleConnected(roomPlayer);
        const needsBleSync =
            (room.status === 'WAITING' || room.status === 'READY') &&
            (serverBle !== Boolean(p.connected) || Boolean(roomPlayer.ready) !== Boolean(p.connected));

        if (needsNameSync || needsBleSync) {
            void syncLocalPlayerStateToServer(idx);
        }
    }
}

function renderLobbyPlayerPreview() {
    if (!lobbyPlayerPreviewList) return;
    const activeIndices = getActivePlayerIndices(targetPlayerCount);
    const frag = document.createDocumentFragment();
    activeIndices.forEach((idx) => {
        refreshLocalPlayerIdentity(idx);
        const p = players[idx];
        const theme = getSeatTheme(getEffectiveLocalSeatIndex(idx));
        const chip = document.createElement('div');
        chip.className = 'lobby-player-preview-chip';
        chip.style.setProperty('--chip-color', theme.color);
        chip.style.setProperty('--chip-border', theme.border);

        const nameWrap = document.createElement('span');
        nameWrap.className = 'lobby-player-preview-name';
        const dot = document.createElement('span');
        dot.className = 'player-color-dot';
        dot.style.setProperty('--dot-color', theme.color);
        const label = document.createElement('span');
        label.textContent = p.displayName;
        nameWrap.append(dot, label);

        const status = document.createElement('span');
        status.className = `lobby-player-preview-status ${p.connected ? 'connected' : 'waiting'}`;
        status.textContent = p.connected ? '🟢 已連跳繩' : '🔴 待連藍芽';

        chip.append(nameWrap, status);
        frag.appendChild(chip);
    });
    lobbyPlayerPreviewList.replaceChildren(frag);
}

// --- BLE CONNECTION ---
async function connectDevice(idx) {
    const p = players[idx];
    if (!navigator.bluetooth) {
        alert(t('notSupportedBluetooth'));
        return;
    }

    if (p.connected && p.device?.gatt?.connected) {
        if (!confirm(t('reconnectConfirm', { index: idx }))) return;
        detachBleListeners(p);
        try { await p.device.gatt.disconnect(); } catch (_) { /* ignore */ }
    }

    try {
        const device = await navigator.bluetooth.requestDevice({ filters: [{ services: [BLE_SERVICE_UUID] }] });
        for (const otherIdx of PLAYER_INDICES) {
            if (otherIdx !== idx && players[otherIdx].device && players[otherIdx].device.id === device.id) {
                alert(t('deviceInUse'));
                return;
            }
        }

        detachBleListeners(p);

        const server = await device.gatt.connect();
        const service = await server.getPrimaryService(BLE_SERVICE_UUID);
        const txChar = await service.getCharacteristic(BLE_TX_UUID);
        await txChar.startNotifications();

        p.onDataInput = (e) => handleDataInput(idx, e.target.value);
        txChar.addEventListener('characteristicvaluechanged', p.onDataInput);
        p.txChar = txChar;

        const rxChar = await service.getCharacteristic(BLE_RX_UUID);
        p.rxChar = rxChar;

        p.onGattDisconnected = () => {
            p.connected = false;
            p.isSimulated = false;
            p.txChar = null;
            p.rxChar = null;
            refreshLocalPlayerIdentity(idx);
            void syncLocalPlayerStateToServer(idx);
            refreshConnectionDisplays();
            updateLayoutForPhase();
            renderLobbyPlayerPreview();
        };
        device.addEventListener('gattserverdisconnected', p.onGattDisconnected);

        p.device = device;
        p.connected = true;
        p.isSimulated = false;
        const suffix = extractBleSuffix(device.name);
        if (suffix) p.bleSuffix = suffix;
        refreshLocalPlayerIdentity(idx);
        await syncLocalPlayerStateToServer(idx);
        refreshConnectionDisplays();
        updateLayoutForPhase();
        renderLobbyPlayerPreview();
    } catch (e) {
        console.warn(`[P${idx}] BLE connect failed:`, e.message);
    }
}

function handleDataInput(idx, value) {
    if (gamePhase === GAME_PHASES.ENDED) return;
    const str = decoder.decode(value);
    const p = players[idx];

    p.buffer += str;
    if (p.buffer.includes('\n')) {
        const lines = p.buffer.split('\n');
        p.buffer = lines.pop();
        for (const line of lines) {
            processLine(idx, line.trim());
        }
    } else if (p.buffer.length > 50) {
        p.buffer = '';
    }
}

function processLine(idx, line) {
    if (!line) return;
    const deviceTotal = parseDeviceTotalLine(line);
    if (deviceTotal !== null) {
        const pObj = players[idx].obj;
        const update = getDeviceTotalUpdate(pObj.count, deviceTotal);
        if (update.type === 'increment' && gamePhase === GAME_PHASES.PLAYING) {
            triggerLocalPlayerJump(idx, update.diff);
        } else if (update.type === 'reset') {
            pObj.count = update.nextCount;
            const ui = getUI(idx);
            if (ui.hudCount) ui.hudCount.textContent = String(pObj.count);
        }
    } else if (line === 'JUMP') {
        if (gamePhase === GAME_PHASES.PLAYING) triggerLocalPlayerJump(idx, 1);
    } else if (line === 'READY') {
        const p = players[idx];
        const ui = getUI(idx);
        if (gamePhase === GAME_PHASES.COUNTDOWN && ui.readyBox) {
            const deviceName = getBleDeviceName(idx);
            ui.readyBox.textContent = t('readyCardReady', { index: idx, name: deviceName });
            ui.readyBox.style.borderColor = p.color;
            ui.readyBox.style.boxShadow = `0 0 10px ${p.color}`;
        }
    }
}

async function sendToDevice(idx, cmd) {
    const p = players[idx];
    if (p.connected && p.rxChar) {
        try {
            await p.rxChar.writeValueWithoutResponse(encoder.encode(cmd));
        } catch (e) {
            console.warn(`[P${idx}] BLE send failed:`, e);
        }
    }
}

function getBleDeviceName(idx) {
    return resolveBleDeviceName(players[idx], idx);
}

function getConnectedAndLoggedInIndices() {
    return getConnectedAndEligibleIndices(players, { targetPlayerCount });
}

// --- PLAYER CLASS (CANVAS & CORE ANIMATION) ---
class Player {
    constructor(id) {
        this.ctxObj = players[id];
        this.id = id;
        this.canvas = document.getElementById(this.ctxObj.canvasId);
        this.ctx = this.canvas ? this.canvas.getContext('2d', { alpha: true, desynchronized: true }) : null;
        this.core = document.getElementById(this.ctxObj.coreId);
        this.color = this.ctxObj.color;
        this.ui = getUI(this.id);
        this.renderScale = perfProfile.canvasScale;
        this.lastHudRenderTs = 0;
        this.lastHudSpeedText = '';
        this.lastHudBarPct = -1;
        this.jumpAnimation = null;

        this.count = 0;
        this.jumpHistory = [];
        this.speed = 0;
        this.particles = [];
        this.ropeAngle = Math.PI / 2;
        this.resizeCanvas();
    }

    resizeCanvas() {
        if (!this.canvas) return;
        const parent = this.canvas.parentElement;
        if (parent) {
            const nextWidth = Math.max(1, Math.floor(parent.clientWidth * this.renderScale));
            const nextHeight = Math.max(1, Math.floor(parent.clientHeight * this.renderScale));
            if (this.canvas.width !== nextWidth) this.canvas.width = nextWidth;
            if (this.canvas.height !== nextHeight) this.canvas.height = nextHeight;
            if (!animationFrame) {
                this.drawStaticIdleFrame();
            }
        }
    }

    resetHudCache() {
        this.lastHudRenderTs = 0;
        this.lastHudSpeedText = '';
        this.lastHudBarPct = -1;
        this.ropeAngle = Math.PI / 2;
    }

    drawStaticIdleFrame() {
        if (!this.ctx || !this.canvas) return;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawRope();
    }

    jump(delta = 1) {
        const safeDelta = Math.max(1, Math.floor(Number(delta) || 1));
        this.count += safeDelta;
        const now = performance.now();
        const historyPushCount = Math.min(safeDelta, 12);
        for (let i = 0; i < historyPushCount; i++) {
            this.jumpHistory.push(now);
        }
        this.animateJumpVisual();
        if (this.ui.hudCount) this.ui.hudCount.textContent = String(this.count);
    }

    animateJumpVisual() {
        this.spawnParticles();
        ensureRenderLoopRunning();
        if (this.core && typeof this.core.animate === 'function') {
            if (this.jumpAnimation) this.jumpAnimation.cancel();
            this.jumpAnimation = this.core.animate([
                { transform: 'translate(-50%, -50%) scale(1, 1)' },
                { transform: 'translate(-50%, -44%) scale(1.08, 0.92)', offset: 0.2 },
                { transform: 'translate(-50%, -62%) scale(0.96, 1.06)', offset: 0.5 },
                { transform: 'translate(-50%, -48%) scale(1.04, 0.96)', offset: 0.8 },
                { transform: 'translate(-50%, -50%) scale(1, 1)' },
            ], {
                duration: 200,
                easing: 'ease-in-out',
            });
            this.jumpAnimation.onfinish = () => {
                this.jumpAnimation = null;
            };
        }
    }

    spawnParticles() {
        if (!this.canvas) return;
        const burst = perfProfile.particleBurst;
        if (this.particles.length > perfProfile.maxParticles - burst) {
            const overflow = this.particles.length - (perfProfile.maxParticles - burst);
            if (overflow > 0) this.particles.splice(0, overflow);
        }

        const cx = this.canvas.width / 2;
        const cy = this.canvas.height * 0.78;
        for (let i = 0; i < burst; i++) {
            this.particles.push({
                x: cx,
                y: cy,
                vx: ((Math.random() - 0.5) * 8) * this.renderScale,
                vy: ((Math.random() - 1) * 8 - 2) * this.renderScale,
                alpha: 1,
                size: 4 * this.renderScale,
                color: this.color,
            });
        }
    }

    update(now = performance.now(), { externalSpeed = null } = {}) {
        if (externalSpeed !== null) {
            this.speed = externalSpeed;
        } else {
            let expiredCount = 0;
            while (expiredCount < this.jumpHistory.length && now - this.jumpHistory[expiredCount] > 5000) {
                expiredCount++;
            }
            if (expiredCount > 0) {
                this.jumpHistory.splice(0, expiredCount);
            }
            const windowSz = 2000;
            let recent = 0;
            for (let i = this.jumpHistory.length - 1; i >= 0; i--) {
                if (now - this.jumpHistory[i] <= windowSz) recent++;
                else break;
            }
            this.speed = recent / (windowSz / 1000);
        }

        if (now - this.lastHudRenderTs >= perfProfile.hudUpdateIntervalMs) {
            const speedText = this.speed.toFixed(1);
            if (this.ui.hudSpeed && speedText !== this.lastHudSpeedText) {
                this.ui.hudSpeed.textContent = speedText;
                this.lastHudSpeedText = speedText;
            }
            if (this.ui.hudBar) {
                const pctRounded = Math.round(Math.min((this.speed / 5) * 100, 100));
                if (pctRounded !== this.lastHudBarPct) {
                    this.ui.hudBar.style.width = `${pctRounded}%`;
                    this.lastHudBarPct = pctRounded;
                }
            }
            this.lastHudRenderTs = now;
        }

        if (this.speed > 0.1) {
            this.ropeAngle += (0.2 + this.speed * 0.05);
        } else {
            const target = Math.PI / 2;
            this.ropeAngle = this.ropeAngle % (Math.PI * 2);
            this.ropeAngle += (target - this.ropeAngle) * 0.1;
        }

        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.drawRope();
            let writeIdx = 0;
            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.alpha -= perfProfile.particleFade;
                if (p.alpha > 0) {
                    this.particles[writeIdx++] = p;
                    this.ctx.globalAlpha = p.alpha;
                    this.ctx.fillStyle = p.color;
                    this.ctx.beginPath();
                    this.ctx.arc(p.x, p.y, p.size ?? (4 * this.renderScale), 0, Math.PI * 2);
                    this.ctx.fill();
                }
            }
            this.particles.length = writeIdx;
            this.ctx.globalAlpha = 1;
        }
    }

    drawRope() {
        const w = this.canvas.width;
        const h = this.canvas.height;
        const imgCenterX = w * 0.5;
        const scale = isGridMode ? 0.58 : 1.0;
        const unit = this.renderScale * scale;
        const imgCenterY = h * (isGridMode ? 0.50 : 0.52);

        const anchorY = imgCenterY - (20 * unit);
        const anchorXOffset = 130 * unit;
        const radius = 250 * unit;

        const startX = imgCenterX - anchorXOffset;
        const endX = imgCenterX + anchorXOffset;
        const ropeY = Math.sin(this.ropeAngle) * radius;
        const isBehind = ropeY < 0;
        const midY = anchorY + ropeY;

        this.ctx.beginPath();
        this.ctx.moveTo(startX, anchorY);
        this.ctx.quadraticCurveTo(imgCenterX, midY, endX, anchorY);
        this.ctx.lineWidth = perfProfile.ropeLineWidth * this.renderScale;
        this.ctx.strokeStyle = '#FFFFFF';
        this.ctx.shadowColor = this.color;
        this.ctx.shadowBlur = perfProfile.ropeShadowBlur * this.renderScale;
        this.ctx.lineCap = 'round';
        this.ctx.globalAlpha = isBehind ? 0.3 : 1.0;
        this.ctx.stroke();

        this.ctx.shadowBlur = 0;
        this.ctx.globalAlpha = 1.0;
    }
}

PLAYER_INDICES.forEach((idx) => {
    players[idx].obj = new Player(idx);
});

// --- LOCAL JUMP + ONLINE TICK EMISSION ---
function triggerLocalPlayerJump(idx, jumpDelta = 1) {
    const p = players[idx];
    if (!p?.obj || gamePhase !== GAME_PHASES.PLAYING) return;
    p.obj.jump(jumpDelta);

    if (playMode === PLAY_MODES.ONLINE && network.isConnected && p.sdkPlayerId) {
        const rpm = Math.min(600, Math.round(p.obj.speed * 60));
        network.emitJumpTick(p.sdkPlayerId, {
            totalJumps: p.obj.count,
            rpm,
            energy: p.obj.count * 2,
        });
    }
}

function getLocalSdkPlayerIdSet() {
    const set = new Set();
    for (const idx of PLAYER_INDICES) {
        if (players[idx].sdkPlayerId) set.add(players[idx].sdkPlayerId);
    }
    return set;
}

function isSpectatingCurrentRoom() {
    if (!currentRoom || !network.clientInstanceId) return false;
    const myEntries = (currentRoom.players || []).filter(
        (rp) => rp.clientInstanceId === network.clientInstanceId,
    );
    return myEntries.length > 0 && myEntries.every((rp) => rp.role === 'SPECTATOR');
}

// --- WINNER TROPHIES & HUD ---
function clearWinnerTrophies() {
    PLAYER_INDICES.forEach((idx) => {
        const ui = getUI(idx);
        if (ui.trophy) ui.trophy.classList.add('hidden');
        if (ui.panel) ui.panel.classList.remove('first-place');
    });
}

function markFirstPlace(winnerIndices) {
    clearWinnerTrophies();
    winnerIndices.forEach((idx) => {
        const ui = getUI(idx);
        if (ui?.trophy) ui.trophy.classList.remove('hidden');
        if (ui?.panel) ui.panel.classList.add('first-place');
    });
}

function resetScoreDisplays() {
    PLAYER_INDICES.forEach((idx) => {
        const ui = getUI(idx);
        const pObj = players[idx].obj;
        resetRoundState(pObj);
        pObj.resetHudCache();
        pObj.drawStaticIdleFrame();
        if (ui.hudCount) ui.hudCount.textContent = '0';
        if (ui.hudSpeed) ui.hudSpeed.textContent = '0.0';
        if (ui.hudBar) ui.hudBar.style.width = '0%';
    });
    latestRemoteScores.clear();
    lastLeaderboardSignature = '';
}

function refreshConnectionDisplays() {
    PLAYER_INDICES.forEach((idx) => {
        const p = players[idx];
        const ui = getUI(idx);
        if (ui.connStatus) {
            if (p.connected) {
                const deviceName = getBleDeviceName(idx);
                ui.connStatus.textContent = `✅ ${deviceName}`;
                ui.connStatus.style.color = '#4ade80';
            } else {
                ui.connStatus.textContent = t('disconnected');
                ui.connStatus.style.color = '#f87171';
            }
        }
        if (ui.connectBtn) ui.connectBtn.disabled = false;
    });
    refreshStartButtonState();
}

function setSlotAvatar(ui, seed, fallbackText) {
    if (ui.coreLabel) ui.coreLabel.textContent = fallbackText;
    if (!ui.avatar) return;
    const url = `https://api.dicebear.com/9.x/bottts/svg?seed=${encodeURIComponent(seed)}`;
    if (ui.avatar.dataset.seed !== seed) {
        ui.avatar.dataset.seed = seed;
        ui.avatar.classList.remove('hidden');
        if (ui.coreLabel) ui.coreLabel.classList.add('hidden');
        ui.avatar.onerror = () => {
            ui.avatar.classList.add('hidden');
            if (ui.coreLabel) ui.coreLabel.classList.remove('hidden');
        };
        ui.avatar.src = url;
    }
}

function renderPreMatchLeaderboard(roomPlayers) {
    if (!leaderboardList || !liveLeaderboard) return;
    const signature = `pre:${roomPlayers.map((p) => `${p.playerId}:${p.displayName}:${p.seatIndex ?? ''}:${isRoomPlayerBleConnected(p) ? 1 : 0}`).join('|')}`;
    if (signature === lastLeaderboardSignature) return;
    lastLeaderboardSignature = signature;

    if (leaderboardTitle) leaderboardTitle.textContent = `👥 房內玩家 (${roomPlayers.length}/12)`;

    const localIds = getLocalSdkPlayerIdSet();
    const frag = document.createDocumentFragment();
    roomPlayers.forEach((entry, index) => {
        const isLocal = localIds.has(entry.playerId);
        const seatIndex = getRoomPlayerSeatIndex(entry, index + 1);
        const theme = getSeatTheme(seatIndex);
        const bleReady = isRoomPlayerBleConnected(entry);
        const row = document.createElement('div');
        row.className = `leaderboard-item${isLocal ? ' is-local' : ''}`;

        const rankEl = document.createElement('span');
        rankEl.className = 'leaderboard-rank';
        const dotEl = document.createElement('span');
        dotEl.className = 'player-color-dot';
        dotEl.style.setProperty('--dot-color', theme.color);
        rankEl.append(dotEl);

        const nameEl = document.createElement('span');
        nameEl.className = 'leaderboard-name';
        nameEl.style.color = theme.color;
        nameEl.textContent = entry.displayName || entry.playerId;

        const statusEl = document.createElement('span');
        statusEl.className = 'leaderboard-score';
        statusEl.style.color = bleReady ? '#4ade80' : '#fca5a5';
        statusEl.textContent = bleReady ? '🟢 已連線' : '🔴 等藍芽';

        row.append(rankEl, nameEl, statusEl);
        frag.appendChild(row);
    });
    leaderboardList.replaceChildren(frag);
}

// --- ARENA LAYOUT & ONLINE SLOTS ---
function updateLayoutForPhase() {
    const activeLocalIndices = getActivePlayerIndices(targetPlayerCount);
    let visibleCount = activeLocalIndices.length;

    if (playMode === PLAY_MODES.ONLINE && currentRoom) {
        const isSpectator = isSpectatingCurrentRoom();
        const localSlots = activeLocalIndices.map((idx) => players[idx]);
        const { slots, overflowRemote } = assignArenaSlots(localSlots, currentRoom.players || [], { isSpectator });
        activeArenaSlots = slots;
        visibleCount = Math.max(1, slots.length);

        PLAYER_INDICES.forEach((slotNum) => {
            const ui = getUI(slotNum);
            const slot = slots.find((s) => s.slotIdx === slotNum);
            if (!ui.panel) return;

            if (!slot) {
                ui.panel.classList.add('hidden');
                return;
            }
            ui.panel.classList.remove('hidden');

            if (slot.kind === 'local') {
                const roomPlayer = (currentRoom.players || []).find((rp) => rp.playerId === slot.player.sdkPlayerId);
                const seatIndex = getRoomPlayerSeatIndex(roomPlayer, getEffectiveLocalSeatIndex(slot.player.id));
                slot.player.seatIndex = seatIndex;
                refreshLocalPlayerIdentity(slot.player.id);
                applyPanelTheme(slotNum, seatIndex);
                const name = slot.player.displayName;
                if (ui.roleTag) {
                    ui.roleTag.textContent = '🏠 這台電腦';
                    ui.roleTag.classList.remove('remote');
                }
                if (ui.topName) ui.topName.textContent = name;
                setSlotAvatar(ui, `seat-${seatIndex}-${slot.player.sdkPlayerId || slot.player.id}`, `P${seatIndex}`);
                if (ui.label) ui.label.textContent = name;
                updatePanelBleBadge(ui, slot.player.connected);
                if (ui.connectWidget) ui.connectWidget.classList.remove('hidden');
            } else {
                const seatIndex = getRoomPlayerSeatIndex(slot.player, slotNum);
                applyPanelTheme(slotNum, seatIndex);
                const name = slot.player.displayName || `P${seatIndex}`;
                if (ui.roleTag) {
                    ui.roleTag.textContent = '🌐 遠端對手';
                    ui.roleTag.classList.add('remote');
                }
                if (ui.topName) ui.topName.textContent = name;
                setSlotAvatar(ui, `seat-${seatIndex}-${slot.player.playerId}`, `P${seatIndex}`);
                if (ui.label) ui.label.textContent = name;
                updatePanelBleBadge(ui, isRoomPlayerBleConnected(slot.player));
                if (ui.connectWidget) ui.connectWidget.classList.add('hidden');
            }
        });

        const nonSpecPlayers = (currentRoom.players || []).filter((p) => p.role !== 'SPECTATOR');
        const showLeaderboard = overflowRemote.length > 0 || nonSpecPlayers.length > 4;
        if (liveLeaderboard) {
            liveLeaderboard.classList.toggle('hidden', !showLeaderboard);
            if (showLeaderboard && gamePhase !== GAME_PHASES.PLAYING && gamePhase !== GAME_PHASES.ENDED) {
                renderPreMatchLeaderboard(nonSpecPlayers);
            }
        }
    } else {
        activeArenaSlots = activeLocalIndices.map((idx) => ({ slotIdx: idx, kind: 'local', player: players[idx] }));
        PLAYER_INDICES.forEach((idx) => {
            const ui = getUI(idx);
            if (!ui.panel) return;
            const isActive = activeLocalIndices.includes(idx);
            ui.panel.classList.toggle('hidden', !isActive);
            players[idx].seatIndex = null;
            refreshLocalPlayerIdentity(idx);
            applyPanelTheme(idx, idx);
            const localName = players[idx].displayName;
            if (ui.roleTag) {
                ui.roleTag.textContent = '🏠 這台電腦';
                ui.roleTag.classList.remove('remote');
            }
            if (ui.topName) ui.topName.textContent = localName;
            setSlotAvatar(ui, `local-${idx}-${players[idx].virtualCode}`, `P${idx}`);
            if (ui.label) ui.label.textContent = localName;
            updatePanelBleBadge(ui, players[idx].connected);
            if (ui.connectWidget) ui.connectWidget.classList.remove('hidden');
        });
        if (liveLeaderboard) liveLeaderboard.classList.add('hidden');
    }

    const layoutClass = resolveArenaLayoutClass(layoutMode, visibleCount);
    arena.className = layoutClass;
    isGridMode = Boolean(layoutClass);

    requestAnimationFrame(() => {
        PLAYER_INDICES.forEach((idx) => {
            const ui = getUI(idx);
            if (ui.panel && !ui.panel.classList.contains('hidden')) {
                players[idx].obj.resizeCanvas();
            }
        });
    });
}

function refreshStartButtonState() {
    const busy = gamePhase === GAME_PHASES.PLAYING || gamePhase === GAME_PHASES.COUNTDOWN;

    if (gamePhase === GAME_PHASES.ENDED) {
        startBtn.disabled = true;
        startBtn.style.display = 'inline-block';
        startBtn.style.opacity = 0.8;
        startBtn.style.animation = 'none';
        startBtn.textContent = t('timeUp');
        return;
    }

    if (playMode === PLAY_MODES.ONLINE) {
        if (!currentRoom) {
            startBtn.disabled = false;
            startBtn.style.display = 'inline-block';
            startBtn.style.animation = 'none';
            startBtn.textContent = '🌐 選房間開始比賽';
            return;
        }
        startBtn.style.display = 'inline-block';
        const playersInRoom = (currentRoom.players || []).filter((p) => p.role !== 'SPECTATOR');
        if (busy) {
            startBtn.disabled = true;
            startBtn.textContent = t('startPlaying');
            startBtn.style.animation = 'none';
        } else if (network.isHost()) {
            const waitingBle = getWaitingBlePlayers(currentRoom);
            const connectedCount = playersInRoom.length - waitingBle.length;
            if (playersInRoom.length < 2) {
                startBtn.disabled = true;
                startBtn.textContent = '⏳ 等待其他人加入';
                startBtn.style.animation = 'none';
            } else if (waitingBle.length > 0 || currentRoom.status !== 'READY') {
                startBtn.disabled = true;
                startBtn.textContent = `⏳ 等待藍芽連線 (${connectedCount}/${playersInRoom.length})`;
                startBtn.style.animation = 'none';
            } else {
                startBtn.disabled = false;
                startBtn.textContent = '🚀 開始比賽';
                startBtn.style.animation = 'pulse 1.5s infinite';
            }
        } else if (isSpectatingCurrentRoom()) {
            startBtn.disabled = false;
            startBtn.textContent = '👁️ 觀賽模式中';
            startBtn.style.animation = 'none';
        } else {
            startBtn.disabled = false;
            startBtn.textContent = '⏳ 等待房主開賽';
            startBtn.style.animation = 'none';
        }
        return;
    }

    // Local mode
    const activeIndices = getConnectedAndLoggedInIndices();
    const validStart = activeIndices.length === targetPlayerCount && targetPlayerCount >= 1;
    startBtn.disabled = !validStart || busy;
    if (!validStart && !busy) {
        startBtn.style.display = 'none';
    } else {
        startBtn.style.display = 'inline-block';
        startBtn.style.opacity = startBtn.disabled && !busy ? 0.5 : 1;
    }

    if (busy) {
        startBtn.textContent = t('startPlaying');
    } else if (validStart) {
        startBtn.textContent = t('startReady');
        startBtn.style.animation = 'pulse 1.5s infinite';
        if (gamePhase === GAME_PHASES.SETUP && !tutorialGuide?.isOpen()) {
            triggerWaitStartOverlay();
        }
    } else {
        startBtn.style.animation = 'none';
    }
}

// --- ON-DEMAND GAME LOOP (0% CPU WHEN IDLE) ---
const gameLoop = () => {
    const now = performance.now();
    let hasActiveParticles = false;

    activeArenaSlots.forEach((slot) => {
        const pObj = players[slot.slotIdx]?.obj;
        if (!pObj) return;
        if (gamePhase === GAME_PHASES.PLAYING || pObj.particles.length > 0) {
            if (slot.kind === 'remote') {
                const entry = latestRemoteScores.get(slot.player.playerId);
                const extSpeed = entry ? (Number(entry.rpm || 0) / 60) : 0;
                pObj.update(now, { externalSpeed: extSpeed });
            } else {
                pObj.update(now);
            }
            if (pObj.particles.length > 0) hasActiveParticles = true;
        }
    });

    if (gamePhase === GAME_PHASES.PLAYING || hasActiveParticles) {
        animationFrame = requestAnimationFrame(gameLoop);
    } else {
        animationFrame = null;
    }
};

function ensureRenderLoopRunning() {
    if (animationFrame === null) {
        animationFrame = requestAnimationFrame(gameLoop);
    }
}

// --- LOCAL & ONLINE MATCH FLOW ---
function startLocalGame() {
    const activeIndices = getConnectedAndLoggedInIndices();
    if (activeIndices.length < 1) return;

    gamePhase = GAME_PHASES.PLAYING;
    clearWinnerTrophies();
    if (modal) modal.style.display = 'none';
    timeLeft = configuredDuration;
    if (timerEl) timerEl.textContent = formatTimer(timeLeft);
    refreshStartButtonState();
    updateLayoutForPhase();
    ensureRenderLoopRunning();

    if (bgMusic && !bgmMuted) {
        bgMusic.currentTime = 0;
        bgMusic.volume = 0.45;
        bgMusic.play().catch(() => {});
    }

    activeIndices.forEach((idx) => {
        resetRoundState(players[idx].obj);
        const ui = getUI(idx);
        if (ui.hudCount) ui.hudCount.textContent = '0';
    });

    if (readyOverlay) readyOverlay.style.display = 'none';

    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        timeLeft--;
        if (timerEl) timerEl.textContent = formatTimer(timeLeft);
        if (timeLeft <= 0) {
            endLocalGame();
        }
    }, 1000);
}

function endLocalGame() {
    clearInterval(timerInterval);
    gamePhase = GAME_PHASES.ENDED;
    if (bgMusic) bgMusic.pause();
    const activeIndices = getConnectedAndLoggedInIndices();
    activeIndices.forEach((idx) => sendToDevice(idx, 'set end\r\n'));

    const scores = activeIndices.map((idx) => ({
        idx,
        name: players[idx].displayName,
        color: getSeatTheme(idx).color,
        score: players[idx].obj.count,
    }));
    showGameOverResult(scores, { useDisplayName: true });
}

function showGameOverResult(scoreEntries, { useDisplayName = false } = {}) {
    clearWinnerTrophies();
    if (!scoreEntries || scoreEntries.length === 0) {
        winnerText.textContent = t('invalidMatch');
        winnerText.style.color = '#fff';
        modal.style.display = 'flex';
        refreshStartButtonState();
        return;
    }

    const { winners } = resolveFirstPlace(scoreEntries);
    const trophyIndices = winners.map((w) => w.idx).filter((idx) => Number.isInteger(idx) && idx >= 1 && idx <= 4);
    markFirstPlace(trophyIndices);

    if (winners.length > 1) {
        const names = winners.map((w) => (useDisplayName && w.name ? w.name : `P${w.idx}`)).join(' & ');
        winnerText.textContent = t('firstPlaceTie', { players: names });
        winnerText.style.color = '#fff';
    } else {
        const w = winners[0];
        if (useDisplayName && w.name) {
            winnerText.textContent = `🏆 ${w.name} 獲勝!`;
        } else {
            winnerText.textContent = t('firstPlaceSingle', { index: w.idx });
        }
        winnerText.style.color = w.color || players[w.idx]?.color || '#facc15';
    }

    if (playMode === PLAY_MODES.ONLINE && currentRoom) {
        if (network.isHost()) {
            restartBtn.style.display = 'inline-block';
            restartBtn.textContent = '🔄 再比一次';
            if (autoRestartHint) autoRestartHint.textContent = '要再用同一個房間比下一場嗎？';
        } else {
            restartBtn.style.display = 'none';
            if (autoRestartHint) {
                autoRestartHint.textContent = isSpectatingCurrentRoom()
                    ? '👁️ 觀賽結束 · 等待房主決定是否繼續下一場...'
                    : '⏳ 等待房主決定是否再比一次...';
            }
        }
        if (rePairBtn) rePairBtn.textContent = '🚪 離開房間';
    } else {
        restartBtn.style.display = 'inline-block';
        restartBtn.textContent = t('playAgain');
        if (rePairBtn) rePairBtn.textContent = t('repairRope');
        if (autoRestartHint) autoRestartHint.textContent = '';
    }

    modal.style.display = 'flex';
    updateRoomBadgeUI();
    refreshStartButtonState();
}

function triggerWaitStartOverlay() {
    tutorialGuide?.stopGuide({ notifyClose: false });
    gamePhase = GAME_PHASES.WAIT_START;
    updateLayoutForPhase();
    const activeIndices = getConnectedAndLoggedInIndices();

    readyOverlay.style.display = 'flex';
    readyCountdownEl.textContent = '';
    if (readyTitleEl) readyTitleEl.textContent = t('readyAllConnectedTitle');

    PLAYER_INDICES.forEach((idx) => {
        const card = getUI(idx).readyBox;
        if (card) {
            card.classList.toggle('hidden', !activeIndices.includes(idx));
            const deviceName = getBleDeviceName(idx);
            card.textContent = t('readyConnectedCard', { index: idx, name: deviceName });
        }
    });

    if (overlayBigStartBtn) overlayBigStartBtn.style.display = 'block';
    if (overlayCancelBtn) overlayCancelBtn.classList.remove('hidden');
}

startBtn.addEventListener('click', async () => {
    if (playMode === PLAY_MODES.ONLINE) {
        if (!currentRoom) {
            openLobbyModal();
            return;
        }
        if (network.isHost() && currentRoom.status === 'READY' && getWaitingBlePlayers(currentRoom).length === 0) {
            try {
                await network.requestMatchStart(3000);
            } catch (err) {
                alert(err.message);
            }
        } else {
            openLobbyModal();
        }
        return;
    }
    if (gamePhase === GAME_PHASES.SETUP) triggerWaitStartOverlay();
});

const overlayBigStartBtn = document.getElementById('overlay-big-start-btn');
if (overlayBigStartBtn) {
    overlayBigStartBtn.addEventListener('click', () => {
        overlayBigStartBtn.style.display = 'none';
        if (overlayCancelBtn) overlayCancelBtn.classList.add('hidden');
        gamePhase = GAME_PHASES.COUNTDOWN;

        const activeIndices = getConnectedAndLoggedInIndices();
        activeIndices.forEach((idx) => sendToDevice(idx, 'Reset\r\n'));

        let val = 5;
        readyCountdownEl.textContent = val;
        playBuzzer('countdown');

        if (countdownInterval) clearInterval(countdownInterval);
        countdownInterval = setInterval(() => {
            val--;
            if (val > 0) {
                readyCountdownEl.textContent = val;
                playBuzzer('countdown');
            } else {
                clearInterval(countdownInterval);
                readyCountdownEl.textContent = t('countdownGo');
                playBuzzer('start');
                activeIndices.forEach((idx) => sendToDevice(idx, 'get cycle\r\n'));
                setTimeout(() => startLocalGame(), 500);
            }
        }, 1000);
    });
}

overlayCancelBtn?.addEventListener('click', () => {
    if (gamePhase !== GAME_PHASES.WAIT_START) return;
    if (countdownInterval) clearInterval(countdownInterval);
    readyOverlay.style.display = 'none';
    overlayCancelBtn.classList.add('hidden');
    gamePhase = GAME_PHASES.SETUP;
    refreshStartButtonState();
});

restartBtn.addEventListener('click', async () => {
    if (playMode === PLAY_MODES.ONLINE && currentRoom) {
        if (!network.isHost()) return;
        restartBtn.disabled = true;
        try {
            await network.resetRoom({ durationMs: getRoomDurationSeconds(currentRoom) * 1000 });
            const activeIndices = getActivePlayerIndices(targetPlayerCount);
            for (const idx of activeIndices) {
                await syncLocalPlayerStateToServer(idx);
            }
        } catch (err) {
            alert(`無法重開賽局：${err.message}`);
        } finally {
            restartBtn.disabled = false;
        }
        return;
    }

    modal.style.display = 'none';
    gamePhase = GAME_PHASES.SETUP;
    clearWinnerTrophies();
    resetScoreDisplays();
    if (timerEl) timerEl.textContent = formatTimer(configuredDuration);
    updateRoomBadgeUI();
    updateLayoutForPhase();
    refreshStartButtonState();
});

if (rePairBtn) {
    rePairBtn.addEventListener('click', () => {
        if (playMode === PLAY_MODES.ONLINE && currentRoom) {
            modal.style.display = 'none';
            lobbyLeaveRoomBtn?.click();
            return;
        }
        if (confirm(t('repairConfirm'))) {
            window.location.reload();
        }
    });
}

const ROOM_STATUS_LABELS = Object.freeze({
    WAITING: '等待朋友加入',
    READY: '全員準備完成！',
    STARTING: '準備倒數中',
    PLAYING: '比賽進行中',
    FINISHED: '本局已結束',
    CLOSED: '房間已關閉',
});

function formatFriendlyError(err) {
    const code = err?.code || '';
    const msg = String(err?.message || err || '');
    if (code === 'ROOM_NOT_FOUND' || /not found/i.test(msg)) {
        return '找不到這個房號喔！請檢查 6 個字有沒有打錯，或請房主再確認一次。';
    }
    if (code === 'ROOM_FULL' || /full/i.test(msg)) {
        return '這個房間已經滿 12 個人囉！請開一個新房間。';
    }
    if (code === 'PLAYERS_NOT_READY') {
        return '還有朋友沒準備好喔！請稍等一下再按開始。';
    }
    if (code === 'INVALID_PLAYER_COUNT' || code === 'INSUFFICIENT_PLAYERS') {
        return '房間內至少要有 2 個人才能開始比賽喔！';
    }
    if (code === 'ACK_TIMEOUT' || code === 'DISCONNECTED' || /Failed to fetch|NetworkError|abort/i.test(msg)) {
        return '目前還沒連上網路遊戲伺服器，請檢查電腦有沒有連上 Wi-Fi／網路後再試一次！';
    }
    return msg;
}

// --- ONLINE LOBBY & SOCKET.IO INTEGRATION ---
function setNetworkStatusUI(state, text) {
    if (netStatusDot) {
        netStatusDot.className = `status-dot ${state}`;
    }
    if (netStatusText) {
        netStatusText.textContent = text;
    }
}

function getRoomDurationSeconds(room) {
    const ms = Number(room?.config?.durationMs);
    if (Number.isFinite(ms) && ms > 0) {
        return Math.round(ms / 1000);
    }
    return configuredDuration;
}

function getRoomHostName(room) {
    const list = room?.players || [];
    const host = list.find((p) => p.playerId === room?.ownerPlayerId) || list[0];
    return host?.displayName || '房主';
}

function syncLobbyCountButtons() {
    const inRoom = playMode === PLAY_MODES.ONLINE && Boolean(currentRoom);
    document.querySelectorAll('.lobby-count-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.lobbyCount) === targetPlayerCount);
        btn.disabled = inRoom;
        btn.title = inRoom ? '離開房間後可調整本機人數' : '';
    });
    renderLobbyPlayerPreview();
}

document.querySelectorAll('.lobby-count-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        if (playMode === PLAY_MODES.ONLINE && currentRoom) return;
        const count = parseInt(btn.dataset.lobbyCount || '2', 10);
        targetPlayerCount = count;
        syncLobbyCountButtons();
        if (playerCountSelect) playerCountSelect.value = String(count);
        updateLayoutForPhase();
        refreshStartButtonState();
    });
});

function syncLobbyDurationButtons() {
    document.querySelectorAll('.lobby-duration-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.lobbyDuration) === configuredDuration);
    });
}

document.querySelectorAll('.lobby-duration-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        const sec = parseInt(btn.dataset.lobbyDuration || '30', 10);
        configuredDuration = sec;
        syncLobbyDurationButtons();
        if (timeSliderTab) timeSliderTab.value = String(sec);
        if (timeDisplayTab) timeDisplayTab.textContent = t('durationSeconds', { value: sec });
        if (timerEl && !currentRoom) timerEl.textContent = formatTimer(sec);
    });
});

function updateRoomBadgeUI() {
    if (roomBadge && roomBadgeText) {
        if (playMode === PLAY_MODES.ONLINE && currentRoom?.roomCode) {
            roomBadge.classList.remove('hidden');
            roomBadgeText.textContent = `房號: ${currentRoom.roomCode}`;
        } else {
            roomBadge.classList.add('hidden');
        }
    }

    if (roomStatusBanner && roomBannerText) {
        const showBanner = playMode === PLAY_MODES.ONLINE && currentRoom?.roomCode && gamePhase !== GAME_PHASES.PLAYING;
        roomStatusBanner.classList.toggle('hidden', !showBanner);
        roomStatusBanner.classList.remove('is-host', 'is-guest');

        if (showBanner) {
            const playersInRoom = (currentRoom.players || []).filter((p) => p.role !== 'SPECTATOR');
            const waitingBle = getWaitingBlePlayers(currentRoom);
            const connectedCount = playersInRoom.length - waitingBle.length;
            const durSec = getRoomDurationSeconds(currentRoom);
            const isHost = network.isHost();
            roomStatusBanner.classList.add(isHost ? 'is-host' : 'is-guest');

            if (isHost) {
                let progress = `等待其他人加入中 (目前 ${playersInRoom.length} 人)`;
                if (playersInRoom.length >= 2) {
                    progress = (waitingBle.length === 0 && currentRoom.status === 'READY')
                        ? `目前 ${playersInRoom.length} 人 · 全員藍芽已連線，請按上方「🚀 開始比賽」!`
                        : `目前 ${playersInRoom.length} 人 · 藍芽已連線 (${connectedCount}/${playersInRoom.length})`;
                } else if (waitingBle.length > 0) {
                    progress = `目前 ${playersInRoom.length} 人 · 請先連線藍芽跳繩並等待朋友加入`;
                }
                roomBannerText.textContent = `👑 您是房間主人 · 房號 ${currentRoom.roomCode} · ⏱️ 本局 ${durSec} 秒 · ${progress}`;
            } else if (isSpectatingCurrentRoom()) {
                const hostName = getRoomHostName(currentRoom);
                roomBannerText.textContent = `👁️ 觀賽模式 · 房號 ${currentRoom.roomCode} · 👑 房主: ${hostName} · ⏱️ 本局 ${durSec} 秒 · 參賽人數 ${playersInRoom.length} 人`;
            } else {
                const hostName = getRoomHostName(currentRoom);
                if (gamePhase === GAME_PHASES.ENDED) {
                    roomBannerText.textContent = `⏳ 比賽結束 · 等待房主 ${hostName} 決定是否繼續再玩一次...`;
                } else if (waitingBle.length > 0) {
                    roomBannerText.textContent = `🎒 房號 ${currentRoom.roomCode} · 👑 房主: ${hostName} · ⏱️ 本局 ${durSec} 秒 · 藍芽已連線 (${connectedCount}/${playersInRoom.length})`;
                } else {
                    roomBannerText.textContent = `🎒 房號 ${currentRoom.roomCode} · 👑 房主: ${hostName} · ⏱️ 本局 ${durSec} 秒 · ✅ 全員藍芽已連線，等待房主開賽...`;
                }
            }

            if (roomWaitingList) {
                const showWaiting = waitingBle.length > 0 && gamePhase !== GAME_PHASES.ENDED;
                roomWaitingList.classList.toggle('hidden', !showWaiting);
                if (showWaiting) {
                    const waitSig = waitingBle.map((wp, idx) => `${wp.playerId}:${getRoomPlayerSeatIndex(wp, idx + 1)}:${wp.displayName || ''}`).join('|');
                    if (waitSig !== lastWaitingListSignature) {
                        lastWaitingListSignature = waitSig;
                        const frag = document.createDocumentFragment();
                        const labelEl = document.createElement('span');
                        labelEl.className = 'room-waiting-label';
                        labelEl.textContent = '⏳ 等待藍芽連線：';
                        frag.appendChild(labelEl);

                        waitingBle.forEach((wp, idx) => {
                            const seatIndex = getRoomPlayerSeatIndex(wp, idx + 1);
                            const theme = getSeatTheme(seatIndex);
                            const chip = document.createElement('span');
                            chip.className = 'waiting-player-chip';
                            chip.style.setProperty('--chip-color', theme.color);

                            const dot = document.createElement('span');
                            dot.className = 'player-color-dot';
                            dot.style.setProperty('--dot-color', theme.color);

                            const nameSpan = document.createElement('span');
                            nameSpan.textContent = wp.displayName || `P${seatIndex}`;

                            chip.append(dot, nameSpan);
                            frag.appendChild(chip);
                        });
                        roomWaitingList.replaceChildren(frag);
                    }
                } else if (lastWaitingListSignature !== '') {
                    lastWaitingListSignature = '';
                    roomWaitingList.replaceChildren();
                }
            }
        } else if (roomWaitingList) {
            roomWaitingList.classList.add('hidden');
            if (lastWaitingListSignature !== '') {
                lastWaitingListSignature = '';
                roomWaitingList.replaceChildren();
            }
        }
    }
}

document.getElementById('banner-copy-code-btn')?.addEventListener('click', () => {
    if (!currentRoom?.roomCode) return;
    navigator.clipboard?.writeText(currentRoom.roomCode).then(() => {
        const btn = document.getElementById('banner-copy-code-btn');
        if (btn) {
            btn.textContent = '✓ 已複製';
            setTimeout(() => { btn.textContent = '📋 複製房號'; }, 1500);
        }
    }).catch(() => {});
});

document.getElementById('banner-leave-btn')?.addEventListener('click', () => {
    lobbyLeaveRoomBtn?.click();
});

if (roomBadge) {
    roomBadge.addEventListener('click', () => {
        if (!currentRoom?.roomCode) return;
        navigator.clipboard?.writeText(currentRoom.roomCode).then(() => {
            roomBadgeText.textContent = `已複製: ${currentRoom.roomCode}`;
            setTimeout(updateRoomBadgeUI, 1500);
        }).catch(() => {});
    });
}

function openLobbyModal() {
    if (!lobbyModal) return;
    if (lobbyServerUrlInput) lobbyServerUrlInput.value = savedServerUrl;
    syncLobbyCountButtons();
    syncLobbyDurationButtons();
    renderLobbyPlayerPreview();
    lobbyModal.classList.remove('hidden');
    if (network.isConnected) {
        refreshOpenRoomsList();
    }
}

document.getElementById('lobby-open-btn')?.addEventListener('click', openLobbyModal);
document.getElementById('lobby-close-btn')?.addEventListener('click', () => lobbyModal?.classList.add('hidden'));

async function connectToGameServer() {
    const url = normalizeServerUrl(lobbyServerUrlInput?.value || savedServerUrl);
    savedServerUrl = url;
    localStorage.setItem(STORAGE_KEYS.SERVER_URL, url);

    if (playMode === PLAY_MODES.ONLINE) {
        setNetworkStatusUI('connecting', '連線中...');
    }
    if (lobbyConnMeta) lobbyConnMeta.textContent = '正在連接遊戲伺服器...';
    if (lobbyConnectBtn) lobbyConnectBtn.disabled = true;

    try {
        await network.connect(url);
        if (playMode === PLAY_MODES.ONLINE) {
            setNetworkStatusUI('online', '網路已通');
        }
        if (lobbyConnectBtn) lobbyConnectBtn.textContent = '重新連線';
        if (lobbyConnMeta) lobbyConnMeta.textContent = '✅ 遊戲伺服器連線正常！';
        await refreshOpenRoomsList();
    } catch (err) {
        if (playMode === PLAY_MODES.ONLINE) {
            setNetworkStatusUI('offline', '網路未通');
        }
        if (lobbyConnMeta) lobbyConnMeta.textContent = `⚠️ ${formatFriendlyError(err)}`;
    } finally {
        if (lobbyConnectBtn) lobbyConnectBtn.disabled = false;
    }
}

async function syncLocalPlayersToSdk({ spectatorOnly = false } = {}) {
    if (!network.isConnected) return;
    const activeIndices = spectatorOnly ? [1] : getActivePlayerIndices(targetPlayerCount);
    const existing = network.getLocalPlayers();
    const existingById = new Map(existing.map((ep) => [ep.playerId, ep]));

    // Remove excess players if playerCount shrunk and clear stale sdkPlayerId
    for (const ep of existing) {
        const stillNeeded = activeIndices.some((idx) => players[idx].sdkPlayerId === ep.playerId);
        if (!stillNeeded) {
            await network.removeLocalPlayer(ep.playerId).catch(() => {});
            existingById.delete(ep.playerId);
            PLAYER_INDICES.forEach((idx) => {
                if (players[idx].sdkPlayerId === ep.playerId) {
                    players[idx].sdkPlayerId = null;
                }
            });
        }
    }

    for (const idx of activeIndices) {
        const p = players[idx];
        refreshLocalPlayerIdentity(idx);
        const displayName = p.displayName;
        const deviceId = p.connected ? (p.device?.name || (p.isSimulated ? `SIM_${idx}` : `BLE_${idx}`)) : null;

        const existingPlayer = p.sdkPlayerId ? existingById.get(p.sdkPlayerId) : null;
        if (existingPlayer) {
            await network.registerLocalPlayer({
                playerId: p.sdkPlayerId,
                displayName,
                deviceId,
            });
        } else {
            const registered = await network.registerLocalPlayer({
                displayName,
                deviceId,
            });
            p.sdkPlayerId = registered.playerId;
        }
    }
}

async function refreshOpenRoomsList() {
    if (!network.isConnected || !lobbyRoomsList) return;
    try {
        const rooms = await network.fetchOpenRooms();
        renderOpenRoomsList(rooms);
    } catch (err) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'lobby-empty';
        emptyDiv.textContent = formatFriendlyError(err);
        lobbyRoomsList.replaceChildren(emptyDiv);
    }
}

function renderOpenRoomsList(rooms) {
    if (!lobbyRoomsList) return;
    if (!rooms || rooms.length === 0) {
        lobbyRoomsList.innerHTML = '<div class="lobby-empty">目前還沒有人開房間，你可以點左上「🏠 開新房間（當房主）」開第一局喔！</div>';
        return;
    }

    lobbyRoomsList.innerHTML = '';
    for (const r of rooms) {
        const item = document.createElement('div');
        item.className = 'lobby-room-item';
        const playerCount = (r.players || []).filter((p) => p.role !== 'SPECTATOR').length;
        const durSec = getRoomDurationSeconds(r);
        const hostName = getRoomHostName(r);
        const statusText = ROOM_STATUS_LABELS[r.status] || r.status;

        const infoDiv = document.createElement('div');
        infoDiv.className = 'lobby-room-info';

        const codeDiv = document.createElement('div');
        codeDiv.className = 'lobby-room-code';
        codeDiv.textContent = `房號 ${r.roomCode} · ⏱️ 跳 ${durSec} 秒`;

        const subDiv = document.createElement('div');
        subDiv.className = 'lobby-room-sub';
        subDiv.textContent = `👑 房主: ${hostName} · 目前 ${playerCount}/${r.maxPlayers} 人 · ${statusText}`;

        infoDiv.append(codeDiv, subDiv);

        const joinBtn = document.createElement('button');
        joinBtn.type = 'button';
        joinBtn.className = 'ble-btn lobby-primary-btn';
        joinBtn.textContent = '加入';
        joinBtn.addEventListener('click', () => handleJoinRoom(r.roomCode));
        item.append(infoDiv, joinBtn);
        lobbyRoomsList.appendChild(item);
    }
}

function renderCurrentRoomUI() {
    if (!lobbyRoomActions || !lobbyCurrentRoom) return;
    if (!currentRoom) {
        lobbyRoomActions.classList.remove('hidden');
        lobbyCurrentRoom.classList.add('hidden');
        updateRoomBadgeUI();
        return;
    }

    lobbyRoomActions.classList.add('hidden');
    lobbyCurrentRoom.classList.remove('hidden');
    if (lobbyCurrentCode) lobbyCurrentCode.textContent = `房號: ${currentRoom.roomCode}`;
    if (lobbyCurrentStatus) {
        const hostTag = network.isHost() ? '（👑 你是房主）' : '';
        const statusLabel = ROOM_STATUS_LABELS[currentRoom.status] || currentRoom.status;
        lobbyCurrentStatus.textContent = `目前狀態：${statusLabel}${hostTag}`;
    }

    if (lobbyHostStartBtn) {
        const waitingBle = getWaitingBlePlayers(currentRoom);
        const canStart = network.isHost() && currentRoom.status === 'READY' && waitingBle.length === 0;
        lobbyHostStartBtn.classList.toggle('hidden', !canStart);
    }

    if (lobbyMemberList) {
        lobbyMemberList.innerHTML = '';
        (currentRoom.players || []).forEach((m, idx) => {
            const isSpec = m.role === 'SPECTATOR';
            const bleReady = !isSpec && isRoomPlayerBleConnected(m);
            const chip = document.createElement('div');
            chip.className = `lobby-member-chip${bleReady ? ' ready' : ''}`;
            if (!isSpec) {
                const seatIndex = getRoomPlayerSeatIndex(m, idx + 1);
                const theme = getSeatTheme(seatIndex);
                const dot = document.createElement('span');
                dot.className = 'player-color-dot';
                dot.style.setProperty('--dot-color', theme.color);
                dot.style.marginRight = '6px';
                chip.style.borderColor = theme.border;
                chip.appendChild(dot);
            }
            const roleIcon = isSpec ? '👁️' : (bleReady ? '🟢' : '🔴');
            const textSpan = document.createElement('span');
            textSpan.textContent = `${roleIcon} ${m.displayName}`;
            chip.appendChild(textSpan);
            lobbyMemberList.appendChild(chip);
        });
    }

    updateRoomBadgeUI();
}

function cleanupMatchAndRoomUIState() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }
    if (bgMusic) bgMusic.pause();
    if (readyOverlay) readyOverlay.style.display = 'none';
    if (modal) modal.style.display = 'none';
    clearWinnerTrophies();
    resetScoreDisplays();
    gamePhase = GAME_PHASES.SETUP;
    PLAYER_INDICES.forEach((idx) => {
        players[idx].seatIndex = null;
        refreshLocalPlayerIdentity(idx);
    });
}

async function handleCreateRoom() {
    try {
        playMode = PLAY_MODES.ONLINE;
        localStorage.setItem(STORAGE_KEYS.PLAY_MODE, playMode);
        if (!network.isConnected) await connectToGameServer();
        if (currentRoom) {
            await network.leaveRoom().catch(() => {});
            currentRoom = null;
            latestRemoteScores.clear();
            cleanupMatchAndRoomUIState();
        }
        setNetworkStatusUI('online', '網路已通');
        await syncLocalPlayersToSdk();
        currentRoom = await network.createRoom({
            maxPlayers: 12,
            durationMs: configuredDuration * 1000,
        });
        syncRoomSeatAssignments(currentRoom);
        for (const idx of getActivePlayerIndices(targetPlayerCount)) {
            await syncLocalPlayerStateToServer(idx);
        }
        if (timerEl) timerEl.textContent = formatTimer(getRoomDurationSeconds(currentRoom));
        renderCurrentRoomUI();
        updateLayoutForPhase();
        refreshStartButtonState();
        // 自動回到主遊戲畫面，讓玩家直接看到房內狀態與「開始比賽」按鈕
        lobbyModal?.classList.add('hidden');
    } catch (err) {
        alert(`開房間沒有成功：\n${formatFriendlyError(err)}`);
    }
}

async function handleJoinRoom(codeOrId) {
    const code = (codeOrId || '').trim().toUpperCase();
    if (!code) {
        alert('請先在框框裡輸入朋友給你的 6 個字房號喔！');
        lobbyJoinCodeInput?.focus();
        return;
    }
    try {
        playMode = PLAY_MODES.ONLINE;
        localStorage.setItem(STORAGE_KEYS.PLAY_MODE, playMode);
        if (!network.isConnected) await connectToGameServer();
        if (currentRoom) {
            await network.leaveRoom().catch(() => {});
            currentRoom = null;
            latestRemoteScores.clear();
            cleanupMatchAndRoomUIState();
        }
        setNetworkStatusUI('online', '網路已通');
        const asSpectator = Boolean(lobbySpectatorToggle?.checked);
        await syncLocalPlayersToSdk({ spectatorOnly: asSpectator });
        const res = await network.joinRoom(code, { asSpectator });
        currentRoom = res.room;
        if (!asSpectator) {
            syncRoomSeatAssignments(currentRoom);
            for (const idx of getActivePlayerIndices(targetPlayerCount)) {
                await syncLocalPlayerStateToServer(idx);
            }
        }
        if (timerEl) timerEl.textContent = formatTimer(getRoomDurationSeconds(currentRoom));
        renderCurrentRoomUI();
        updateLayoutForPhase();
        refreshStartButtonState();
        // 自動回到主遊戲畫面，不用停在大廳乾等
        lobbyModal?.classList.add('hidden');
    } catch (err) {
        alert(`加入房間沒有成功：\n${formatFriendlyError(err)}`);
    }
}

lobbyConnectBtn?.addEventListener('click', connectToGameServer);
lobbyCreateRoomBtn?.addEventListener('click', handleCreateRoom);
lobbyJoinCodeBtn?.addEventListener('click', () => handleJoinRoom(lobbyJoinCodeInput?.value));
lobbyJoinCodeInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        handleJoinRoom(lobbyJoinCodeInput.value);
    }
});
document.getElementById('lobby-refresh-rooms-btn')?.addEventListener('click', refreshOpenRoomsList);

lobbyHostStartBtn?.addEventListener('click', async () => {
    try {
        await network.requestMatchStart(3000);
        lobbyModal?.classList.add('hidden');
    } catch (err) {
        alert(err.message);
    }
});

lobbyLeaveRoomBtn?.addEventListener('click', async () => {
    try {
        await network.leaveRoom();
        currentRoom = null;
        latestRemoteScores.clear();
        cleanupMatchAndRoomUIState();
        if (timerEl) timerEl.textContent = formatTimer(configuredDuration);
        renderCurrentRoomUI();
        syncLobbyCountButtons();
        updateLayoutForPhase();
        refreshStartButtonState();
    } catch (err) {
        alert(err.message);
    }
});

lobbyKeyboardBtn?.addEventListener('click', () => {
    window.enableKeyboardMode();
    if (lobbyConnMeta) lobbyConnMeta.textContent = '✅ 已開啟鍵盤試玩！第 1 人按 Q 或 A 鍵、第 2 人按 O 或 L 鍵就能跳繩！';
});

// --- NETWORK EVENT SUBSCRIPTIONS ---
network.on('clock:synced', ({ rttMs }) => {
    if (lobbyConnMeta && network.isConnected) {
        lobbyConnMeta.textContent = `✅ 遊戲伺服器連線正常（網路延遲 ${Math.round(rttMs)} 毫秒）`;
    }
});

network.on('disconnected', () => {
    if (playMode === PLAY_MODES.ONLINE) {
        setNetworkStatusUI('offline', '網路斷線');
    }
});

function startOnlineMatchTimer(endsAt) {
    if (timerInterval) clearInterval(timerInterval);
    const targetEndsAt = endsAt || (network.getServerNow() + configuredDuration * 1000);
    const tickTimer = () => {
        const rem = computeRemainingSeconds(targetEndsAt, network.getServerNow());
        if (timerEl) timerEl.textContent = formatTimer(rem);
    };
    tickTimer();
    timerInterval = setInterval(tickTimer, 250);
}

network.on('reconnected', ({ restoredSnapshot } = {}) => {
    if (playMode === PLAY_MODES.ONLINE) {
        setNetworkStatusUI('online', '網路已通');
    }
    currentRoom = network.getCurrentRoom();
    if (currentRoom) {
        syncRoomSeatAssignments(currentRoom);
    }
    if (restoredSnapshot?.status === 'PLAYING') {
        gamePhase = GAME_PHASES.PLAYING;
        readyOverlay.style.display = 'none';
        if (Array.isArray(restoredSnapshot.scores)) {
            for (const entry of restoredSnapshot.scores) {
                for (const idx of PLAYER_INDICES) {
                    if (players[idx].sdkPlayerId === entry.playerId && (entry.jumpCount ?? 0) > players[idx].obj.count) {
                        players[idx].obj.count = entry.jumpCount;
                        const ui = getUI(idx);
                        if (ui.hudCount) ui.hudCount.textContent = String(entry.jumpCount);
                    }
                }
            }
            applyRemoteScoreBroadcast(restoredSnapshot.scores);
        }
        startOnlineMatchTimer(restoredSnapshot.endsAt);
        ensureRenderLoopRunning();
    }
    renderCurrentRoomUI();
    updateLayoutForPhase();
    refreshStartButtonState();
});

network.on('rooms:updated', ({ rooms }) => {
    renderOpenRoomsList(rooms);
});

network.on('room:updated', async (room) => {
    currentRoom = room;
    // 當房主呼叫 resetRoom() 時，房間狀態會回到 WAITING / READY，所有端點同步重置回待機準備畫面
    if (gamePhase === GAME_PHASES.ENDED && (room?.status === 'WAITING' || room?.status === 'READY')) {
        gamePhase = GAME_PHASES.SETUP;
        modal.style.display = 'none';
        clearWinnerTrophies();
        resetScoreDisplays();
    }

    syncRoomSeatAssignments(room);

    if (gamePhase === GAME_PHASES.SETUP && room?.config?.durationMs && timerEl) {
        timerEl.textContent = formatTimer(getRoomDurationSeconds(room));
    }
    renderCurrentRoomUI();
    renderLobbyPlayerPreview();
    updateRoomBadgeUI();
    updateLayoutForPhase();
    refreshStartButtonState();
});

network.on('match:countdown', ({ startAtServerTime }) => {
    tutorialGuide?.stopGuide();
    playMode = PLAY_MODES.ONLINE;
    gamePhase = GAME_PHASES.COUNTDOWN;
    lobbyModal?.classList.add('hidden');
    modal.style.display = 'none';
    clearWinnerTrophies();
    resetScoreDisplays();
    updateLayoutForPhase();

    const activeIndices = getActivePlayerIndices(targetPlayerCount);
    activeIndices.forEach((idx) => sendToDevice(idx, 'Reset\r\n'));

    readyOverlay.style.display = 'flex';
    if (readyTitleEl) readyTitleEl.textContent = '☁️ 雲端同步倒數中';
    if (overlayBigStartBtn) overlayBigStartBtn.style.display = 'none';
    if (overlayCancelBtn) overlayCancelBtn.classList.add('hidden');

    PLAYER_INDICES.forEach((slotNum) => {
        const card = getUI(slotNum).readyBox;
        const slot = activeArenaSlots.find((s) => s.slotIdx === slotNum);
        if (!card) return;
        if (!slot) {
            card.classList.add('hidden');
            return;
        }
        card.classList.remove('hidden');
        const label = slot.player?.displayName || `P${slotNum}`;
        card.textContent = `${slot.kind === 'remote' ? '☁️ ' : ''}${label}\nREADY`;
    });

    if (countdownInterval) clearInterval(countdownInterval);
    let lastBeepSec = null;
    const tickCountdown = () => {
        const rem = computeRemainingSeconds(startAtServerTime, network.getServerNow());
        readyCountdownEl.textContent = rem > 0 ? String(rem) : t('countdownGo');
        if (rem > 0 && rem !== lastBeepSec) {
            lastBeepSec = rem;
            playBuzzer('countdown');
        }
    };
    tickCountdown();
    countdownInterval = setInterval(tickCountdown, 200);
});

network.on('match:start', (snapshot) => {
    if (countdownInterval) clearInterval(countdownInterval);
    gamePhase = GAME_PHASES.PLAYING;
    readyOverlay.style.display = 'none';
    playBuzzer('start');

    const activeIndices = getActivePlayerIndices(targetPlayerCount);
    activeIndices.forEach((idx) => sendToDevice(idx, 'get cycle\r\n'));

    if (bgMusic && !bgmMuted) {
        bgMusic.currentTime = 0;
        bgMusic.volume = 0.45;
        bgMusic.play().catch(() => {});
    }

    updateRoomBadgeUI();
    updateLayoutForPhase();
    refreshStartButtonState();
    ensureRenderLoopRunning();
    startOnlineMatchTimer(snapshot?.endsAt);
});

function applyRemoteScoreBroadcast(scores) {
    if (!Array.isArray(scores)) return;
    for (const entry of scores) {
        latestRemoteScores.set(entry.playerId, entry);
        const slot = activeArenaSlots.find(
            (s) => s.kind === 'remote' && s.player.playerId === entry.playerId,
        );
        if (slot) {
            const pObj = players[slot.slotIdx]?.obj;
            const ui = getUI(slot.slotIdx);
            if (pObj) {
                const prev = pObj.count;
                pObj.count = entry.jumpCount ?? entry.score ?? 0;
                if (pObj.count > prev) {
                    pObj.animateJumpVisual();
                }
            }
            if (ui?.hudCount) ui.hudCount.textContent = String(entry.jumpCount ?? 0);
        }
    }

    if (leaderboardList && !liveLeaderboard?.classList.contains('hidden')) {
        const sorted = [...scores].sort((a, b) => (b.jumpCount ?? 0) - (a.jumpCount ?? 0));
        const signature = `live:${sorted.map((s) => `${s.playerId}:${s.jumpCount ?? 0}`).join('|')}`;
        if (signature === lastLeaderboardSignature) return;
        lastLeaderboardSignature = signature;

        if (leaderboardTitle) leaderboardTitle.textContent = '🏆 即時雲端排行';
        const localIds = getLocalSdkPlayerIdSet();
        const frag = document.createDocumentFragment();
        sorted.forEach((entry, index) => {
            const isLocal = localIds.has(entry.playerId);
            const roomPlayer = (currentRoom?.players || []).find((rp) => rp.playerId === entry.playerId);
            const seatIndex = getRoomPlayerSeatIndex(roomPlayer, index + 1);
            const theme = getSeatTheme(seatIndex);
            const row = document.createElement('div');
            row.className = `leaderboard-item${isLocal ? ' is-local' : ''}`;

            const rankEl = document.createElement('span');
            rankEl.className = 'leaderboard-rank';
            rankEl.textContent = `#${index + 1}`;

            const nameEl = document.createElement('span');
            nameEl.className = 'leaderboard-name';
            nameEl.style.color = theme.color;
            nameEl.textContent = entry.displayName || entry.playerId;

            const scoreEl = document.createElement('span');
            scoreEl.className = 'leaderboard-score';
            scoreEl.textContent = String(entry.jumpCount ?? 0);

            row.append(rankEl, nameEl, scoreEl);
            frag.appendChild(row);
        });
        leaderboardList.replaceChildren(frag);
    }
}

network.on('score:broadcast', ({ scores }) => applyRemoteScoreBroadcast(scores));
network.on('game:state', (snapshot) => {
    if (snapshot?.scores) applyRemoteScoreBroadcast(snapshot.scores);
});

network.on('match:finish', () => {
    if (timerInterval) clearInterval(timerInterval);
    gamePhase = GAME_PHASES.ENDED;
    if (bgMusic) bgMusic.pause();
    getActivePlayerIndices(targetPlayerCount).forEach((idx) => sendToDevice(idx, 'set end\r\n'));
});

network.on('match:result', (result) => {
    if (timerInterval) clearInterval(timerInterval);
    gamePhase = GAME_PHASES.ENDED;
    const participants = result?.participants || [];

    if (participants.length > 0) {
        const entries = participants.map((p, idx) => {
            const slot = activeArenaSlots.find((s) =>
                (s.kind === 'local' ? s.player.sdkPlayerId : s.player.playerId) === p.playerId,
            );
            const roomPlayer = (currentRoom?.players || []).find((rp) => rp.playerId === p.playerId);
            const seatIndex = getRoomPlayerSeatIndex(roomPlayer, slot ? slot.slotIdx : idx + 1);
            return {
                idx: slot ? slot.slotIdx : null,
                name: p.displayName || p.playerId,
                color: getSeatTheme(seatIndex).color,
                score: p.jumpCount ?? p.score ?? 0,
            };
        });
        showGameOverResult(entries, { useDisplayName: true });
        return;
    }

    const slotScores = activeArenaSlots.map((slot) => {
        const seatIndex = slot.kind === 'local'
            ? getEffectiveLocalSeatIndex(slot.player.id)
            : getRoomPlayerSeatIndex(slot.player, slot.slotIdx);
        return {
            idx: slot.slotIdx,
            name: slot.player?.displayName,
            color: getSeatTheme(seatIndex).color,
            score: players[slot.slotIdx].obj.count,
        };
    });
    showGameOverResult(slotScores, { useDisplayName: true });
});

network.on('server:error', (err) => {
    console.warn('[Server Error]', err);
});

// --- SETTINGS MODAL ---
function syncSettingsControls() {
    const inRoom = playMode === PLAY_MODES.ONLINE && Boolean(currentRoom);
    document.querySelectorAll('.mode-btn[data-play-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.playMode === playMode);
    });
    document.querySelectorAll('.mode-btn[data-layout-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.layoutMode === layoutMode);
    });
    document.querySelectorAll('.mode-btn[data-player-count]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.playerCount) === targetPlayerCount);
        btn.disabled = inRoom;
        btn.title = inRoom ? '離開房間後可調整本機人數' : '';
    });
    if (playerCountSelect) playerCountSelect.value = String(targetPlayerCount);
    const isGuestInRoom = inRoom && !network.isHost();
    const displayDur = isGuestInRoom ? getRoomDurationSeconds(currentRoom) : configuredDuration;
    if (timeSliderTab) {
        timeSliderTab.value = String(displayDur);
        timeSliderTab.disabled = isGuestInRoom;
    }
    if (timeDisplayTab) timeDisplayTab.textContent = t('durationSeconds', { value: displayDur });
    if (durationLockHint) {
        durationLockHint.classList.toggle('hidden', !isGuestInRoom);
        if (isGuestInRoom) durationLockHint.textContent = `（由房主決定：${displayDur} 秒）`;
    }

    document.querySelectorAll('.mode-btn[data-performance-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.performanceMode === performanceMode);
    });
    if (performanceModeSelect) performanceModeSelect.value = performanceMode;
}

document.getElementById('settings-open-btn')?.addEventListener('click', () => {
    syncSettingsControls();
    settingsModal?.classList.remove('hidden');
});
document.getElementById('settings-cancel-btn')?.addEventListener('click', () => {
    settingsModal?.classList.add('hidden');
});

document.querySelectorAll('.mode-btn[data-play-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn[data-play-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
    });
});

document.querySelectorAll('.mode-btn[data-layout-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn[data-layout-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
    });
});

document.querySelectorAll('.mode-btn[data-player-count]').forEach((btn) => {
    btn.addEventListener('click', () => {
        if (playMode === PLAY_MODES.ONLINE && currentRoom) return;
        document.querySelectorAll('.mode-btn[data-player-count]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (playerCountSelect) playerCountSelect.value = btn.dataset.playerCount;
    });
});

document.querySelectorAll('.mode-btn[data-performance-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn[data-performance-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (performanceModeSelect) performanceModeSelect.value = btn.dataset.performanceMode;
    });
});

document.getElementById('save-settings-btn')?.addEventListener('click', async () => {
    const timeVal = parseInt(timeSliderTab?.value || '30', 10);
    const activePlayMode = document.querySelector('.mode-btn[data-play-mode].active')?.dataset.playMode || playMode;
    const activeLayoutMode = document.querySelector('.mode-btn[data-layout-mode].active')?.dataset.layoutMode || layoutMode;
    const countVal = parseInt(document.querySelector('.mode-btn[data-player-count].active')?.dataset.playerCount || '2', 10);
    const selectedPerf = normalizePerformanceMode(document.querySelector('.mode-btn[data-performance-mode].active')?.dataset.performanceMode || performanceMode);

    const inRoom = playMode === PLAY_MODES.ONLINE && Boolean(currentRoom);
    configuredDuration = timeVal;
    layoutMode = activeLayoutMode;
    if (!inRoom) {
        targetPlayerCount = countVal;
    }

    localStorage.setItem(STORAGE_KEYS.LAYOUT_MODE, layoutMode);

    applyPerformanceMode(selectedPerf);
    if (timerEl) timerEl.textContent = formatTimer(configuredDuration);
    applyPlayModeSelection(activePlayMode);

    if (playMode === PLAY_MODES.ONLINE && network.isConnected && !currentRoom) {
        await syncLocalPlayersToSdk().catch(() => {});
    }

    settingsModal?.classList.add('hidden');
});

timeSliderTab?.addEventListener('input', (e) => {
    if (timeDisplayTab) timeDisplayTab.textContent = t('durationSeconds', { value: e.target.value });
});

// --- BLE BUTTON BINDINGS ---
PLAYER_INDICES.forEach((idx) => {
    const ui = getUI(idx);
    if (ui.connectBtn) ui.connectBtn.addEventListener('click', () => connectDevice(idx));
});

// --- KEYBOARD DEBUG / SIMULATION ---
document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const code = e.code;
    PLAYER_INDICES.forEach((idx) => {
        if (players[idx].triggerKeys.includes(code)) {
            if (gamePhase === GAME_PHASES.PLAYING) {
                triggerLocalPlayerJump(idx);
            }
        }
    });
});

window.enableKeyboardMode = function () {
    PLAYER_INDICES.forEach((idx) => {
        const p = players[idx];
        if (!p.connected) {
            p.connected = true;
            p.isSimulated = true;
            p.device = { name: `SIM_${idx}`, gatt: { connected: true } };
            refreshLocalPlayerIdentity(idx);
        }
    });
    getActivePlayerIndices(targetPlayerCount).forEach((idx) => {
        void syncLocalPlayerStateToServer(idx);
    });
    refreshConnectionDisplays();
    updateLayoutForPhase();
    renderLobbyPlayerPreview();
};

function applyPlayModeSelection(nextMode) {
    playMode = nextMode === PLAY_MODES.LOCAL ? PLAY_MODES.LOCAL : PLAY_MODES.ONLINE;
    localStorage.setItem(STORAGE_KEYS.PLAY_MODE, playMode);
    if (playMode === PLAY_MODES.LOCAL) {
        setNetworkStatusUI('online', '單機練習');
    } else if (network.isConnected) {
        setNetworkStatusUI('online', '網路已通');
    } else {
        connectToGameServer().catch(() => {});
    }
    updateRoomBadgeUI();
    updateLayoutForPhase();
    refreshStartButtonState();
}

// --- INIT ---
if (timerEl) timerEl.textContent = formatTimer(configuredDuration);
refreshConnectionDisplays();
updateRoomBadgeUI();
updateLayoutForPhase();

if (playMode === PLAY_MODES.ONLINE) {
    connectToGameServer().catch(() => {});
} else {
    setNetworkStatusUI('online', '單機練習');
}

tutorialGuide = initTutorialGuide({
    getPlayMode: () => playMode,
    setPlayMode: (nextMode) => applyPlayModeSelection(nextMode),
    connectFirstRope: () => connectDevice(1),
    enableKeyboardDemo: () => window.enableKeyboardMode(),
    isFirstRopeConnected: () => Boolean(players[1]?.connected),
    openRoomLobby: () => openLobbyModal(),
    openSettings: () => {
        syncSettingsControls();
        settingsModal?.classList.remove('hidden');
    },
    hasActiveRoom: () => Boolean(currentRoom),
    onClose: () => refreshStartButtonState(),
});

window.addEventListener('resize', () => {
    scheduleAutoPerformanceRefresh(180);
    PLAYER_INDICES.forEach((idx) => players[idx]?.obj?.resizeCanvas());
});
window.addEventListener('orientationchange', () => {
    setTimeout(() => PLAYER_INDICES.forEach((idx) => players[idx]?.obj?.resizeCanvas()), 200);
    scheduleAutoPerformanceRefresh(280);
});

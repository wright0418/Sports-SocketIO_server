// =====================================================
//  PURE GAME LOGIC HELPERS
//  Keep this file DOM-free so rules can be reviewed and tested independently.
// =====================================================

export const PLAYER_INDICES = [1, 2, 3, 4];

export const GAME_PHASES = Object.freeze({
    SETUP: 'SETUP',
    WAIT_START: 'WAIT_START',
    COUNTDOWN: 'COUNTDOWN',
    PLAYING: 'PLAYING',
    ENDED: 'ENDED',
});

export const PLAY_MODES = Object.freeze({
    LOCAL: 'local',
    ONLINE: 'online',
});

export const LAYOUT_MODES = Object.freeze({
    AUTO: 'auto',
    ROW: 'row',
    GRID: 'grid',
});

export const DEFAULT_GAME_CONFIG = Object.freeze({
    duration: 30,
    playerCount: 2,
    serverUrl: 'https://ridgerealm.com/games-server',
    playMode: PLAY_MODES.ONLINE,
    layoutMode: LAYOUT_MODES.AUTO,
});

export const ROOM_PLAYER_PALETTE = Object.freeze([
    Object.freeze({ color: '#00f0ff', glow: 'rgba(0, 240, 255, 0.6)', border: 'rgba(0, 240, 255, 0.45)' }),
    Object.freeze({ color: '#ff3c00', glow: 'rgba(255, 60, 0, 0.6)', border: 'rgba(255, 60, 0, 0.45)' }),
    Object.freeze({ color: '#4ade80', glow: 'rgba(74, 222, 128, 0.6)', border: 'rgba(74, 222, 128, 0.45)' }),
    Object.freeze({ color: '#a855f7', glow: 'rgba(168, 85, 247, 0.6)', border: 'rgba(168, 85, 247, 0.45)' }),
    Object.freeze({ color: '#facc15', glow: 'rgba(250, 204, 21, 0.6)', border: 'rgba(250, 204, 21, 0.45)' }),
    Object.freeze({ color: '#f472b6', glow: 'rgba(244, 114, 182, 0.6)', border: 'rgba(244, 114, 182, 0.45)' }),
    Object.freeze({ color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.6)', border: 'rgba(56, 189, 248, 0.45)' }),
    Object.freeze({ color: '#a3e635', glow: 'rgba(163, 230, 53, 0.6)', border: 'rgba(163, 230, 53, 0.45)' }),
    Object.freeze({ color: '#fb7185', glow: 'rgba(251, 113, 133, 0.6)', border: 'rgba(251, 113, 133, 0.45)' }),
    Object.freeze({ color: '#818cf8', glow: 'rgba(129, 140, 248, 0.6)', border: 'rgba(129, 140, 248, 0.45)' }),
    Object.freeze({ color: '#2dd4bf', glow: 'rgba(45, 212, 191, 0.6)', border: 'rgba(45, 212, 191, 0.45)' }),
    Object.freeze({ color: '#fb923c', glow: 'rgba(251, 146, 60, 0.6)', border: 'rgba(251, 146, 60, 0.45)' }),
]);

export const PLAYER_COLORS = Object.freeze({
    1: ROOM_PLAYER_PALETTE[0].color,
    2: ROOM_PLAYER_PALETTE[1].color,
    3: ROOM_PLAYER_PALETTE[2].color,
    4: ROOM_PLAYER_PALETTE[3].color,
});

export function getSeatTheme(seatIndex) {
    const safeSeat = Number.isInteger(seatIndex) && seatIndex >= 1 ? seatIndex : 1;
    return ROOM_PLAYER_PALETTE[(safeSeat - 1) % ROOM_PLAYER_PALETTE.length];
}

const VIRTUAL_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateVirtualCode(length = 4) {
    let code = '';
    for (let i = 0; i < length; i++) {
        code += VIRTUAL_CODE_CHARS[Math.floor(Math.random() * VIRTUAL_CODE_CHARS.length)];
    }
    return code;
}

export function extractBleSuffix(deviceName) {
    if (typeof deviceName !== 'string') return null;
    const cleaned = deviceName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!cleaned) return null;
    return cleaned.slice(-4);
}

export function buildAutoPlayerName({
    seatIndex = null,
    localIndex = 1,
    bleSuffix = null,
    virtualCode = '0000',
    isSimulated = false,
} = {}) {
    const num = Number.isInteger(seatIndex) && seatIndex >= 1 ? seatIndex : (Number(localIndex) || 1);
    const suffix = bleSuffix || (isSimulated ? `SIM${Number(localIndex) || 1}` : (virtualCode || '0000'));
    return `P${num}_${suffix}`;
}

export const TRIGGER_KEY_MAP = Object.freeze({
    1: ['KeyQ', 'KeyA'],
    2: ['KeyO', 'KeyL'],
    3: ['KeyZ', 'KeyX'],
    4: ['KeyM', 'Comma'],
});

export function createInitialPlayers() {
    return PLAYER_INDICES.reduce((players, idx) => {
        const virtualCode = generateVirtualCode(4);
        players[idx] = {
            id: idx,
            connected: false,
            isSimulated: false,
            isRemote: false,
            remotePlayerId: null,
            sdkPlayerId: null,
            seatIndex: null,
            virtualCode,
            bleSuffix: null,
            displayName: buildAutoPlayerName({ localIndex: idx, virtualCode }),
            device: null,
            txChar: null,
            rxChar: null,
            onDataInput: null,
            onGattDisconnected: null,
            buffer: '',
            color: PLAYER_COLORS[idx],
            coreId: `p${idx}-core`,
            canvasId: `c${idx}`,
            obj: null,
            triggerKeys: [...TRIGGER_KEY_MAP[idx]],
        };
        return players;
    }, {});
}

export function getActivePlayerIndices(targetPlayerCount) {
    const count = Math.max(1, Math.min(4, Number(targetPlayerCount) || DEFAULT_GAME_CONFIG.playerCount));
    return PLAYER_INDICES.filter((idx) => idx <= count);
}

export function getConnectedIndices(players) {
    return PLAYER_INDICES.filter((idx) => Boolean(players[idx]?.connected));
}

export function getConnectedAndEligibleIndices(players, { targetPlayerCount = PLAYER_INDICES.length } = {}) {
    return getActivePlayerIndices(targetPlayerCount)
        .filter((idx) => Boolean(players[idx]?.connected));
}

export function getBleDeviceName(player, fallbackIndex) {
    const name = player?.device?.name?.trim();
    return name || `BLE 裝置 ${fallbackIndex ?? ''}`.trim();
}

export function formatTimer(seconds) {
    const safeSeconds = Math.max(0, Math.ceil(Number(seconds) || 0));
    return String(safeSeconds).padStart(2, '0');
}

export function computeRemainingSeconds(targetServerTimeMs, serverNowMs) {
    if (!Number.isFinite(targetServerTimeMs) || !Number.isFinite(serverNowMs)) return 0;
    return Math.max(0, Math.ceil((targetServerTimeMs - serverNowMs) / 1000));
}

export function parseDeviceTotalLine(line) {
    if (typeof line !== 'string') return null;
    const match = line.trim().match(/^send,(\d+)$/);
    return match ? Number.parseInt(match[1], 10) : null;
}

export function getDeviceTotalUpdate(currentCount, deviceTotal) {
    if (!Number.isFinite(deviceTotal) || deviceTotal < 0) {
        return { type: 'ignore', diff: 0, nextCount: currentCount };
    }

    const diff = deviceTotal - currentCount;
    if (diff > 0) return { type: 'increment', diff, nextCount: deviceTotal };
    if (diff < 0) return { type: 'reset', diff, nextCount: deviceTotal };
    return { type: 'none', diff: 0, nextCount: currentCount };
}

export function resolveFirstPlace(scoreEntries) {
    const scores = [...scoreEntries]
        .filter((entry) => Number.isFinite(entry?.score))
        .sort((a, b) => b.score - a.score);

    if (scores.length === 0) {
        return { scores: [], winners: [], maxScore: 0, isDraw: false };
    }

    const maxScore = scores[0].score;
    const winners = scores.filter((entry) => entry.score === maxScore);
    return { scores, winners, maxScore, isDraw: winners.length > 1 };
}

export function resetRoundState(player) {
    if (!player) return;
    player.count = 0;
    player.jumpHistory = [];
    player.speed = 0;
    player.particles = [];
}

/**
 * Normalize serverUrl so trailing slashes are stripped.
 */
export function normalizeServerUrl(url) {
    const raw = typeof url === 'string' ? url.trim() : '';
    if (!raw) return DEFAULT_GAME_CONFIG.serverUrl;
    return raw.replace(/\/+$/, '');
}

/**
 * Build a unified Arena slot assignment for Online mode:
 * Local players occupy slots first (up to 4), followed by remote players up to 4 total panels.
 * Returns { slots: Array<{ slotIdx, kind: 'local'|'remote', player }>, overflowRemote: Array }
 */
export function assignArenaSlots(localSlots, remotePlayers, { isSpectator = false } = {}) {
    const slots = [];
    const usedIds = new Set();

    if (!isSpectator) {
        for (const local of localSlots) {
            if (slots.length >= 4) break;
            slots.push({ slotIdx: slots.length + 1, kind: 'local', player: local });
            if (local.sdkPlayerId) usedIds.add(local.sdkPlayerId);
        }
    }

    const remainingRemotes = (remotePlayers || []).filter(
        (rp) => rp && rp.role !== 'SPECTATOR' && !usedIds.has(rp.playerId),
    );

    const overflowRemote = [];
    for (const rp of remainingRemotes) {
        if (slots.length < 4) {
            slots.push({ slotIdx: slots.length + 1, kind: 'remote', player: rp });
        } else {
            overflowRemote.push(rp);
        }
    }

    return { slots, overflowRemote };
}

/**
 * Resolve CSS layout class for Arena based on layoutMode and visible panel count.
 */
export function resolveArenaLayoutClass(layoutMode, visibleCount) {
    const count = Math.max(1, Number(visibleCount) || 1);
    if (layoutMode === LAYOUT_MODES.GRID) return 'layout-grid';
    if (layoutMode === LAYOUT_MODES.ROW) return count >= 3 ? 'grid-mode' : '';
    // AUTO: 1-2 row, 3-4 compact grid-mode
    return count >= 3 ? 'grid-mode' : '';
}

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

export const PLAYER_COLORS = Object.freeze({
    1: '#00f0ff',
    2: '#ff3c00',
    3: '#4ade80',
    4: '#a855f7',
});

export const TRIGGER_KEY_MAP = Object.freeze({
    1: ['KeyQ', 'KeyA'],
    2: ['KeyO', 'KeyL'],
    3: ['KeyZ', 'KeyX'],
    4: ['KeyM', 'Comma'],
});

export function createInitialPlayers() {
    return PLAYER_INDICES.reduce((players, idx) => {
        players[idx] = {
            id: idx,
            connected: false,
            isRemote: false,
            remotePlayerId: null,
            sdkPlayerId: null,
            displayName: `P${idx}`,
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

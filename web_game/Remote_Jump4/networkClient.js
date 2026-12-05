// =====================================================
//  EDUSPORTS MULTIPLAYER SDK WRAPPER
//  Connects Remote_Jump4 (external host) to Game Server Socket.IO
// =====================================================

import { normalizeServerUrl } from './gameLogic.js?v=1.1.0';

const loadingScriptPromises = new Map();

async function ensureSdkLoaded(serverUrl) {
    if (window.EduSports?.EduSportsMultiplayer) {
        return window.EduSports;
    }

    const base = normalizeServerUrl(serverUrl);
    const scriptUrl = `${base}/sdk/edusports-sdk.global.js`;

    let loadPromise = loadingScriptPromises.get(scriptUrl);
    if (!loadPromise) {
        loadPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = scriptUrl;
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => {
                loadingScriptPromises.delete(scriptUrl);
                script.remove();
                reject(new Error(`無法載入 SDK：${scriptUrl}`));
            };
            document.head.appendChild(script);
        });
        loadingScriptPromises.set(scriptUrl, loadPromise);
    }

    await loadPromise;

    if (!window.EduSports?.EduSportsMultiplayer) {
        loadingScriptPromises.delete(scriptUrl);
        throw new Error('EduSports SDK 載入失敗，請確認伺服器位址是否正確');
    }
    return window.EduSports;
}

export class JumpNetworkClient {
    constructor() {
        this.sdk = null;
        this.serverUrl = '';
        this.clientInstanceId = null;
        this.isConnected = false;
        this.rttMs = null;
        this.listeners = new Map();
        this.sdkUnsubscribers = [];
        this.connectPromise = null;
        this.connectingUrl = '';
    }

    on(event, handler) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        this.listeners.get(event).add(handler);
        return () => this.listeners.get(event)?.delete(handler);
    }

    _emit(event, payload) {
        const set = this.listeners.get(event);
        if (!set) return;
        for (const fn of set) {
            try {
                fn(payload);
            } catch (err) {
                console.error(`[NetworkClient] listener error on ${event}:`, err);
            }
        }
    }

    _clearSdkSubscriptions() {
        for (const unsub of this.sdkUnsubscribers) {
            try { unsub(); } catch (_) { /* ignore */ }
        }
        this.sdkUnsubscribers = [];
    }

    async connect(serverUrl) {
        const normalized = normalizeServerUrl(serverUrl);
        if (this.sdk && this.isConnected && this.serverUrl === normalized) {
            return { clientInstanceId: this.clientInstanceId };
        }
        if (this.connectPromise && this.connectingUrl === normalized) {
            return this.connectPromise;
        }

        this.connectingUrl = normalized;
        this.connectPromise = (async () => {
            if (this.sdk) {
                this.disconnect();
            }

            const { EduSportsMultiplayer } = await ensureSdkLoaded(normalized);
            this.serverUrl = normalized;
            this.sdk = new EduSportsMultiplayer({
                serverUrl: normalized,
                modeId: 'multiplayer',
                tickThrottleMs: 200,
                heartbeatIntervalMs: 5000,
                ackTimeoutMs: 6000,
                autoReconnect: true,
                offlineEventBufferEnabled: true,
            });

            const forwardEvents = [
                'connected',
                'disconnected',
                'reconnected',
                'clock:synced',
                'rooms:updated',
                'room:updated',
                'player:joined',
                'player:left',
                'player:disconnected',
                'player:reconnected',
                'device:updated',
                'match:countdown',
                'match:start',
                'game:state',
                'score:broadcast',
                'game:event',
                'match:finish',
                'match:result',
                'server:error',
            ];

            for (const ev of forwardEvents) {
                const unsub = this.sdk.on(ev, (data) => {
                    if (ev === 'connected') {
                        this.isConnected = true;
                        this.clientInstanceId = data?.clientInstanceId || this.clientInstanceId;
                    } else if (ev === 'disconnected') {
                        this.isConnected = false;
                    } else if (ev === 'reconnected') {
                        this.isConnected = true;
                    } else if (ev === 'clock:synced' && typeof data?.rttMs === 'number') {
                        this.rttMs = data.rttMs;
                    }
                    this._emit(ev, data);
                });
                this.sdkUnsubscribers.push(unsub);
            }

            const conn = await this.sdk.connect();
            this.isConnected = true;
            this.clientInstanceId = conn.clientInstanceId;
            return conn;
        })();

        try {
            return await this.connectPromise;
        } finally {
            this.connectPromise = null;
            this.connectingUrl = '';
        }
    }

    disconnect() {
        this._clearSdkSubscriptions();
        if (this.sdk) {
            try {
                this.sdk.disconnect();
            } catch (_) { /* ignore */ }
            this.sdk = null;
        }
        this.isConnected = false;
        this.clientInstanceId = null;
        this.rttMs = null;
    }

    async fetchOpenRooms() {
        if (!this.serverUrl) return [];
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        try {
            const res = await fetch(`${this.serverUrl}/api/rooms`, {
                method: 'GET',
                mode: 'cors',
                signal: controller.signal,
            });
            const data = await res.json();
            if (!res.ok || !data.ok) {
                throw new Error(data?.error?.message || `HTTP ${res.status}`);
            }
            return data.rooms || [];
        } finally {
            clearTimeout(timeoutId);
        }
    }

    getLocalPlayers() {
        return this.sdk ? this.sdk.getLocalPlayers() : [];
    }

    async registerLocalPlayer({ playerId, displayName, deviceId, teamId = null }) {
        if (!this.sdk) throw new Error('尚未連線至伺服器');
        const payload = { displayName, deviceId, teamId };
        if (playerId) payload.playerId = playerId;
        return this.sdk.registerLocalPlayer(payload);
    }

    async removeLocalPlayer(playerId) {
        if (!this.sdk || !playerId) return;
        return this.sdk.removeLocalPlayer(playerId);
    }

    async updateDeviceStatus({ deviceId, connectionStatus, assignedPlayerId }) {
        if (!this.sdk || !this.isConnected) return;
        try {
            await this.sdk.updateDeviceStatus({ deviceId, connectionStatus, assignedPlayerId });
        } catch (err) {
            console.warn('[NetworkClient] updateDeviceStatus failed:', err);
        }
    }

    async createRoom({ maxPlayers = 12, durationMs = 30000 } = {}) {
        if (!this.sdk) throw new Error('尚未連線至伺服器');
        return this.sdk.createRoom({
            gameModeId: 'multiplayer',
            maxPlayers,
            config: { durationMs },
        });
    }

    async joinRoom(codeOrId, { asSpectator = false } = {}) {
        if (!this.sdk) throw new Error('尚未連線至伺服器');
        return this.sdk.joinRoom(codeOrId, { asSpectator });
    }

    async leaveRoom() {
        if (!this.sdk) return;
        return this.sdk.leaveRoom();
    }

    async setPlayerReady(playerId, ready = true) {
        if (!this.sdk || !playerId) return null;
        return this.sdk.setReady(playerId, ready);
    }

    async setAllLocalPlayersReady(ready = true) {
        if (!this.sdk) return;
        return this.sdk.setAllLocalPlayersReady(ready);
    }

    async requestMatchStart(countdownMs = 3000) {
        if (!this.sdk) throw new Error('尚未連線至伺服器');
        return this.sdk.requestMatchStart(countdownMs);
    }

    async resetRoom({ durationMs } = {}) {
        if (!this.sdk) throw new Error('尚未連線至伺服器');
        const payload = { gameModeId: 'multiplayer' };
        if (Number.isFinite(durationMs)) {
            payload.config = { durationMs };
        }
        return this.sdk.resetRoom(payload);
    }

    emitJumpTick(playerId, { totalJumps, deltaJumps, rpm, energy = 0 }) {
        if (!this.sdk || !this.isConnected || !playerId) return;
        const payload = {
            totalJumps,
            rpm,
            energy,
        };
        // Only pass deltaJumps when explicitly set; omitting it lets the server compute
        // (totalJumps - track.jumpCount) accurately across 200ms throttled tick coalescing.
        if (Number.isFinite(deltaJumps)) {
            payload.deltaJumps = deltaJumps;
        }
        this.sdk.emitPlayerTick(playerId, 'jump:tick', payload);
    }

    getServerNow() {
        return this.sdk ? this.sdk.getServerNow() : Date.now();
    }

    getCurrentRoom() {
        return this.sdk ? this.sdk.getCurrentRoom() : null;
    }

    getLatestSnapshot() {
        return this.sdk ? this.sdk.getLatestSnapshot() : null;
    }

    isHost() {
        const room = this.getCurrentRoom();
        if (!room || !this.clientInstanceId) return false;
        return room.ownerClientInstanceId === this.clientInstanceId;
    }
}

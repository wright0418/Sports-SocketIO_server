import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ErrorCode,
  MatchState,
  PlayerRole,
  RoomState,
  type PlayerState,
} from '@edusports/shared';
import { loadConfig } from '../src/config/index.js';
import { createHttpApp } from '../src/http/routes.js';
import {
  GameEventManager,
  MAX_SEEN_EVENT_IDS,
  type ActiveMatchContext,
} from '../src/managers/GameEventManager.js';
import { PlayerManager } from '../src/managers/PlayerManager.js';
import { RoomManager } from '../src/managers/RoomManager.js';
import { TeamManager } from '../src/managers/TeamManager.js';
import { BombPassModeModule } from '../src/modes/bombPassMode.js';
import { MultiplayerModeModule } from '../src/modes/multiplayerMode.js';
import { GameModeRegistry } from '../src/modes/registry.js';
import type { PersistenceService } from '../src/db/persistence.js';

function createMockPersistence(): PersistenceService {
  const noopAsync = async () => {};
  return {
    upsertClientInstance: noopAsync,
    upsertUser: noopAsync,
    upsertDevice: noopAsync,
    saveRoom: noopAsync,
    createMatch: noopAsync,
    saveStateSnapshot: noopAsync,
    finishMatch: noopAsync,
    enqueueCriticalEvent: () => {},
  } as unknown as PersistenceService;
}

function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    playerId: 'p1',
    clientInstanceId: 'c1',
    displayName: 'Player 1',
    deviceId: null,
    teamId: null,
    role: PlayerRole.PLAYER,
    ready: false,
    connectionStatus: 'CONNECTED',
    ...overrides,
  };
}

describe('EduSports Unit Tests', () => {
  it('TeamManager builds dynamic teams without duplicating playerIds', () => {
    const teamManager = new TeamManager();
    const teams = teamManager.buildTeamsFromPlayers([
      makePlayer({ playerId: 'p1', teamId: 'red' }),
      makePlayer({ playerId: 'p2', teamId: 'blue' }),
      makePlayer({ playerId: 'p3', teamId: 'red' }),
      makePlayer({ playerId: 'p3', teamId: 'red' }),
      makePlayer({ playerId: 'p4', teamId: null }),
    ]);

    expect(teams).toHaveLength(2);
    expect(teams.find((t) => t.teamId === 'red')?.playerIds).toEqual(['p1', 'p3']);
    expect(teams.find((t) => t.teamId === 'blue')?.playerIds).toEqual(['p2']);
  });

  it('RoomManager masks clientInstanceIds in public summaries, assigns spectators when full, and transfers owner on leave', () => {
    const persistence = createMockPersistence();
    const modeRegistry = new GameModeRegistry();
    const playerManager = new PlayerManager(6, 30000, persistence);
    const teamManager = new TeamManager();
    const roomManager = new RoomManager(modeRegistry, playerManager, teamManager, persistence);

    playerManager.registerClient('client-a', 'sock-a');
    playerManager.addLocalPlayer('client-a', { playerId: 'pa', displayName: 'Alice' });
    playerManager.registerClient('client-b', 'sock-b');
    playerManager.addLocalPlayer('client-b', { playerId: 'pb', displayName: 'Bob' });
    playerManager.registerClient('client-c', 'sock-c');
    playerManager.addLocalPlayer('client-c', { playerId: 'pc', displayName: 'Charlie' });

    const created = roomManager.createRoom('client-a', {
      gameModeId: 'multiplayer',
      maxPlayers: 2,
    });

    roomManager.joinRoom('client-b', { roomCodeOrId: created.roomCode });
    const third = roomManager.joinRoom('client-c', { roomCodeOrId: created.roomCode });
    expect(third.joinedPlayers[0].role).toBe(PlayerRole.SPECTATOR);

    const publicRooms = roomManager.listPublicRooms();
    expect(publicRooms).toHaveLength(1);
    expect('ownerClientInstanceId' in publicRooms[0]).toBe(false);
    expect('clientInstanceId' in publicRooms[0].players[0]).toBe(false);

    const left = roomManager.leaveRoom('client-a', created.roomId);
    expect(left?.room.ownerClientInstanceId).toBe('client-b');
    expect(left?.room.ownerPlayerId).toBe('pb');

    // Remaining players leave -> room closes & is removed from active list
    roomManager.leaveRoom('client-b', created.roomId);
    const lastLeft = roomManager.leaveRoom('client-c', created.roomId);
    expect(lastLeft?.room.status).toBe(RoomState.CLOSED);
    expect(roomManager.listPublicRooms()).toHaveLength(0);
  });

  it('BombPassModeModule enforces jump threshold before pass and eliminates holder on fuse expiration', () => {
    const mode = new BombPassModeModule();
    const now = 1_000_000;
    mode.initialize({
      matchId: 'm1',
      roomId: 'r1',
      config: { durationMs: 60_000, fuseDurationMs: 5_000, jumpsRequiredToPass: 3 },
      players: [makePlayer({ playerId: 'p1' }), makePlayer({ playerId: 'p2' })],
      teams: [],
      startedAt: now,
      endsAt: now + 60_000,
    });
    mode.start(now);

    const initialState = mode.getState().modeState as { bombHolderPlayerId: string };
    const holder = initialState.bombHolderPlayerId;
    const other = holder === 'p1' ? 'p2' : 'p1';

    // Passing before reaching 3 jumps fails
    expect(() =>
      mode.handleEvent(
        {
          protocolVersion: '1.0',
          eventId: randomUUID(),
          eventType: 'bomb:pass',
          category: 'critical',
          matchId: 'm1',
          roomId: 'r1',
          playerId: holder,
          clientInstanceId: 'c1',
          sequence: 1,
          clientTimestamp: now,
          payload: {},
        },
        now + 100,
        0,
      ),
    ).toThrow(/jumps/i);

    // Jump 3 times then pass
    mode.handleEvent(
      {
        protocolVersion: '1.0',
        eventId: randomUUID(),
        eventType: 'bomb:jump',
        category: 'telemetry',
        matchId: 'm1',
        roomId: 'r1',
        playerId: holder,
        clientInstanceId: 'c1',
        sequence: 2,
        clientTimestamp: now + 200,
        payload: { deltaJumps: 3, rpm: 120 },
      },
      now + 200,
      0,
    );

    const passOutcome = mode.handleEvent(
      {
        protocolVersion: '1.0',
        eventId: randomUUID(),
        eventType: 'bomb:pass',
        category: 'critical',
        matchId: 'm1',
        roomId: 'r1',
        playerId: holder,
        clientInstanceId: 'c1',
        sequence: 3,
        clientTimestamp: now + 300,
        payload: { targetPlayerId: other },
      },
      now + 300,
      0,
    );
    expect(passOutcome.broadcastEvent?.eventType).toBe('bomb:passed');

    // Fuse expires on `other`, leaving `holder` as last survivor -> match finishes
    const tickOutcome = mode.tick(now + 6_000);
    expect(tickOutcome.broadcastEvent?.eventType).toBe('bomb:exploded');
    expect(tickOutcome.matchShouldFinish?.reason).toBe('LAST_SURVIVOR');

    const result = mode.finish(now + 6_000, 'LAST_SURVIVOR');
    expect(result.winnerPlayerIds).toEqual([holder]);
  });

  it('GameEventManager caps seenEventIds at MAX_SEEN_EVENT_IDS and rejects duplicates', () => {
    const persistence = createMockPersistence();
    const playerManager = new PlayerManager(6, 30000, persistence);
    playerManager.registerClient('c1', 's1');
    const p1 = playerManager.addLocalPlayer('c1', { playerId: 'p1', displayName: 'P1' });

    const eventManager = new GameEventManager(playerManager, persistence);
    const mode = new MultiplayerModeModule();
    const now = 1_000_000;
    mode.initialize({
      matchId: 'm1',
      roomId: 'r1',
      config: { durationMs: 60_000, maxJumpsPerSecond: 100 },
      players: [p1],
      teams: [],
      startedAt: now,
      endsAt: now + 60_000,
    });
    mode.start(now);

    const roomRecord = {
      roomId: 'r1',
      roomCode: 'ABCDEF',
      gameModeId: 'multiplayer',
      ownerClientInstanceId: 'c1',
      ownerPlayerId: 'p1',
      status: RoomState.PLAYING,
      maxPlayers: 4,
      players: new Map([[p1.playerId, p1]]),
      teams: [],
      activeMatchId: 'm1',
      config: {},
      createdAt: now,
    };

    const matchCtx: ActiveMatchContext = {
      matchId: 'm1',
      room: roomRecord,
      mode,
      status: MatchState.PLAYING,
      seenEventIds: new Set<string>(),
      lastSequenceByPlayer: new Map<string, number>(),
      playerDisconnectWindowMs: new Map<string, number>(),
    };

    const firstId = randomUUID();
    eventManager.validateAndProcess(
      'c1',
      {
        protocolVersion: '1.0',
        eventId: firstId,
        eventType: 'jump:tick',
        category: 'telemetry',
        matchId: 'm1',
        roomId: 'r1',
        playerId: 'p1',
        clientInstanceId: 'c1',
        sequence: 1,
        clientTimestamp: now,
        payload: { totalJumps: 1, rpm: 100, energy: 1 },
      },
      matchCtx,
      now + 100,
    );

    // Duplicate eventId is rejected
    expect(() =>
      eventManager.validateAndProcess(
        'c1',
        {
          protocolVersion: '1.0',
          eventId: firstId,
          eventType: 'jump:tick',
          category: 'telemetry',
          matchId: 'm1',
          roomId: 'r1',
          playerId: 'p1',
          clientInstanceId: 'c1',
          sequence: 2,
          clientTimestamp: now,
          payload: { totalJumps: 2, rpm: 100, energy: 2 },
        },
        matchCtx,
        now + 200,
      ),
    ).toThrow(/Duplicate eventId/);

    // Fill beyond MAX_SEEN_EVENT_IDS -> size stays bounded
    for (let i = 2; i <= MAX_SEEN_EVENT_IDS + 20; i++) {
      eventManager.validateAndProcess(
        'c1',
        {
          protocolVersion: '1.0',
          eventId: randomUUID(),
          eventType: 'jump:tick',
          category: 'telemetry',
          matchId: 'm1',
          roomId: 'r1',
          playerId: 'p1',
          clientInstanceId: 'c1',
          sequence: i,
          clientTimestamp: now,
          payload: { totalJumps: i, rpm: 100, energy: i },
        },
        matchCtx,
        now + 1000 + i * 20,
      );
    }

    expect(matchCtx.seenEventIds.size).toBe(MAX_SEEN_EVENT_IDS);
    expect(matchCtx.seenEventIds.has(firstId)).toBe(false);
  });

  it('HTTP routes mask clientInstanceId on GET /api/rooms/:codeOrId and rate-limit POST /api/auth/session', async () => {
    const persistence = createMockPersistence();
    const modeRegistry = new GameModeRegistry();
    const playerManager = new PlayerManager(6, 30000, persistence);
    const teamManager = new TeamManager();
    const roomManager = new RoomManager(modeRegistry, playerManager, teamManager, persistence);

    playerManager.registerClient('secret-client', 'sock-1');
    playerManager.addLocalPlayer('secret-client', { playerId: 'p1', displayName: 'Host' });
    const room = roomManager.createRoom('secret-client', { gameModeId: 'multiplayer' });

    const app = createHttpApp({
      config: loadConfig({ port: 0 }),
      modeRegistry,
      roomManager,
      matchManager: { getFinishedResult: () => undefined } as never,
      persistence,
      authRateLimit: { windowMs: 60_000, maxRequests: 2 },
    });

    const srv = http.createServer(app);
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
    const addr = srv.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const roomRes = await fetch(`${baseUrl}/api/rooms/${room.roomCode}`);
      expect(roomRes.status).toBe(200);
      const roomJson = (await roomRes.json()) as { ok: boolean; room: Record<string, unknown> };
      expect(roomJson.ok).toBe(true);
      expect('ownerClientInstanceId' in roomJson.room).toBe(false);
      const players = roomJson.room.players as Array<Record<string, unknown>>;
      expect('clientInstanceId' in players[0]).toBe(false);

      const r1 = await fetch(`${baseUrl}/api/auth/session`, { method: 'POST' });
      const r2 = await fetch(`${baseUrl}/api/auth/session`, { method: 'POST' });
      const r3 = await fetch(`${baseUrl}/api/auth/session`, { method: 'POST' });
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
      const r3Json = (await r3.json()) as { error: { code: string } };
      expect(r3Json.error.code).toBe(ErrorCode.RATE_LIMITED);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });
});

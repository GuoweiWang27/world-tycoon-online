(() => {
  "use strict";

  class RealtimeClient {
    constructor() {
      this.socket = null;
      this.listeners = new Map();
      this.connectPromise = null;
      this.connected = false;
      this.mode = "idle";
      this.token = null;
      this.roomCode = null;
      this.cursor = 0;
      this.retryTimer = null;
      this.pollTimer = null;
      this.polling = false;
      this.pollBusy = false;
      this.actionQueue = Promise.resolve();
      this.pollErrorCount = 0;
      this.retryCount = 0;
      this.manualClose = false;
    }

    on(type, handler) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(handler);
      return () => this.listeners.get(type)?.delete(handler);
    }

    emit(type, payload) {
      this.listeners.get(type)?.forEach((handler) => handler(payload));
      if (type !== "*") this.listeners.get("*")?.forEach((handler) => handler({ type, payload }));
    }

    isForcedPolling() {
      return new URLSearchParams(window.location.search).get("transport") === "poll";
    }

    connect() {
      if (this.connected) return Promise.resolve();
      if (this.connectPromise) return this.connectPromise;
      this.manualClose = false;
      this.connectPromise = (async () => {
        if (!this.isForcedPolling()) {
          try {
            await this.connectSocket();
            return;
          } catch {
            // Some public tunnels proxy HTTP but reject WebSocket upgrades.
          }
        }
        await this.connectPolling();
      })().finally(() => {
        this.connectPromise = null;
      });
      return this.connectPromise;
    }

    connectSocket() {
      if (this.socket?.readyState === WebSocket.OPEN) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
        let settled = false;
        this.socket = socket;

        const fail = (error) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          this.socket = null;
          try {
            socket.close();
          } catch {
            // Ignore a socket that is already closed.
          }
          reject(error);
        };

        const timeout = window.setTimeout(() => {
          fail(new Error("实时连接超时"));
        }, 2800);

        socket.addEventListener("open", () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          this.connected = true;
          this.mode = "realtime";
          this.retryCount = 0;
          this.pollErrorCount = 0;
          this.emit("connection", { connected: true, mode: this.mode });
          resolve();
        });

        socket.addEventListener("message", (event) => {
          let message;
          try {
            message = JSON.parse(event.data);
          } catch {
            return;
          }
          this.captureSession(message);
          this.emit(message.type, message);
        });

        socket.addEventListener("error", () => {
          fail(new Error("无法建立实时连接"));
        });

        socket.addEventListener("close", () => {
          window.clearTimeout(timeout);
          this.socket = null;
          if (!settled) {
            fail(new Error("实时连接已关闭"));
            return;
          }
          const wasConnected = this.connected;
          this.connected = false;
          if (wasConnected) this.emit("connection", { connected: false, reconnecting: true });
          if (!this.manualClose) this.scheduleReconnect();
        });
      });
    }

    async connectPolling() {
      const response = await this.fetchJson("/api/health", { method: "GET" });
      if (!response.ok) throw new Error("兼容连接不可用");
      this.connected = true;
      this.mode = "polling";
      this.retryCount = 0;
      this.pollErrorCount = 0;
      this.emit("connection", { connected: true, mode: this.mode });
      this.startPolling();
    }

    captureSession(message) {
      if (message.type !== "joined") return;
      if (message.token) this.token = message.token;
      if (message.room?.code) this.roomCode = message.room.code;
      if (Number.isFinite(message.cursor)) this.cursor = message.cursor;
    }

    send(message) {
      if (this.socket?.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify(message));
        return;
      }
      if (!this.connected || this.mode !== "polling") {
        throw new Error("游戏服务器尚未连接");
      }
      this.actionQueue = this.actionQueue
        .then(() => this.sendPolling(message))
        .catch((error) => {
          this.emit("error", { type: "error", message: error.message || "操作没有发送成功。" });
        });
    }

    async sendPolling(message) {
      if (message.type === "create_room") {
        const data = await this.fetchJson("/api/create", {
          method: "POST",
          body: JSON.stringify({ name: message.name }),
        });
        this.handleJoined(data);
        return;
      }

      if (message.type === "join_room") {
        const data = await this.fetchJson("/api/join", {
          method: "POST",
          body: JSON.stringify({
            code: message.code,
            name: message.name,
            token: message.token,
          }),
        });
        this.handleJoined(data);
        return;
      }

      if (!this.roomCode || !this.token) throw new Error("请先加入房间");

      if (message.type === "leave_room") {
        await this.fetchJson("/api/leave", {
          method: "POST",
          body: JSON.stringify({ code: this.roomCode, token: this.token }),
        });
        this.token = null;
        this.roomCode = null;
        this.cursor = 0;
        this.stopPolling();
        return;
      }

      const data = await this.fetchJson("/api/action", {
        method: "POST",
        body: JSON.stringify({
          code: this.roomCode,
          token: this.token,
          message,
        }),
      });
      for (const reply of data.messages || []) this.emit(reply.type, reply);
      if (this.pollTimer) window.clearTimeout(this.pollTimer);
      this.pollTimer = null;
      this.schedulePoll(40);
    }

    handleJoined(message) {
      this.captureSession(message);
      this.emit("joined", message);
      this.startPolling();
    }

    startPolling() {
      this.stopPolling();
      this.polling = true;
      this.schedulePoll(60);
    }

    stopPolling() {
      this.polling = false;
      if (this.pollTimer) window.clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }

    schedulePoll(wait = 450) {
      if (!this.polling || this.pollTimer) return;
      this.pollTimer = window.setTimeout(() => {
        this.pollTimer = null;
        this.pollEvents();
      }, wait);
    }

    async pollEvents() {
      if (!this.polling || !this.roomCode || !this.token || this.pollBusy) return;
      this.pollBusy = true;
      const query = new URLSearchParams({
        code: this.roomCode,
        token: this.token,
        cursor: String(this.cursor || 0),
      });
      try {
        const data = await this.fetchJson(`/api/events?${query}`, { method: "GET" });
        this.pollErrorCount = 0;
        if (!this.connected) {
          this.connected = true;
          this.mode = "polling";
          this.emit("connection", { connected: true, mode: this.mode });
        }
        if (data.resync) {
          this.handleJoined(data.resync);
          return;
        }
        for (const event of data.events || []) {
          this.captureSession(event.message);
          this.emit(event.message.type, event.message);
        }
        if (Number.isFinite(data.cursor)) this.cursor = data.cursor;
        this.schedulePoll(420);
      } catch (error) {
        this.pollErrorCount += 1;
        if (this.pollErrorCount >= 2) {
          this.connected = false;
          this.polling = false;
          this.emit("connection", { connected: false, reconnecting: true });
          this.scheduleReconnect();
          return;
        }
        this.schedulePoll(1100);
      } finally {
        this.pollBusy = false;
      }
    }

    scheduleReconnect() {
      if (this.retryTimer || this.manualClose) return;
      const wait = Math.min(7000, 600 + this.retryCount * 800);
      this.retryCount += 1;
      this.retryTimer = window.setTimeout(async () => {
        this.retryTimer = null;
        try {
          await this.connect();
        } catch {
          this.emit("connection", { connected: false, reconnecting: true });
          this.scheduleReconnect();
        }
      }, wait);
    }

    async fetchJson(url, options = {}) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 10_000);
      try {
        const response = await fetch(url, {
          ...options,
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
          },
          signal: controller.signal,
        });
        let data = {};
        try {
          data = await response.json();
        } catch {
          // The status still carries useful failure information.
        }
        if (!response.ok) throw new Error(data.message || `服务器返回 ${response.status}`);
        return data;
      } finally {
        window.clearTimeout(timeout);
      }
    }

    close() {
      this.manualClose = true;
      this.stopPolling();
      if (this.retryTimer) window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.connected = false;
      this.socket?.close();
      this.socket = null;
    }
  }

  class CloudRoomClient {
    constructor() {
      this.listeners = new Map();
      this.client = null;
      this.connected = false;
      this.mode = "cloud";
      this.brokerUrl = "wss://broker.emqx.io:8084/mqtt";
      this.topicRoot = "world-tycoon/v2";
      this.clientId = `wt_${crypto.randomUUID().replace(/-/g, "").slice(0, 18)}`;
      this.roomCode = null;
      this.token = null;
      this.playerId = null;
      this.hostClientId = null;
      this.isHost = false;
      this.room = null;
      this.currentGame = null;
      this.pendingName = "";
      this.joinTimer = null;
      this.joinDeadline = 0;
      this.heartbeatTimer = null;
      this.presenceTimer = null;
      this.lastPresenceKey = "";
    }

    on(type, handler) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(handler);
      return () => this.listeners.get(type)?.delete(handler);
    }

    emit(type, payload) {
      this.listeners.get(type)?.forEach((handler) => handler(payload));
      if (type !== "*") this.listeners.get("*")?.forEach((handler) => handler({ type, payload }));
    }

    connect() {
      if (this.connected) return Promise.resolve();
      if (!window.mqtt) return Promise.reject(new Error("云端连接组件未加载"));
      return new Promise((resolve, reject) => {
        let settled = false;
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(new Error("云端房间连接超时"));
        }, 15_000);

        this.client = window.mqtt.connect(this.brokerUrl, {
          clientId: this.clientId,
          clean: true,
          connectTimeout: 12_000,
          reconnectPeriod: 2200,
          keepalive: 30,
          protocolVersion: 4,
        });

        this.client.on("connect", async () => {
          this.connected = true;
          this.emit("connection", { connected: true, mode: this.mode });
          if (this.roomCode) {
            try {
              await this.subscribeRoom();
              if (this.token && !this.isHost) {
                this.publishJoinRequest();
              } else if (this.isHost) {
                this.publishRoomState();
              }
            } catch {
              // Keep the broker connection alive; the next room action retries.
            }
          }
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            resolve();
          }
        });

        this.client.on("message", (topic, buffer) => {
          if (topic !== this.roomTopic()) return;
          let message;
          try {
            message = JSON.parse(buffer.toString());
          } catch {
            return;
          }
          this.handleCloudMessage(message);
        });

        this.client.on("error", (error) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            reject(new Error(error?.message || "云端房间连接失败"));
          }
        });

        this.client.on("close", () => {
          this.connected = false;
          this.emit("connection", { connected: false, reconnecting: true, mode: this.mode });
        });
      });
    }

    roomTopic() {
      return this.roomCode ? `${this.topicRoot}/${this.roomCode}` : "";
    }

    subscribeRoom() {
      return new Promise((resolve, reject) => {
        this.client.subscribe(this.roomTopic(), { qos: 0 }, (error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    publish(message) {
      if (!this.connected || !this.client || !this.roomCode) return false;
      this.client.publish(
        this.roomTopic(),
        JSON.stringify({ ...message, from: this.clientId, sentAt: Date.now() }),
        { qos: 0 },
      );
      return true;
    }

    publicRoom() {
      if (!this.room) return null;
      const now = Date.now();
      return {
        code: this.room.code,
        started: this.room.started,
        hostId: this.room.hostId,
        hostClientId: this.hostClientId,
        maxPlayers: 8,
        settings: this.normalizeSettings(this.room.settings),
        players: this.room.players.map((player) => ({
          id: player.id,
          name: player.name,
          clientId: player.clientId || null,
          connected: player.id === 0 || now - Number(player.lastSeen || 0) < 12_000,
          mode: "cloud",
        })),
        createdAt: this.room.createdAt,
        lastActivity: this.room.lastActivity,
      };
    }

    normalizeSettings(settings = {}) {
      const startCash = Number(settings.startCash);
      return {
        startCash: [500, 1000, 1500, 2000, 2500, 3000].includes(startCash) ? startCash : 1500,
        jailCollectRent: settings.jailCollectRent !== false,
        rentDouble: settings.rentDouble !== false,
        vacationCash: settings.vacationCash === true,
        allowMortgage: settings.allowMortgage !== false,
        evenBuild: settings.evenBuild !== false,
        randomFirstPlayer: settings.randomFirstPlayer !== false,
        auction: settings.auction !== false,
      };
    }

    randomId(length) {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const bytes = crypto.getRandomValues(new Uint8Array(length));
      return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
    }

    task(operation) {
      Promise.resolve()
        .then(operation)
        .catch((error) => {
          this.emit("error", { type: "error", message: error.message || "云端操作失败，请重试。" });
        });
    }

    send(message) {
      if (!this.connected) throw new Error("云端房间尚未连接");
      if (message.type === "create_room") {
        this.task(() => this.createRoom(message.name));
        return;
      }
      if (message.type === "join_room") {
        this.task(() => this.joinRoom(message.code, message.name, message.token));
        return;
      }
      if (message.type === "update_settings") {
        if (!this.isHost || !this.room || this.room.started) return;
        this.room.settings = this.normalizeSettings(message.settings);
        this.persistHostState();
        const event = { kind: "event", type: "room_state", room: this.publicRoom() };
        this.emit("room_state", { room: event.room });
        this.publish(event);
        return;
      }
      if (message.type === "start_game") {
        if (!this.isHost || !this.room || this.room.players.length < 2) return;
        this.room.started = true;
        this.persistHostState();
        const event = { kind: "event", type: "game_start", room: this.publicRoom() };
        this.emit("game_start", { room: event.room });
        this.publish(event);
        return;
      }
      if (message.type === "restart_room") {
        if (!this.isHost) return;
        this.room.started = false;
        this.currentGame = null;
        this.persistHostState();
        const event = { kind: "event", type: "room_reset", room: this.publicRoom() };
        this.emit("room_reset", { room: event.room });
        this.publish(event);
        return;
      }
      if (message.type === "sync_game") {
        if (this.isHost) this.currentGame = message.game;
        if (this.isHost) this.persistHostState();
        this.publish({ kind: "event", type: "game_state", game: message.game });
        return;
      }
      if (message.type === "trade_offer") {
        this.publish({ kind: "event", type: "trade_offer", ...message, fromId: this.playerId });
        this.emit("trade_sent", {
          toId: message.toId,
          toName: this.room?.players.find((player) => player.id === Number(message.toId))?.name || "对方",
        });
        return;
      }
      if (message.type === "trade_response") {
        this.publish({ kind: "event", type: "trade_response", ...message, fromId: this.playerId });
        return;
      }
      if (message.type === "leave_room") {
        this.leaveRoom();
      }
    }

    async createRoom(nameValue) {
      const name = String(nameValue || "").trim();
      if (!name) throw new Error("请先输入名字");
      this.roomCode = this.randomId(6);
      this.isHost = true;
      this.hostClientId = this.clientId;
      this.token = `guest_${this.randomId(24)}`;
      this.playerId = 0;
      this.room = {
        code: this.roomCode,
        hostId: 0,
        started: false,
        createdAt: Date.now(),
        lastActivity: Date.now(),
        settings: this.normalizeSettings(),
        players: [{ id: 0, name, token: this.token, clientId: this.clientId, lastSeen: Date.now() }],
      };
      this.currentGame = null;
      this.persistHostState();
      await this.subscribeRoom();
      this.startPresenceLoop();
      this.emit("joined", {
        type: "joined",
        token: this.token,
        playerId: 0,
        room: this.publicRoom(),
        game: null,
        cursor: 0,
      });
    }

    async joinRoom(codeValue, nameValue, tokenValue) {
      const code = String(codeValue || "").toUpperCase().trim();
      const name = String(nameValue || "").trim();
      if (!/^[A-Z2-9]{6}$/.test(code)) throw new Error("请输入 6 位房间号");
      if (!tokenValue && !name) throw new Error("请先输入名字");
      if (this.roomCode && this.roomCode !== code) {
        this.roomCode = null;
        this.room = null;
      }
      if (tokenValue) {
        const savedHost = this.readHostState(code, tokenValue);
        if (savedHost) {
          this.roomCode = code;
          this.isHost = true;
          this.hostClientId = this.clientId;
          this.token = tokenValue;
          this.playerId = 0;
          this.room = savedHost.room;
          this.room.settings = this.normalizeSettings(this.room.settings);
          this.currentGame = savedHost.game || null;
          const hostPlayer = this.room.players.find((player) => player.id === 0);
          if (hostPlayer) {
            hostPlayer.clientId = this.clientId;
            hostPlayer.lastSeen = Date.now();
          }
          this.room.lastActivity = Date.now();
          const subscription = this.subscribeRoom();
          this.startPresenceLoop();
          this.persistHostState();
          this.emit("joined", {
            type: "joined",
            token: this.token,
            playerId: 0,
            room: this.publicRoom(),
            game: this.currentGame,
            cursor: 0,
          });
          await subscription;
          this.publishRoomState();
          return;
        }
      }
      this.roomCode = code;
      this.isHost = false;
      this.pendingName = name || this.pendingName;
      this.token = tokenValue || null;
      await this.subscribeRoom();
      this.publishJoinRequest();
      this.startJoinRetry();
    }

    publishJoinRequest() {
      this.publish({ kind: "join_request", name: this.pendingName, token: this.token });
    }

    startJoinRetry() {
      this.stopJoinRetry();
      this.joinDeadline = Date.now() + 12_000;
      this.joinTimer = window.setInterval(() => {
        if (this.token && this.room) {
          this.stopJoinRetry();
          return;
        }
        if (Date.now() >= this.joinDeadline) {
          this.stopJoinRetry();
          this.emit("error", { type: "error", message: "没有找到可加入的房间，请确认房间号后重试。" });
          return;
        }
        this.publishJoinRequest();
      }, 1400);
    }

    stopJoinRetry() {
      if (this.joinTimer) window.clearInterval(this.joinTimer);
      this.joinTimer = null;
    }

    handleJoined(payload) {
      this.token = payload.token;
      this.playerId = payload.playerId;
      this.room = payload.room;
      this.hostClientId = payload.room?.hostClientId || this.hostClientId;
      this.pendingName = this.room?.players.find((player) => player.id === this.playerId)?.name || this.pendingName;
      this.stopJoinRetry();
      this.startHeartbeat();
      this.emit("joined", payload);
    }

    handleCloudMessage(message) {
      if (!message || message.from === this.clientId) return;
      if (message.target && message.target !== this.clientId) return;

      if (this.isHost) {
        if (message.kind === "join_request") this.handleJoinRequest(message);
        if (message.kind === "heartbeat") this.handleHeartbeat(message);
        if (message.kind === "leave_request") this.handleLeaveRequest(message);
        if (
          message.kind === "event" &&
          ["trade_offer", "trade_response", "trade_error", "game_state"].includes(message.type)
        ) {
          if (message.type === "game_state") this.currentGame = message.game;
          this.emit(message.type, message);
        }
        return;
      }

      if (message.kind === "direct") {
        if (message.type === "joined") {
          this.handleJoined(message.payload);
        } else if (message.type === "error") {
          this.stopJoinRetry();
          this.emit("error", message);
        }
        return;
      }

      if (
        message.kind === "event" &&
        ["trade_offer", "trade_response", "trade_error", "game_state"].includes(message.type)
      ) {
        this.emit(message.type, message);
        return;
      }

      if (message.from !== this.hostClientId) return;
      if (message.kind !== "event") return;
      if (message.type === "room_state") {
        this.room = message.room;
        this.hostClientId = message.room?.hostClientId || this.hostClientId;
        const me = message.room?.players.find((player) => player.clientId === this.clientId);
        if (me) this.playerId = me.id;
      }
      if (message.type === "game_start") this.room = message.room;
      if (message.type === "room_reset") this.room = message.room;
      this.emit(message.type, message);
    }

    handleJoinRequest(message) {
      if (!this.room) return;
      const existing = message.token
        ? this.room.players.find((player) => player.token === message.token)
        : null;
      let player = existing;
      if (player) {
        player.clientId = message.from;
        player.lastSeen = Date.now();
      } else {
        if (this.room.started) {
          this.publish({
            kind: "direct",
            target: message.from,
            type: "error",
            message: "这局已经开始，不能再加入新玩家。",
          });
          return;
        }
        if (this.room.players.length >= 8) {
          this.publish({
            kind: "direct",
            target: message.from,
            type: "error",
            message: "房间已满，最多 8 位玩家。",
          });
          return;
        }
        const usedIds = new Set(this.room.players.map((item) => item.id));
        let id = 0;
        while (usedIds.has(id)) id += 1;
        player = {
          id,
          name: String(message.name || `玩家 ${this.room.players.length + 1}`).slice(0, 12),
          token: `guest_${this.randomId(24)}`,
          clientId: message.from,
          lastSeen: Date.now(),
        };
        this.room.players.push(player);
      }
      this.room.lastActivity = Date.now();
      this.persistHostState();
      this.publish({
        kind: "direct",
        target: message.from,
        type: "joined",
        payload: {
          type: "joined",
          token: player.token,
          playerId: player.id,
          room: this.publicRoom(),
          game: this.currentGame || null,
          cursor: 0,
        },
      });
      this.publishRoomState();
      this.emit("room_state", { room: this.publicRoom() });
    }

    handleHeartbeat(message) {
      if (!this.room || !message.token) return;
      const player = this.room.players.find((item) => item.token === message.token);
      if (!player) return;
      player.clientId = message.from;
      player.lastSeen = Date.now();
    }

    handleLeaveRequest(message) {
      if (!this.room || !message.token) return;
      const player = this.room.players.find((item) => item.token === message.token);
      if (!player) return;
      if (this.room.started) {
        player.lastSeen = 0;
      } else {
        this.room.players = this.room.players.filter((item) => item.id !== player.id);
      }
      this.persistHostState();
      this.publishRoomState();
      this.emit("room_state", { room: this.publicRoom() });
    }

    publishRoomState() {
      const room = this.publicRoom();
      if (!room) return;
      this.publish({ kind: "event", type: "room_state", room });
    }

    hostStorageKey(code = this.roomCode) {
      return `world-tycoon-cloud-host-${code}`;
    }

    persistHostState() {
      if (!this.isHost || !this.roomCode || !this.room) return;
      try {
        localStorage.setItem(
          this.hostStorageKey(),
          JSON.stringify({
            token: this.token,
            room: this.room,
            game: this.currentGame || null,
            savedAt: Date.now(),
          }),
        );
      } catch {
        // Persistence is optional in private browsing modes.
      }
    }

    readHostState(code, token) {
      try {
        const raw = localStorage.getItem(this.hostStorageKey(code));
        const saved = raw ? JSON.parse(raw) : null;
        if (!saved || saved.token !== token || saved.room?.code !== code) return null;
        if (!Array.isArray(saved.room.players) || !saved.room.players.length) return null;
        return saved;
      } catch {
        return null;
      }
    }

    startHeartbeat() {
      if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = window.setInterval(() => {
        if (this.token && this.roomCode) {
          this.publish({ kind: "heartbeat", token: this.token });
        }
      }, 2600);
    }

    startPresenceLoop() {
      if (this.presenceTimer) window.clearInterval(this.presenceTimer);
      this.presenceTimer = window.setInterval(() => {
        if (!this.isHost || !this.room) return;
        const now = Date.now();
        for (const player of this.room.players) {
          if (player.id !== 0 && now - Number(player.lastSeen || 0) > 12_000) {
            player.lastSeen = 0;
          }
        }
        const presenceKey = this.room.players
          .map((player) => (player.id === 0 || now - Number(player.lastSeen || 0) < 12_000 ? "1" : "0"))
          .join("");
        if (presenceKey !== this.lastPresenceKey) {
          this.publishRoomState();
          this.emit("room_state", { room: this.publicRoom() });
          this.lastPresenceKey = presenceKey;
        }
      }, 5000);
    }

    leaveRoom() {
      if (this.roomCode) {
        if (this.isHost) {
          this.publish({ kind: "event", type: "error", message: "房主已离开房间。" });
        } else {
          this.publish({ kind: "leave_request", token: this.token });
        }
      }
      if (this.isHost && this.roomCode) {
        try {
          localStorage.removeItem(this.hostStorageKey());
        } catch {
          // Ignore unavailable storage.
        }
      }
      this.stopJoinRetry();
      if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
      if (this.presenceTimer) window.clearInterval(this.presenceTimer);
      this.heartbeatTimer = null;
      this.presenceTimer = null;
      this.roomCode = null;
      this.token = null;
      this.playerId = null;
      this.room = null;
      this.isHost = false;
    }

    close() {
      this.leaveRoom();
      this.client?.end(true);
      this.client = null;
      this.connected = false;
    }
  }

  const requestedTransport = new URLSearchParams(window.location.search).get("transport");
  const useCloudTransport =
    requestedTransport === "cloud" ||
    window.location.hostname.endsWith(".github.io") ||
    window.location.protocol === "file:";
  window.OnlineClient = useCloudTransport ? new CloudRoomClient() : new RealtimeClient();
})();

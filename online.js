(() => {
  "use strict";

  const CLOUD_PLAYER_COLORS = ["#dc4f3f", "#2576b8", "#e0a929", "#2b9a6b", "#8c5bb4", "#dc7728", "#189eaa", "#d24c84"];
  const CLOUD_GAME_PHASES = new Set(["roll", "end", "action", "auction", "gameover"]);
  const CLOUD_EFFECT_TYPES = new Set(["land", "purchase", "rent", "building", "vacation"]);
  const CLOUD_BOARD_LENGTH = 40;
  const CLOUD_JAIL_TILE_ID = 10;
  const TRADE_WRITE_WINDOW_MS = 30_000;

  function cloudSafeColor(value, fallback) {
    const text = String(value || "");
    return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : fallback;
  }

  function cloudCleanName(value, fallback) {
    const text = String(value || "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12);
    return text || fallback;
  }

  function cloudNormalizePlayerColor(value) {
    const color = String(value || "").toLowerCase();
    return CLOUD_PLAYER_COLORS.includes(color) ? color : null;
  }

  function cloudUsedPlayerColors(players) {
    return [...new Set((players || []).map((player) => cloudNormalizePlayerColor(player.color)).filter(Boolean))];
  }

  function cloudAvailablePlayerColor(players, preferred) {
    const requested = cloudNormalizePlayerColor(preferred);
    const used = new Set(cloudUsedPlayerColors(players));
    if (requested && !used.has(requested)) return requested;
    return CLOUD_PLAYER_COLORS.find((color) => !used.has(color)) || CLOUD_PLAYER_COLORS[0];
  }

  function cloudEnsureUniquePlayerColors(players) {
    const used = new Set();
    (players || []).forEach((player) => {
      const requested = cloudNormalizePlayerColor(player.color);
      const color =
        (requested && !used.has(requested) && requested) ||
        CLOUD_PLAYER_COLORS.find((candidate) => !used.has(candidate)) ||
        CLOUD_PLAYER_COLORS[Math.abs(Number(player.id) || 0) % CLOUD_PLAYER_COLORS.length];
      player.color = color;
      used.add(color);
    });
  }

  function cloudNormalizeTradeId(value) {
    if (typeof value !== "string" && typeof value !== "number") return null;
    const key = String(value).trim();
    if (!key || key.length > 128) return null;
    return key;
  }

  // 云端房主/成员共用的交易提案结构校验。offer.fromId/toId 必须与真实发送者/接收者一致。
  function cloudNormalizeTradeOffer(offer, fromId, toId, propertyIds) {
    if (!offer || typeof offer !== "object" || Array.isArray(offer)) return null;
    if (!Array.isArray(offer.giveProps) || !Array.isArray(offer.getProps)) return null;
    if (offer.giveProps.length + offer.getProps.length > 56) return null;
    const giveProps = offer.giveProps.map(Number);
    const getProps = offer.getProps.map(Number);
    const allProps = [...giveProps, ...getProps];
    if (allProps.some((id) => !Number.isInteger(id) || !propertyIds.has(id))) return null;
    if (new Set(allProps).size !== allProps.length) return null;
    const giveCash = Number(offer.giveCash ?? 0);
    const getCash = Number(offer.getCash ?? 0);
    if (!Number.isFinite(giveCash) || !Number.isFinite(getCash) || giveCash < 0 || getCash < 0) return null;
    if (giveCash > 1_000_000_000 || getCash > 1_000_000_000) return null;
    if (Number(offer.fromId) !== fromId || Number(offer.toId) !== toId) return null;
    if (allProps.length === 0 && giveCash === 0 && getCash === 0) return null;
    return { fromId, toId, giveProps, getProps, giveCash, getCash };
  }

  const CLOUD_STATS_MAX_HISTORY = 200;
  const CLOUD_STATS_MAX_TILE_ARRIVALS = 1000000;
  const CLOUD_STATS_MAX_JAIL_COUNT = 100000;
  const CLOUD_STATS_MAX_WORTH = 1000000000000;
  const CLOUD_STATS_BOARD_LENGTH = 40;

  function cloudStatsOwn(container, key) {
    return Boolean(container) && Object.prototype.hasOwnProperty.call(container, key);
  }

  function cloudStatsPlain(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function cloudStatsClamp(value, fallback, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    const integer = Math.trunc(number);
    return Math.max(min, Math.min(max, integer));
  }

  function cloudStatsPlayerId(value) {
    if (typeof value === "boolean" || value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isInteger(number) && number >= 0 && number <= 63 ? number : null;
  }

  function cloudStatsRead(container, key) {
    if (Array.isArray(container)) {
      const index = Number(key);
      return Number.isInteger(index) && index >= 0 && index < container.length ? container[index] : 0;
    }
    return cloudStatsPlain(container) && cloudStatsOwn(container, key) ? container[key] : 0;
  }

  function cloudStatsValues(values, ids) {
    const out = {};
    ids.forEach((id) => {
      out[String(id)] = cloudStatsClamp(cloudStatsRead(values, String(id)), 0, 0, CLOUD_STATS_MAX_WORTH);
    });
    return out;
  }

  // 云端房主/成员共用的 stats 白名单清洗，规则与 stats.js / server.js 一致：
  // 只保留数字与合法 id；未知字段丢弃；计数/history 长度设上限；畸形/缺失 stats 自动回退，不拒绝整盘快照。
  function sanitizeCloudStats(raw, players, properties) {
    const ids = [];
    const seen = new Set();
    (Array.isArray(players) ? players : []).forEach((player) => {
      if (ids.length >= 8) return;
      const id = cloudStatsPlayerId(player && typeof player === "object" ? player.id : player);
      if (id === null || seen.has(id)) return;
      seen.add(id);
      ids.push(id);
    });
    const fallbackRound = 1;
    const fallbackValues = {};
    ids.forEach((id) => {
      const player = players.find((item) => item && typeof item === "object" && Number(item.id) === id);
      const cash = Number(player && player.cash);
      fallbackValues[String(id)] = Number.isFinite(cash) ? cloudStatsClamp(cash, 0, 0, CLOUD_STATS_MAX_WORTH) : 0;
    });
    // 浏览器云模式下可借用 stats.js + 当前棋盘估算旧快照的起点净资产；Node 测试环境无 window 全局时退回现金。
    try {
      if (
        typeof window !== "undefined" &&
        window.TycoonStats &&
        typeof window.TycoonStats.estimateNetWorthValues === "function" &&
        Array.isArray(window.BOARD_DATA)
      ) {
        const estimated = window.TycoonStats.estimateNetWorthValues(players, properties, window.BOARD_DATA);
        ids.forEach((id) => {
          if (estimated && Number.isFinite(Number(estimated[String(id)]))) {
            fallbackValues[String(id)] = cloudStatsClamp(estimated[String(id)], 0, 0, CLOUD_STATS_MAX_WORTH);
          }
        });
      }
    } catch {
      // 估算失败不影响清洗结果，使用现金回退值。
    }
    const emptyTiles = () => {
      const out = {};
      for (let tileId = 0; tileId < CLOUD_STATS_BOARD_LENGTH; tileId += 1) out[String(tileId)] = 0;
      return out;
    };
    const emptyJail = () => {
      const out = {};
      ids.forEach((id) => {
        out[String(id)] = 0;
      });
      return out;
    };

    if (!cloudStatsPlain(raw)) {
      return {
        version: 1,
        tileArrivals: emptyTiles(),
        jailCounts: emptyJail(),
        history: [{ t: 0, round: fallbackRound, values: fallbackValues }],
      };
    }

    const tileArrivals = emptyTiles();
    if (cloudStatsPlain(raw.tileArrivals) || Array.isArray(raw.tileArrivals)) {
      for (let tileId = 0; tileId < CLOUD_STATS_BOARD_LENGTH; tileId += 1) {
        tileArrivals[String(tileId)] = cloudStatsClamp(
          cloudStatsRead(raw.tileArrivals, String(tileId)),
          0,
          0,
          CLOUD_STATS_MAX_TILE_ARRIVALS,
        );
      }
    }
    const jailCounts = {};
    ids.forEach((id) => {
      jailCounts[String(id)] = cloudStatsClamp(
        cloudStatsRead(raw.jailCounts, String(id)),
        0,
        0,
        CLOUD_STATS_MAX_JAIL_COUNT,
      );
    });

    let history = [];
    const rawHistory = Array.isArray(raw.history) ? raw.history : [];
    const candidates = rawHistory.length > 1000
      ? rawHistory.slice(0, CLOUD_STATS_MAX_HISTORY - 1).concat(rawHistory.slice(-1))
      : rawHistory;
    let previousT = -1;
    let previousRound = fallbackRound;
    candidates.forEach((entry) => {
      if (!cloudStatsPlain(entry) || !cloudStatsPlain(entry.values)) return;
      const round = cloudStatsClamp(entry.round, previousRound, 1, 1000000);
      const rawT = Number(entry.t);
      let t = Number.isInteger(rawT) && rawT >= 0 && rawT <= 1000000000 && rawT > previousT ? rawT : previousT + 1;
      if (t > 1000000000) t = 1000000000;
      previousT = t;
      previousRound = round;
      history.push({ t, round, values: cloudStatsValues(entry.values, ids) });
    });
    if (!history.length) {
      history.push({ t: 0, round: fallbackRound, values: fallbackValues });
    } else if (history.length > CLOUD_STATS_MAX_HISTORY) {
      history = [history[0]].concat(history.slice(-(CLOUD_STATS_MAX_HISTORY - 1)));
    }
    return { version: 1, tileArrivals, jailCounts, history };
  }

  // 云端房主对成员提交/本地提交的棋局使用同一套结构白名单；非法结构返回 null。
  function sanitizeCloudGame(raw, room, normalizeSettings) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || !Array.isArray(raw.players)) return null;
    const roomIds = new Set(room.players.map((player) => player.id));
    if (raw.players.length !== roomIds.size) return null;
    const players = [];
    const seen = new Set();
    for (const rawPlayer of raw.players) {
      if (!rawPlayer || typeof rawPlayer !== "object" || Array.isArray(rawPlayer)) return null;
      const id = Number(rawPlayer.id);
      if (!Number.isInteger(id) || !roomIds.has(id) || seen.has(id)) return null;
      seen.add(id);
      const cash = Number(rawPlayer.cash);
      if (!Number.isFinite(cash) || cash < 0 || cash > 1e9) return null;
      const pos = Number(rawPlayer.pos);
      if (!Number.isInteger(pos) || pos < 0 || pos >= CLOUD_BOARD_LENGTH) return null;
      const jailTurns = Number(rawPlayer.jailTurns ?? 0);
      if (!Number.isInteger(jailTurns) || jailTurns < 0 || jailTurns > 10) return null;
      const pardonCards = Number(rawPlayer.pardonCards ?? 0);
      if (!Number.isInteger(pardonCards) || pardonCards < 0 || pardonCards > 10) return null;
      const inJail = rawPlayer.inJail === true;
      const roomPlayer = room.players.find((item) => item.id === id);
      players.push({
        id,
        name: cloudCleanName(rawPlayer.name, `玩家 ${id + 1}`),
        color: cloudNormalizePlayerColor(roomPlayer?.color) || CLOUD_PLAYER_COLORS[Math.abs(id) % CLOUD_PLAYER_COLORS.length],
        cash: Math.round(cash),
        pos: inJail ? CLOUD_JAIL_TILE_ID : pos,
        inJail,
        jailTurns,
        pardonCards,
        bankrupt: rawPlayer.bankrupt === true,
        isBot: Boolean(roomPlayer?.isBot),
      });
    }
    if (seen.size !== roomIds.size) return null;
    const currentPlayerIndex = Number(raw.currentPlayerIndex ?? 0);
    if (!Number.isInteger(currentPlayerIndex) || currentPlayerIndex < 0 || currentPlayerIndex >= players.length) return null;
    const round = Number(raw.round ?? 1);
    if (!Number.isInteger(round) || round < 1 || round > 1_000_000) return null;
    if (!CLOUD_GAME_PHASES.has(raw.phase)) return null;
    const doubles = Number(raw.doubles ?? 0);
    if (!Number.isInteger(doubles) || doubles < 0 || doubles > 3) return null;
    if (raw.properties !== undefined && (!raw.properties || typeof raw.properties !== "object" || Array.isArray(raw.properties))) {
      return null;
    }
    const properties = {};
    for (const [key, value] of Object.entries(raw.properties || {})) {
      const tileId = Number(key);
      if (!Number.isInteger(tileId) || tileId < 0 || tileId >= 256) return null;
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      let owner = null;
      if (value.owner !== null && value.owner !== undefined) {
        const ownerId = Number(value.owner);
        if (!Number.isInteger(ownerId) || !seen.has(ownerId)) return null;
        owner = ownerId;
      }
      const houses = Number(value.houses ?? 0);
      if (!Number.isInteger(houses) || houses < 0 || houses > 5) return null;
      properties[tileId] = { owner, houses, mortgaged: value.mortgaged === true };
    }
    let auction = null;
    if (raw.auction !== null && raw.auction !== undefined) {
      if (typeof raw.auction !== "object" || Array.isArray(raw.auction)) return null;
      const propertyId = Number(raw.auction.propertyId);
      if (!Number.isInteger(propertyId) || propertyId < 0 || propertyId >= 256) return null;
      const uniqueIds = (list) =>
        [...new Set((Array.isArray(list) ? list : []).map(Number).filter((id) => Number.isInteger(id) && seen.has(id)))];
      const participants = uniqueIds(raw.auction.participants);
      const passed = uniqueIds(raw.auction.passed).filter((id) => participants.includes(id));
      const highBid = Number(raw.auction.highBid ?? 0);
      if (!Number.isFinite(highBid) || highBid < 0 || highBid > 1e9) return null;
      let highBidderId = null;
      if (raw.auction.highBidderId !== null && raw.auction.highBidderId !== undefined) {
        const bidderId = Number(raw.auction.highBidderId);
        if (!Number.isInteger(bidderId) || !seen.has(bidderId)) return null;
        highBidderId = bidderId;
      }
      let turnPlayerId = null;
      if (raw.auction.turnPlayerId !== null && raw.auction.turnPlayerId !== undefined) {
        const turnId = Number(raw.auction.turnPlayerId);
        if (!Number.isInteger(turnId) || !seen.has(turnId)) return null;
        turnPlayerId = turnId;
      }
      const version = Number(raw.auction.version ?? 1);
      if (!Number.isInteger(version) || version < 0) return null;
      const startedAt = Number(raw.auction.startedAt);
      auction = {
        propertyId,
        turnPlayerId,
        participants,
        passed,
        highBid: Math.round(highBid),
        highBidderId,
        version,
        startedAt: Number.isFinite(startedAt) ? startedAt : Date.now(),
      };
    }
    if (raw.phase === "auction" && !auction) return null;
    let lastRoll = null;
    if (raw.lastRoll !== null && raw.lastRoll !== undefined) {
      if (typeof raw.lastRoll !== "object" || Array.isArray(raw.lastRoll)) return null;
      const d1 = Number(raw.lastRoll.d1);
      const d2 = Number(raw.lastRoll.d2);
      if (!Number.isInteger(d1) || !Number.isInteger(d2) || d1 < 1 || d1 > 6 || d2 < 1 || d2 > 6) return null;
      lastRoll = { d1, d2, total: d1 + d2, isDouble: d1 === d2 };
    }
    let winnerId = null;
    if (raw.winnerId !== null && raw.winnerId !== undefined) {
      const id = Number(raw.winnerId);
      if (!Number.isInteger(id) || !seen.has(id)) return null;
      winnerId = id;
    }
    const vacationPot = Number(raw.vacationPot ?? 0);
    if (!Number.isFinite(vacationPot) || vacationPot < 0 || vacationPot > 1e9) return null;
    const logs = Array.isArray(raw.logs)
      ? raw.logs.slice(-100).map((entry) => ({
          time: String(entry && typeof entry === "object" ? entry.time ?? "" : "").slice(0, 24),
          text: String(entry && typeof entry === "object" ? entry.text ?? "" : "").slice(0, 300),
        }))
      : [];
    let effect = null;
    if (raw.effect && typeof raw.effect === "object" && CLOUD_EFFECT_TYPES.has(raw.effect.type)) {
      effect = {
        id: String(raw.effect.id ?? "").slice(0, 80),
        type: raw.effect.type,
        tileId: Number.isInteger(Number(raw.effect.tileId)) ? Number(raw.effect.tileId) : 0,
        amount: Number.isFinite(Number(raw.effect.amount)) ? Number(raw.effect.amount) : 0,
      };
      if (/^#[0-9a-f]{6}$/i.test(String(raw.effect.color || ""))) effect.color = String(raw.effect.color).toLowerCase();
    }
    let createdAt = Number(raw.createdAt);
    if (!Number.isFinite(createdAt)) createdAt = Date.now();
    const stats = sanitizeCloudStats(raw.stats, players, properties);
    return {
      version: 1,
      epoch: Number.isFinite(Number(raw.epoch)) ? Number(raw.epoch) : 0,
      revision: Number.isFinite(Number(raw.revision)) ? Number(raw.revision) : 0,
      players,
      round,
      phase: raw.phase,
      doubles,
      lastRoll,
      properties,
      settings: normalizeSettings(raw.settings),
      vacationPot: Math.round(vacationPot),
      logs,
      winnerId,
      createdAt,
      currentPlayerIndex,
      auction,
      effect,
      stats,
    };
  }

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
      this.sessionReplaced = false;
      this.pollSessionId = null;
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
          if (this.socket !== socket) return;
          let message;
          try {
            message = JSON.parse(event.data);
          } catch {
            return;
          }
          if (message.type === "session_replaced") {
            // 同一会话在另一个窗口接管：旧窗口停止自动重连，避免双标签无限互踢。
            this.sessionReplaced = true;
            this.manualClose = true;
            this.connected = false;
            this.stopPolling();
            this.emit("session_replaced", message);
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
          if (this.socket !== socket) return;
          this.socket = null;
          if (!settled) {
            fail(new Error("实时连接已关闭"));
            return;
          }
          const wasConnected = this.connected;
          this.connected = false;
          if (wasConnected) {
            this.emit("connection", {
              connected: false,
              reconnecting: !this.sessionReplaced && !this.manualClose,
            });
          }
          if (!this.manualClose && !this.sessionReplaced) this.scheduleReconnect();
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

    // 每个标签页一个轮询会话 id；同一 token 的另一个轮询标签接管后，旧标签会收到 session_replaced。
    getPollSessionId() {
      if (!this.pollSessionId) {
        let random = "";
        try {
          random = String(window.crypto?.randomUUID?.() || "").replace(/-/g, "");
        } catch {
          random = "";
        }
        if (!random) random = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
        this.pollSessionId = `poll_${random.slice(0, 24)}`;
      }
      return this.pollSessionId;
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
          const payload = {
            type: "error",
            code: error.code,
            message: error.message || "操作没有发送成功。",
          };
          if (Array.isArray(error.usedColors)) payload.usedColors = error.usedColors;
          this.emit("error", payload);
        });
    }

    async sendPolling(message) {
      const sessionId = this.getPollSessionId();
      if (message.type === "create_room") {
        const data = await this.fetchJson("/api/create", {
          method: "POST",
          body: JSON.stringify({ name: message.name, color: message.color, sessionId }),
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
            color: message.color,
            token: message.token,
            sessionId,
          }),
        });
        this.handleJoined(data);
        return;
      }

      if (!this.roomCode || !this.token) throw new Error("请先加入房间");

      if (message.type === "leave_room") {
        const data = await this.fetchJson("/api/leave", {
          method: "POST",
          body: JSON.stringify({ code: this.roomCode, token: this.token, sessionId }),
        });
        if (data?.sessionReplaced) {
          this.stopPolling();
          this.sessionReplaced = true;
          this.manualClose = true;
          this.emit("session_replaced", {
            type: "session_replaced",
            message: data.message || "此角色已在另一个窗口接管，本页已停止同步。",
          });
          return;
        }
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
          sessionId,
        }),
      });
      let replaced = false;
      for (const reply of data.messages || []) {
        if (reply.type === "session_replaced") {
          this.sessionReplaced = true;
          this.manualClose = true;
          this.stopPolling();
          replaced = true;
        }
        this.emit(reply.type, reply);
      }
      if (replaced) return;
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
        sessionId: this.getPollSessionId(),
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
        let replaced = false;
        for (const event of data.events || []) {
          if (event.message.type === "session_replaced") {
            this.sessionReplaced = true;
            this.manualClose = true;
            this.stopPolling();
            this.emit("session_replaced", event.message);
            replaced = true;
            break;
          }
          this.captureSession(event.message);
          this.emit(event.message.type, event.message);
        }
        if (Number.isFinite(data.cursor)) this.cursor = data.cursor;
        if (!replaced) this.schedulePoll(420);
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
      if (this.retryTimer || this.manualClose || this.sessionReplaced) return;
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
        if (!response.ok) {
          const error = new Error(data.message || `服务器返回 ${response.status}`);
          Object.assign(error, data);
          throw error;
        }
        return data;
      } finally {
        window.clearTimeout(timeout);
      }
    }

    // 被踢出房间后丢弃旧会话：停止轮询并清空令牌，重连后不会再自动回到原房间。
    resetSession() {
      this.token = null;
      this.roomCode = null;
      this.cursor = 0;
      this.stopPolling();
      this.pollErrorCount = 0;
      if (this.mode === "realtime" && this.socket?.readyState === WebSocket.OPEN) {
        try {
          this.socket.close(4002, "Left room");
        } catch {
          // Ignore a socket that is already closed.
        }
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
      this.pendingColor = null;
      this.joinTimer = null;
      this.joinDeadline = 0;
      this.heartbeatTimer = null;
      this.presenceTimer = null;
      this.lastPresenceKey = "";
      this.tradeWriteAllowances = new Map();
      this.pendingTrades = new Map();
      this.tradeCounterAllowances = new Map();
      this.pendingSyncRequest = null;
      this.hostLastSeenAt = 0;
      this.hostMarkedOffline = false;
    }

    rememberTradeCounterAllowance(fromId, toId) {
      const from = Number(fromId);
      const to = Number(toId);
      if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) return;
      if (!this.tradeCounterAllowances) this.tradeCounterAllowances = new Map();
      this.tradeCounterAllowances.set(`${from}->${to}`, {
        toId: to,
        until: Date.now() + 60_000,
      });
    }

    validateCloudTradeOffer(message) {
      if (!this.room || !this.currentGame || !Array.isArray(this.currentGame.players)) return null;
      const tradeKey = cloudNormalizeTradeId(message?.tradeId);
      if (!tradeKey) return null;
      const fromPlayer = this.room.players.find((player) => player.clientId === message.from);
      const toPlayer = this.room.players.find((player) => player.id === Number(message?.toId));
      if (!fromPlayer || !toPlayer || fromPlayer.id === toPlayer.id) return null;
      // 事件的 fromId 必须等于 from(clientId) 对应的真实玩家 id，防止冒用 other 成员身份。
      if (Number(message?.fromId) !== fromPlayer.id) return null;
      const current = this.currentGame.players[this.currentGame.currentPlayerIndex];
      const isCurrentPlayer = Boolean(current && current.id === fromPlayer.id);
      // N-8：真实接收方反报价后获得一次性反报价许可，只能向原发起方发送反向 trade_offer。
      const counterKey = `${fromPlayer.id}->${toPlayer.id}`;
      const counterAllowance = this.tradeCounterAllowances ? this.tradeCounterAllowances.get(counterKey) : null;
      const counterUsable = Boolean(counterAllowance && counterAllowance.until > Date.now());
      if (!isCurrentPlayer && !counterUsable) return null;
      if (this.currentGame.phase === "gameover" || this.currentGame.phase === "auction") return null;
      const targetGamePlayer = this.currentGame.players.find((player) => player.id === toPlayer.id);
      if (!targetGamePlayer || targetGamePlayer.bankrupt) return null;
      if (this.isHost && !toPlayer.isBot && toPlayer.id !== this.room.hostId) {
        const seen = Number(toPlayer.lastSeen);
        if (!Number.isFinite(seen) || Date.now() - seen > 12_000) return null;
      }
      const propertyIds = new Set(Object.keys(this.currentGame.properties || {}).map(Number));
      const offer = cloudNormalizeTradeOffer(message.offer, fromPlayer.id, toPlayer.id, propertyIds);
      if (!offer) return null;
      return { tradeKey, fromId: fromPlayer.id, toId: toPlayer.id, offer, fromPlayer, toPlayer, counterKey };
    }

    rememberPendingTrade(message) {
      const validated = this.validateCloudTradeOffer(message);
      if (!validated) return false;
      const existing = this.pendingTrades.get(validated.tradeKey);
      if (existing && existing.until > Date.now()) return false;
      this.pendingTrades.set(validated.tradeKey, {
        fromId: validated.fromId,
        toId: validated.toId,
        until: Date.now() + 60_000,
      });
      // 反报价许可一次性：仅在这笔反向报价校验通过并登记后消费。
      if (this.tradeCounterAllowances) this.tradeCounterAllowances.delete(validated.counterKey);
      return true;
    }

    resolvePendingTrade(message) {
      const key = cloudNormalizeTradeId(message?.tradeId);
      const pending = key ? this.pendingTrades.get(key) : null;
      if (!pending || pending.fromId === pending.toId || pending.until <= Date.now()) {
        if (key) this.pendingTrades.delete(key);
        return false;
      }
      if (pending.fromId !== Number(message.toId) || pending.toId !== Number(message.fromId)) return false;
      this.pendingTrades.delete(key);
      return true;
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
      cloudEnsureUniquePlayerColors(this.room.players);
      return {
        code: this.room.code,
        started: this.room.started,
        hostId: this.room.hostId,
        hostClientId: this.hostClientId,
        gameEpoch: Number(this.room.gameEpoch) || 0,
        maxPlayers: 8,
        settings: this.normalizeSettings(this.room.settings),
        players: this.room.players.map((player) => ({
          id: player.id,
          name: player.name,
          color: player.color,
          clientId: player.clientId || null,
          connected: player.isBot ? true : now - Number(player.lastSeen || 0) < 12_000,
          mode: "cloud",
          isBot: Boolean(player.isBot),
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
        rentDouble: settings.rentDouble === true,
        vacationCash: settings.vacationCash === true,
        allowMortgage: settings.allowMortgage === true,
        evenBuild: settings.evenBuild !== false,
        randomFirstPlayer: settings.randomFirstPlayer !== false,
        auction: settings.auction === true,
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
        this.task(() => this.createRoom(message.name, message.color));
        return;
      }
      if (message.type === "join_room") {
        this.task(() => this.joinRoom(message.code, message.name, message.token, message.color));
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
        if (!this.isHost || !this.room || this.room.started || this.room.players.length < 2) return;
        this.room.started = true;
        this.room.gameEpoch = (Number(this.room.gameEpoch) || 0) + 1;
        this.room.gameRevision = 0;
        this.currentGame = null;
        this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
        this.room.lastActivity = Date.now();
        this.persistHostState();
        const event = { kind: "event", type: "game_start", room: this.publicRoom() };
        // 先广播开局，再触发房主本地建盘；建盘后的 sync_game(game_state) 必须排在 game_start 之后。
        this.publish(event);
        this.emit("game_start", { room: event.room });
        return;
      }
      if (message.type === "end_game") {
        if (!this.isHost || !this.room) return;
        if (!this.room.started) {
          this.emit("error", { type: "error", code: "NOT_STARTED", message: "当前没有进行中的对局。" });
          return;
        }
        this.room.started = false;
        this.room.gameEpoch = (Number(this.room.gameEpoch) || 0) + 1;
        this.room.gameRevision = 0;
        this.currentGame = null;
        this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
        this.room.lastActivity = Date.now();
        this.persistHostState();
        const event = { kind: "event", type: "room_reset", room: this.publicRoom() };
        this.publish(event);
        this.emit("room_reset", { room: event.room });
        return;
      }
      if (message.type === "restart_room") {
        if (!this.isHost || !this.room) return;
        if (this.room.players.length < 2) {
          this.emit("error", { type: "error", code: "NEED_PLAYERS", message: "至少需要 2 位玩家才能开始。" });
          return;
        }
        // 同房同人立即开新局：旧棋盘作废，由房主客户端创建新棋盘并通过 sync_game 广播。
        this.room.started = true;
        this.room.gameEpoch = (Number(this.room.gameEpoch) || 0) + 1;
        this.room.gameRevision = 0;
        this.currentGame = null;
        this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
        this.room.lastActivity = Date.now();
        this.persistHostState();
        const event = { kind: "event", type: "game_start", room: this.publicRoom(), restarted: true };
        this.publish(event);
        this.emit("game_start", { room: event.room, restarted: true });
        return;
      }
      if (message.type === "add_bot") {
        this.addBot(message.name);
        return;
      }
      if (message.type === "kick_player") {
        this.kickPlayer(message.targetId);
        return;
      }
      if (message.type === "sync_game") {
        // 云端只有房主发布 game_state；非房主把快照作为 sync_request 定向交给房主校验。
        if (!this.room || !this.room.players.some((player) => player.clientId === this.clientId)) return;
        if (this.isHost) this.applyHostGameSync(message.game);
        else this.requestHostSync(message.game);
        return;
      }
      if (message.type === "trade_offer") {
        const outgoing = { ...message, from: this.clientId, fromId: this.playerId };
        // 云端发起方本地先做同样的结构/当前玩家/自交易校验；房主收到后还会再校验一次。
        if (this.isHost) {
          // 房主自身发出的报价不会被自己收到广播，这里同时登记待处理交易（供响应校验与写入许可）。
          if (!this.rememberPendingTrade(outgoing)) {
            this.emit("error", { type: "error", code: "INVALID_TRADE", message: "交易提案无效，或当前不是你的回合。" });
            return;
          }
        } else {
          const validated = this.validateCloudTradeOffer(outgoing);
          if (!validated) {
            this.emit("error", { type: "error", code: "INVALID_TRADE", message: "交易提案无效，或当前不是你的回合。" });
            return;
          }
          // 成员本地也一次性消费反报价许可；房主端会在收到该反向 trade_offer 时独立校验并消费。
          if (this.tradeCounterAllowances) this.tradeCounterAllowances.delete(validated.counterKey);
        }
        this.publish({ kind: "event", type: "trade_offer", ...message, fromId: this.playerId });
        const targetPlayer = this.room?.players.find((player) => player.id === Number(message.toId));
        if (this.isHost && targetPlayer?.isBot) {
          // 房主发给机器人的报价不会回到自己的订阅：本地直接交给机器人评估。
          this.emit("trade_offer", { ...message, from: this.clientId, fromId: this.playerId });
        }
        this.emit("trade_sent", {
          toId: message.toId,
          toName: this.room?.players.find((player) => player.id === Number(message.toId))?.name || "对方",
        });
        return;
      }
      if (message.type === "trade_response") {
        const accepted = message.accepted === true;
        const countered = message.countered === true;
        if (accepted && countered) {
          this.emit("error", { type: "error", code: "INVALID_TRADE", message: "交易响应格式不正确。" });
          return;
        }
        if (this.isHost) {
          const outgoing = { ...message, from: this.clientId, fromId: this.playerId };
          const valid = this.resolvePendingTrade(outgoing);
          if (!valid) {
            this.emit("error", { type: "error", code: "INVALID_TRADE", message: "这条交易请求已经失效，或你不是正确的响应方。" });
            return;
          }
          if (accepted) {
            const initiator = this.room?.players.find((player) => player.id === Number(message.toId));
            if (initiator) {
              this.tradeWriteAllowances.set(initiator.id, {
                tradeId: message.tradeId,
                until: Date.now() + TRADE_WRITE_WINDOW_MS,
              });
            }
          } else if (countered) {
            this.rememberTradeCounterAllowance(this.playerId, Number(message.toId));
          }
        } else if (countered && !accepted) {
          // 成员本地先记录“我作为真实接收方可以反报价给原发起方”；房主端才是权威。
          this.rememberTradeCounterAllowance(this.playerId, Number(message.toId));
        }
        this.publish({ kind: "event", type: "trade_response", ...message, fromId: this.playerId });
        return;
      }
      if (message.type === "bot_trade_response") {
        if (!this.isHost || !this.room) return;
        const tradeKey = cloudNormalizeTradeId(message.tradeId);
        const accepted = message.accepted === true;
        const pending = tradeKey ? this.pendingTrades.get(tradeKey) : null;
        if (!tradeKey || !pending || pending.until <= Date.now()) {
          if (tradeKey) this.pendingTrades.delete(tradeKey);
          return;
        }
        const bot = this.room.players.find((player) => player.id === Number(message.botId));
        const proposer = this.room.players.find((player) => player.id === pending.fromId);
        if (
          !bot ||
          !bot.isBot ||
          pending.toId !== bot.id ||
          Number(message.toId) !== pending.fromId ||
          !proposer
        ) {
          return;
        }
        this.pendingTrades.delete(tradeKey);
        if (accepted) {
          this.tradeWriteAllowances.set(proposer.id, {
            tradeId: message.tradeId,
            until: Date.now() + TRADE_WRITE_WINDOW_MS,
          });
        }
        const response = {
          kind: "event",
          type: "trade_response",
          tradeId: message.tradeId,
          fromId: bot.id,
          toId: proposer.id,
          accepted,
          countered: false,
        };
        this.publish(response);
        if (proposer.id === this.playerId) this.emit("trade_response", response);
        return;
      }
      if (message.type === "leave_room") {
        this.leaveRoom();
      }
    }

    clearPendingSyncRequest() {
      if (!this.pendingSyncRequest) return;
      window.clearTimeout(this.pendingSyncRequest.timer);
      this.pendingSyncRequest = null;
    }

    requestHostSync(game) {
      if (!this.hostClientId) {
        this.emit("error", { type: "error", code: "HOST_UNAVAILABLE", message: "房主当前不在线，无法同步棋局。" });
        return;
      }
      this.clearPendingSyncRequest();
      const requestId = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      this.publish({ kind: "direct", target: this.hostClientId, type: "sync_request", requestId, game });
      const timer = window.setTimeout(() => {
        if (!this.pendingSyncRequest || this.pendingSyncRequest.requestId !== requestId) return;
        this.pendingSyncRequest = null;
        // 房主未回应（可能掉线/消息丢失）：用 token 重新请求一次会话快照，由房主重发 joined + 棋局。
        if (this.token) this.publishJoinRequest();
      }, 2500);
      this.pendingSyncRequest = { requestId, timer };
    }

    canCloudPlayerWrite(player) {
      if (!player) return false;
      if (player.id === this.room.hostId) return true;
      const current = this.currentGame;
      if (!current || !Array.isArray(current.players)) return false;
      const currentPlayer = current.players[current.currentPlayerIndex];
      if (currentPlayer && currentPlayer.id === player.id) return true;
      if (
        current.phase === "auction" &&
        current.auction &&
        Array.isArray(current.auction.participants) &&
        current.auction.participants.includes(player.id)
      ) {
        return true;
      }
      const allowance = this.tradeWriteAllowances.get(player.id);
      return Boolean(allowance && allowance.until > Date.now());
    }

    // 房主权威入口：校验代次/序号/写入者/结构后更新 currentGame（全部为新建对象，避免与 game.js 本地状态共享引用）。
    hostApplyGameUpdate(rawGame, fromClientId) {
      const failure = (code) => ({
        ok: false,
        code,
        message:
          {
            NOT_STARTED: "当前没有进行中的对局。",
            STALE_EPOCH: "棋局已进入新的一局，请同步最新状态。",
            STALE_REVISION: "棋局状态已被更新，请同步最新进度。",
            INVALID_GAME: "棋局数据格式不正确，已拒绝同步。",
            NOT_GAME_WRITER: "当前不能写入棋局：只有房主、当前回合玩家、拍卖参与者或已获接受交易的发起方可以同步。",
            NOT_IN_ROOM: "你已不在房间中。",
          }[code] || "棋局同步失败。",
      });
      if (!this.room || !this.room.started) return failure("NOT_STARTED");
      const sender = this.room.players.find((player) => player.clientId === fromClientId);
      if (!sender) return failure("NOT_IN_ROOM");
      const epoch = Number(rawGame && rawGame.epoch);
      if (!Number.isFinite(epoch) || epoch !== (Number(this.room.gameEpoch) || 0)) return failure("STALE_EPOCH");
      const revision = Number(rawGame && rawGame.revision);
      if (!Number.isInteger(revision) || revision <= (Number(this.room.gameRevision) || 0)) {
        return failure("STALE_REVISION");
      }
      if (!this.canCloudPlayerWrite(sender)) return failure("NOT_GAME_WRITER");
      const sanitized = sanitizeCloudGame(rawGame, this.room, (settings) => this.normalizeSettings(settings));
      if (!sanitized) return failure("INVALID_GAME");
      sanitized.epoch = epoch;
      sanitized.revision = revision;
      sanitized.settings = this.normalizeSettings(this.room.settings);
      this.currentGame = sanitized;
      this.room.gameRevision = revision;
      this.tradeWriteAllowances.delete(sender.id);
      this.room.lastActivity = Date.now();
      this.persistHostState();
      return { ok: true, game: sanitized, senderId: sender.id };
    }

    publishGameState(sourcePlayerId = this.playerId) {
      if (!this.currentGame) return;
      this.publish({
        kind: "event",
        type: "game_state",
        game: this.currentGame,
        epoch: this.currentGame.epoch,
        revision: this.currentGame.revision,
        sourcePlayerId,
      });
    }

    sendGameResync(targetClientId) {
      if (!this.currentGame) return;
      this.publish({
        kind: "direct",
        target: targetClientId,
        type: "game_state",
        game: this.currentGame,
        epoch: this.currentGame.epoch,
        revision: this.currentGame.revision,
        resync: true,
        from: this.clientId,
      });
    }

    applyHostGameSync(rawGame) {
      const result = this.hostApplyGameUpdate(rawGame, this.clientId);
      if (result.ok) {
        this.publishGameState(this.playerId);
        return;
      }
      this.emit("error", { type: "error", code: result.code, message: result.message });
      if (this.currentGame) this.sendGameResyncToSelf();
    }

    sendGameResyncToSelf() {
      if (!this.currentGame) return;
      this.emit("game_state", {
        type: "game_state",
        game: this.currentGame,
        epoch: this.currentGame.epoch,
        revision: this.currentGame.revision,
        resync: true,
        from: this.clientId,
      });
    }

    handleSyncRequest(message) {
      if (!this.isHost || !this.room) return;
      if (message.target && message.target !== this.clientId) return;
      if (!this.isRoomMemberClient(message.from)) {
        this.publish({
          kind: "direct",
          target: message.from,
          type: "sync_rejected",
          code: "NOT_IN_ROOM",
          message: "你已不在房间中，无法同步棋局。",
        });
        return;
      }
      const result = this.hostApplyGameUpdate(message.game, message.from);
      if (result.ok) {
        this.publishGameState(result.senderId);
        // 房主本地也切换到被接受的棋局；game.js 会按代次/序号决定是否采纳。
        this.emit("game_state", {
          type: "game_state",
          game: this.currentGame,
          epoch: this.currentGame.epoch,
          revision: this.currentGame.revision,
          sourcePlayerId: result.senderId,
          from: this.clientId,
        });
        return;
      }
      this.publish({
        kind: "direct",
        target: message.from,
        type: "sync_rejected",
        code: result.code,
        message: result.message,
        game: this.currentGame || null,
        epoch: this.currentGame?.epoch ?? this.room.gameEpoch,
        revision: this.currentGame?.revision ?? 0,
        resync: true,
      });
    }

    addBot(nameValue) {
      if (!this.isHost || !this.room) return;
      if (this.room.started) {
        this.emit("error", { type: "error", code: "GAME_STARTED", message: "对局中不能添加机器人，请在开局前添加。" });
        return;
      }
      if (this.room.players.length >= 8) {
        this.emit("error", { type: "error", code: "ROOM_FULL", message: "房间已满，最多 8 位玩家。" });
        return;
      }
      const usedIds = new Set(this.room.players.map((player) => player.id));
      let id = 0;
      while (usedIds.has(id)) id += 1;
      const botCount = this.room.players.filter((player) => player.isBot).length;
      const requested = String(nameValue || "").trim();
      this.room.players.push({
        id,
        name: cloudCleanName(requested || `机器人 ${botCount + 1}`, `机器人 ${botCount + 1}`),
        color: cloudAvailablePlayerColor(this.room.players, null),
        token: null,
        clientId: null,
        lastSeen: Date.now(),
        isBot: true,
      });
      this.room.lastActivity = Date.now();
      this.persistHostState();
      this.publishRoomState();
      this.emit("room_state", { room: this.publicRoom() });
    }

    kickPlayer(targetIdValue) {
      if (!this.isHost || !this.room) return;
      const targetId = Number(targetIdValue);
      const target = this.room.players.find((player) => player.id === targetId);
      if (!target) {
        this.emit("error", { type: "error", code: "PLAYER_NOT_FOUND", message: "没有找到这位玩家。" });
        return;
      }
      if (target.id === this.room.hostId || target.id === this.playerId) {
        this.emit("error", { type: "error", code: "CANNOT_KICK_HOST", message: "房主不能踢出自己。" });
        return;
      }
      this.room.players = this.room.players.filter((player) => player.id !== target.id);
      if (!Array.isArray(this.room.revokedTokens)) this.room.revokedTokens = [];
      if (target.token) this.room.revokedTokens.push(target.token);
      // 开启新的棋局代次：旧代次/旧序号的在途快照会被房主权威拒绝。
      // 这里不直接改 currentGame：由 game.js 在本地棋盘上只做一次踢人变换，再作为房主权威快照同步。
      this.room.gameEpoch = (Number(this.room.gameEpoch) || 0) + 1;
      this.room.gameRevision = 0;
      this.currentGame = null;
      this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
      this.room.lastActivity = Date.now();
      this.persistHostState();
      if (target.clientId) {
        this.publish({
          kind: "direct",
          target: target.clientId,
          type: "kicked",
          message: "你已被房主请出房间。",
          roomCode: this.roomCode,
        });
      }
      this.publishRoomState();
      this.emit("room_state", { room: this.publicRoom() });
      this.emit("kick_applied", {
        type: "kick_applied",
        targetId: target.id,
        targetName: target.name,
        room: this.publicRoom(),
        epoch: this.room.gameEpoch,
        revision: 0,
      });
    }

    async createRoom(nameValue, colorValue) {
      const name = String(nameValue || "").trim();
      if (!name) throw new Error("请先输入名字");
      const color = cloudNormalizePlayerColor(colorValue) || CLOUD_PLAYER_COLORS[0];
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
        revokedTokens: [],
        gameEpoch: 0,
        gameRevision: 0,
        players: [{ id: 0, name, color, token: this.token, clientId: this.clientId, lastSeen: Date.now() }],
      };
      this.currentGame = null;
      this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
      this.clearPendingSyncRequest();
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

    async joinRoom(codeValue, nameValue, tokenValue, colorValue) {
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
          this.room.revokedTokens = Array.isArray(this.room.revokedTokens) ? this.room.revokedTokens : [];
          this.room.gameEpoch = Number(this.room.gameEpoch) || 0;
          this.room.gameRevision = Number(this.room.gameRevision) || 0;
          this.currentGame = savedHost.game || null;
          if (this.currentGame) {
            // 兼容旧版 localStorage 中未带 epoch/revision 的棋局。
            this.currentGame.epoch = Number.isFinite(Number(this.currentGame.epoch))
              ? Number(this.currentGame.epoch)
              : this.room.gameEpoch;
            this.currentGame.revision = Number.isFinite(Number(this.currentGame.revision))
              ? Number(this.currentGame.revision)
              : this.room.gameRevision;
            this.room.gameRevision = Math.max(this.room.gameRevision, this.currentGame.revision);
          }
          this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
          this.clearPendingSyncRequest();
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
      this.hostClientId = null;
      this.room = null;
      this.currentGame = null;
      this.pendingName = name || this.pendingName;
      this.pendingColor = colorValue || null;
      this.token = tokenValue || null;
      this.clearPendingSyncRequest();
      await this.subscribeRoom();
      this.publishJoinRequest();
      this.startJoinRetry();
    }

    publishJoinRequest() {
      this.publish({
        kind: "join_request",
        name: this.pendingName,
        color: this.pendingColor,
        token: this.token,
      });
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
      this.hostLastSeenAt = Date.now();
      this.hostMarkedOffline = false;
      this.pendingName = this.room?.players.find((player) => player.id === this.playerId)?.name || this.pendingName;
      this.pendingColor = this.room?.players.find((player) => player.id === this.playerId)?.color || this.pendingColor;
      this.stopJoinRetry();
      this.startHeartbeat();
      this.emit("joined", payload);
    }

    isRoomMemberClient(clientId) {
      return Boolean(
        clientId && this.room?.players.some((player) => player.clientId === clientId),
      );
    }

    handleCloudMessage(message) {
      if (!message || message.from === this.clientId) return;
      if (message.target && message.target !== this.clientId) return;
      if (!this.isHost && this.hostClientId && message.from === this.hostClientId) {
        this.hostLastSeenAt = Date.now();
        this.hostMarkedOffline = false;
      }

      if (message.kind === "direct" && message.type === "kicked") {
        // 只认房主发来的离场通知，避免其他客户端伪造 target 踢人。
        if (!this.hostClientId || message.from !== this.hostClientId) return;
        const roomCode = this.roomCode;
        this.clearPendingSyncRequest();
        this.resetSession();
        this.emit("kicked", { ...message, roomCode });
        return;
      }

      if (this.isHost) {
        if (message.kind === "join_request") {
          this.handleJoinRequest(message);
          return;
        }
        if (message.kind === "heartbeat") {
          this.handleHeartbeat(message);
          return;
        }
        if (message.kind === "leave_request") {
          this.handleLeaveRequest(message);
          return;
        }
        if (message.kind === "direct" && message.type === "sync_request") {
          this.handleSyncRequest(message);
          return;
        }
        if (message.kind === "event" && ["trade_offer", "trade_response", "trade_error"].includes(message.type)) {
          if (!this.isRoomMemberClient(message.from)) return;
          const involvesHost =
            Number(message.toId) === this.playerId || Number(message.fromId) === this.playerId;
          if (message.type === "trade_offer") {
            // 房主校验：自交易/无当前或反报价许可/非在线目标/畸形 offer/重复 tradeId 均不会进入 pending。
            if (!this.rememberPendingTrade(message)) return;
            const targetPlayer = this.room?.players.find((player) => player.id === Number(message.toId));
            // 发给机器人的报价由房主客户端代为接收并自动评估。
            if (involvesHost || targetPlayer?.isBot) this.emit("trade_offer", message);
            return;
          }
          if (message.type === "trade_response") {
            const accepted = message.accepted === true;
            const countered = message.countered === true;
            if (accepted && countered) return;
            const valid = this.resolvePendingTrade(message);
            if (!valid) return;
            if (accepted) {
              const initiator = this.room?.players.find((player) => player.id === Number(message.toId));
              if (initiator) {
                this.tradeWriteAllowances.set(initiator.id, {
                  tradeId: message.tradeId,
                  until: Date.now() + TRADE_WRITE_WINDOW_MS,
                });
              }
            } else if (countered) {
              // 真实响应方选择反报价：房主记录一次性的“响应方 -> 原发起方”反报价许可（N-8）。
              this.rememberTradeCounterAllowance(Number(message.fromId), Number(message.toId));
            }
            if (involvesHost) this.emit("trade_response", message);
            return;
          }
          if (message.tradeId !== undefined && message.tradeId !== null) {
            this.pendingTrades.delete(String(message.tradeId));
          }
          if (involvesHost) this.emit("trade_error", message);
        }
        // 云端只有房主可以把棋局写入 currentGame；成员发来的 game_state 事件一律忽略，必须走 sync_request。
        return;
      }

      if (message.kind === "direct") {
        if (message.type === "joined") {
          // 已知房主时只接受当前房主发来的 joined；首次加入时还不知道房主，只能接受第一条。
          if (this.hostClientId && message.from !== this.hostClientId) return;
          this.handleJoined(message.payload);
        } else if (message.type === "error") {
          if (this.hostClientId && message.from !== this.hostClientId) return;
          this.stopJoinRetry();
          this.emit("error", message);
        } else if (message.type === "sync_rejected") {
          if (message.from !== this.hostClientId) return;
          this.clearPendingSyncRequest();
          this.emit("error", {
            type: "error",
            code: message.code,
            message: message.message || "棋局同步被拒绝，正在恢复最新进度。",
          });
          if (message.game) {
            this.emit("game_state", {
              type: "game_state",
              game: message.game,
              epoch: message.epoch,
              revision: message.revision,
              resync: true,
              from: message.from,
            });
          }
        } else if (message.type === "game_state") {
          if (message.from !== this.hostClientId) return;
          this.clearPendingSyncRequest();
          this.emit("game_state", message);
        }
        return;
      }

      if (message.kind === "event" && ["trade_offer", "trade_response", "trade_error"].includes(message.type)) {
        if (!this.isRoomMemberClient(message.from)) return;
        if (message.type === "trade_offer") {
          // 成员本地只接受当前玩家发起、或持有向本人反报价许可者的合法反向提案。
          if (Number(message.toId) !== this.playerId) return;
          const validated = this.validateCloudTradeOffer(message);
          if (!validated) return;
          if (this.tradeCounterAllowances) this.tradeCounterAllowances.delete(validated.counterKey);
          this.emit("trade_offer", message);
          return;
        }
        if (message.type === "trade_response") {
          const accepted = message.accepted === true;
          const countered = message.countered === true;
          if (accepted && countered) return;
          // 响应只对发起方有意义；发起方还要在 game.js 中核对 fromId 是否等于 offer.toId。
          if (Number(message.toId) !== this.playerId) return;
          if (!accepted && countered) {
            // 原发起方本地记录：对方（真实接收方）刚对本人报价选择反报价，可接收其反向提案。
            this.rememberTradeCounterAllowance(Number(message.fromId), this.playerId);
          }
          this.emit("trade_response", message);
          return;
        }
        if (Number(message.toId) === this.playerId || Number(message.fromId) === this.playerId) {
          this.emit("trade_error", message);
        }
        return;
      }

      if (message.kind !== "event") return;
      if (message.type === "game_state") {
        // 非房主客户端只接受当前房主发布的棋局。
        if (message.from !== this.hostClientId) return;
        this.clearPendingSyncRequest();
        this.emit("game_state", message);
        return;
      }

      if (message.from !== this.hostClientId) return;
      if (message.type === "room_state") {
        this.room = message.room;
        this.hostClientId = message.room?.hostClientId || this.hostClientId;
        const me = message.room?.players.find((player) => player.clientId === this.clientId);
        if (me) this.playerId = me.id;
      }
      if (message.type === "game_start") {
        this.room = message.room;
        this.clearPendingSyncRequest();
      }
      if (message.type === "room_reset") {
        this.room = message.room;
        this.clearPendingSyncRequest();
      }
      if (message.type === "room_closed") this.clearPendingSyncRequest();
      this.emit(message.type, message);
    }

    handleJoinRequest(message) {
      if (!this.room) return;
      if (message.token && Array.isArray(this.room.revokedTokens) && this.room.revokedTokens.includes(message.token)) {
        this.publish({
          kind: "direct",
          target: message.from,
          type: "error",
          code: "KICKED",
          message: "你已被房主请出房间，原身份无法重新加入。",
        });
        return;
      }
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
        const hasRequestedColor = message.color !== undefined && message.color !== null && message.color !== "";
        const requestedColor = cloudNormalizePlayerColor(message.color);
        if (hasRequestedColor && !requestedColor) {
          this.publish({
            kind: "direct",
            target: message.from,
            type: "error",
            code: "INVALID_COLOR",
            message: "请选择一个有效的玩家颜色。",
          });
          return;
        }
        const occupiedColors = cloudUsedPlayerColors(this.room.players);
        if (requestedColor && occupiedColors.includes(requestedColor)) {
          this.publish({
            kind: "direct",
            target: message.from,
            type: "error",
            code: "COLOR_TAKEN",
            message: "这个颜色已被其他玩家选择，请换一个颜色再加入。",
            usedColors: occupiedColors,
          });
          return;
        }
        const usedIds = new Set(this.room.players.map((item) => item.id));
        let id = 0;
        while (usedIds.has(id)) id += 1;
        player = {
          id,
          name: cloudCleanName(message.name, `玩家 ${this.room.players.length + 1}`),
          color: cloudAvailablePlayerColor(this.room.players, requestedColor),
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
          gameEpoch: Number(this.room.gameEpoch) || 0,
          gameRevision: Number(this.room.gameRevision) || 0,
          cursor: 0,
        },
      });
      this.publishRoomState();
      this.emit("room_state", { room: this.publicRoom() });
    }

    handleHeartbeat(message) {
      if (!this.room) return;
      // 心跳不再携带 token：用公开的 clientId 找到以该连接加入的席位，仅刷新在线时间。
      const player = this.room.players.find((item) => item.clientId === message.from);
      if (!player) return;
      player.lastSeen = Date.now();
    }

    handleLeaveRequest(message) {
      if (!this.room || !message) return;
      // leave_request 不再携带明文 token：必须由房主按 from(clientId) 与 playerId 同时匹配离开者。
      const playerId = Number(message.playerId);
      if (!Number.isInteger(playerId)) return;
      const player = this.room.players.find(
        (item) => item.id === playerId && item.clientId === message.from,
      );
      if (!player || player.id === this.room.hostId) return;
      // 显式离开按退出处理：吊销旧 token，避免公共主题上的旁观者用旧 token 接管席位；
      // 对局中保留玩家槽位（标记离线），由房主/后续游戏快照决定其资产与回合，但旧标签不能再同步。
      if (!Array.isArray(this.room.revokedTokens)) this.room.revokedTokens = [];
      if (player.token && !this.room.revokedTokens.includes(player.token)) {
        this.room.revokedTokens.push(player.token);
      }
      if (this.room.started) {
        player.lastSeen = 0;
        player.clientId = null;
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
        if (!this.token || !this.roomCode) return;
        // 公共主题上不再广播会话 token；只广播无敏感信息的心跳。
        this.publish({ kind: "heartbeat" });
        if (!this.isHost && this.room && this.hostClientId && !this.hostMarkedOffline) {
          const last = Number(this.hostLastSeenAt) || 0;
          if (last && Date.now() - last > 12_000) {
            // 房主客户端不再发任何消息（可能已关页）：本地把房主标记为离线并通知界面，避免“房主永远在线”的假象。
            this.hostMarkedOffline = true;
            const offlineRoom = {
              ...this.room,
              players: this.room.players.map((player) =>
                player.clientId === this.hostClientId ? { ...player, connected: false } : player,
              ),
            };
            this.room = offlineRoom;
            this.emit("room_state", { room: offlineRoom, hostOffline: true });
            this.emit("host_offline", {
              type: "host_offline",
              message: "房主似乎已离线，云端房间暂时无法继续；请等待房主返回后重试。",
            });
          }
        }
      }, 2600);
    }

    startPresenceLoop() {
      if (this.presenceTimer) window.clearInterval(this.presenceTimer);
      this.presenceTimer = window.setInterval(() => {
        if (!this.isHost || !this.room) return;
        const now = Date.now();
        const hostPlayer = this.room.players.find((player) => player.id === this.playerId);
        if (hostPlayer) hostPlayer.lastSeen = now;
        const presenceKey = this.room.players
          .map((player) => (player.isBot || now - Number(player.lastSeen || 0) < 12_000 ? "1" : "0"))
          .join("");
        if (presenceKey !== this.lastPresenceKey) {
          this.emit("room_state", { room: this.publicRoom() });
          this.lastPresenceKey = presenceKey;
        }
        // 每 5 秒发布一次完整房间快照：既是房主在线心跳，也让宾客端能用“最近一次收到房主消息的时间”判断房主是否离线。
        this.publishRoomState();
      }, 5000);
    }

    // 被踢出房间后丢弃本地会话（不向房间广播 leave_request），停留在云端连接上等待重新加入。
    resetSession() {
      const oldTopic = this.roomTopic();
      this.stopJoinRetry();
      if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
      if (this.presenceTimer) window.clearInterval(this.presenceTimer);
      this.heartbeatTimer = null;
      this.presenceTimer = null;
      if (oldTopic && this.client && this.connected) {
        try {
          this.client.unsubscribe(oldTopic);
        } catch {
          // The broker may already have dropped the subscription.
        }
      }
      this.roomCode = null;
      this.token = null;
      this.playerId = null;
      this.room = null;
      this.hostClientId = null;
      this.currentGame = null;
      this.isHost = false;
      this.lastPresenceKey = "";
      this.pendingName = "";
      this.pendingColor = null;
      this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
      this.clearPendingSyncRequest();
    }

    leaveRoom() {
      if (this.roomCode) {
        if (this.isHost) {
          this.publish({ kind: "event", type: "error", message: "房主已离开房间。" });
          this.publish({
            kind: "event",
            type: "room_closed",
            message: "房主已离开房间，本房间无法继续。",
          });
        } else {
          // token 不再出现在公共 leave_request 中；房主用 from=clientId + playerId 定位离开者并吊销旧 token。
          this.publish({ kind: "leave_request", playerId: this.playerId });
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
      this.hostClientId = null;
      this.currentGame = null;
      this.isHost = false;
      this.lastPresenceKey = "";
      this.tradeWriteAllowances.clear();
        this.pendingTrades.clear();
        this.tradeCounterAllowances.clear();
      this.clearPendingSyncRequest();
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

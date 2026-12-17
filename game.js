(() => {
  "use strict";

  // v3：棋盘改为 RichUp Classic 世界城市棋盘；旧棋盘存档不再读取，避免产业归属错位。
  const SAVE_KEY = "world-tycoon-save-v3";
  const START_CASH = 1500;
  const GO_SALARY = 200;
  const GO_LAND_REWARD = 300;
  const JAIL_BAIL = 50;
  const START_CASH_OPTIONS = [500, 1000, 1500, 2000, 2500, 3000];
  const DEFAULT_GAME_SETTINGS = {
    startCash: START_CASH,
    jailCollectRent: true,
    rentDouble: false,
    vacationCash: false,
    allowMortgage: false,
    evenBuild: true,
    randomFirstPlayer: true,
    auction: false,
  };

  const COLORS = [
    "#dc4f3f",
    "#2576b8",
    "#e0a929",
    "#2b9a6b",
    "#8c5bb4",
    "#dc7728",
    "#189eaa",
    "#d24c84",
  ];

  const COLOR_NAMES = ["珊瑚红", "湖水蓝", "琥珀黄", "森林绿", "葡萄紫", "落日橙", "海松青", "山茶粉"];

  const DEFAULT_NAMES = ["陆远", "林夏", "周野", "顾言", "小北", "阿青", "南枝", "一川"];

  // 国家/色组元数据由 board-data.js 在 window.BOARD_GROUPS 中提供（RichUp Classic 的 8 个国家）。
  // 迁移期保留 COUNTRIES 名称：对象形状与旧数据一致，tile.country 兼容别名可直接工作。
  const COUNTRIES = window.BOARD_GROUPS;

  const BOARD = window.BOARD_DATA;

  // 本局统计纯函数模块（stats.js，先于 game.js 加载）。只保存 id/计数/数值，不保存玩家输入文案。
  const TycoonStats = window.TycoonStats;

  // 说明：宝箱 / 惊喜卡牌为本项目自定义牌组（各 9 张，含免罪卡），并非 RichUp 官方完整牌组。
  // 抽到后立即执行并写入本局动态；免罪卡是唯一保留在手牌、需要主动使用的卡。
  const COMMUNITY_CHEST_CARDS = [
    { title: "社区基金分红", text: "你参与的社区项目大获成功，领取 $150。", cash: 150, icon: "trending-up" },
    { title: "物品意外损失", text: "物品意外损失带来临时开销，支付 $50。", cash: -50, icon: "luggage" },
    { title: "医疗账单", text: "突发不适，支付医疗费用 $100。", cash: -100, icon: "heart-pulse" },
    { title: "新公司开业", text: "你的远程工作室拿到第一笔订单，领取 $200。", cash: 200, icon: "briefcase-business" },
    { title: "慈善拍卖", text: "为社区公益基金捐款 $75。", cash: -75, icon: "heart-handshake" },
    { title: "家庭预算结余", text: "家庭预算省下了一笔钱，领取 $120。", cash: 120, icon: "wallet-cards" },
    { title: "证件手续加急", text: "加急办理证件共支付 $40。", cash: -40, icon: "book-open-check" },
    { title: "经验分享讲座", text: "受邀分享生意经验，领取 $100。", cash: 100, icon: "presentation" },
    { title: "免罪卡", text: "获得一张免罪卡（Pardon Card），可在入狱时使用一次并立即出狱。", action: "pardon", icon: "key-round" },
  ];

  const CHANCE_CARDS = [
    { title: "直接前往起点", text: "回到起点，并领取 $300。", action: "go", icon: "map-pinned" },
    { title: "税务稽查", text: "税务稽查发现问题，直接前往监狱。", action: "jail", icon: "scan-face" },
    { title: "投资分红到账", text: "你的投资项目表现亮眼，领取 $180。", cash: 180, icon: "chart-no-axes-combined" },
    { title: "房屋紧急维修", text: "每栋房屋支付 $25，每座旅馆支付 $100。", action: "repairs", icon: "wrench" },
    { title: "摄影大奖", text: "你的摄影作品获得头奖，领取 $100。", cash: 100, icon: "camera" },
    { title: "证件紧急补办", text: "补办证件，支付 $60。", cash: -60, icon: "book-open-check" },
    { title: "城市发展补贴", text: "当地政府发放奖励，领取 $80。", cash: 80, icon: "building-2" },
    { title: "临时变更安排", text: "临时变更安排带来额外开销，支付 $120。", cash: -120, icon: "receipt" },
    { title: "免罪卡", text: "获得一张免罪卡（Pardon Card），可在入狱时使用一次并立即出狱。", action: "pardon", icon: "key-round" },
  ];

  const dom = {};
  let game = null;
  let savedGame = null;
  let setupCount = 2;
  let setupNames = [...DEFAULT_NAMES];
  let busy = false;
  let pendingDebt = null;
  let currentModalOptions = null;
  let tradeActorId = null;
  let audioContext = null;
  let soundMuted = false;
  let lastAuctionSignature = null;
  let pendingHostAction = null;
  let hostGameWaitTimer = null;
  let lastFocusedElement = null;
  let botTimer = null;
  let botRunning = false;
  let botDebtGiveUpFor = null;
  let botLastAuctionKey = null;
  try {
    soundMuted = localStorage.getItem("world-tycoon-sound-muted") === "true";
  } catch {
    // Sound preference is optional.
  }
  const online = {
    active: false,
    room: null,
    token: null,
    playerId: null,
    selectedColor: COLORS[0],
    usedColors: new Set(),
    connected: false,
    applyingRemote: false,
    lastTurnKey: null,
    lastEffectId: null,
    lastPositions: new Map(),
    outgoingTrades: new Map(),
    mode: "idle",
  };

  function cacheDom() {
    [
      "board",
      "tokensLayer",
      "roundLabel",
      "connectionPill",
      "connectionLabel",
      "sessionChip",
      "sessionAvatar",
      "sessionName",
      "sessionRoom",
      "currentPlayerName",
      "currentCash",
      "currentToken",
      "currentPosition",
      "currentStatus",
      "activeStartCash",
      "activeJailRent",
      "vacationPotBadge",
      "activeVacationPot",
      "centerPlayerName",
      "playersList",
      "playerCount",
      "gameLog",
      "rollBtn",
      "endTurnBtn",
      "assetsBtn",
      "tradeBtn",
      "bailBtn",
      "pardonBtn",
      "die1",
      "die2",
      "diceStage",
      "dicePair",
      "diceTotal",
      "turnConsole",
      "consoleHint",
      "effectsLayer",
      "setupModal",
      "startGameBtn",
      "startGameLabel",
      "addBotBtn",
      "addBotLabel",
      "closeSetupBtn",
      "newGameBtn",
      "statsBtn",
      "soundBtn",
      "setupRulesBtn",
      "rulesBtn",
      "onlineStatusBar",
      "onlineStatusText",
      "onlineEntryView",
      "onlineLobbyView",
      "onlineNameInput",
      "selectedColorName",
      "playerColorPicker",
      "roomCodeInput",
      "createRoomBtn",
      "joinRoomBtn",
      "onlineFormError",
      "networkModeBadge",
      "networkModeLabel",
      "lobbyRoomCode",
      "copyRoomBtn",
      "inviteLinkText",
      "lobbyPlayerCount",
      "lobbyConnectedCount",
      "lobbyHostName",
      "lobbyPlayerGrid",
      "startCashOptions",
      "jailRentToggle",
      "rentDoubleToggle",
      "vacationCashToggle",
      "mortgageRuleToggle",
      "evenBuildToggle",
      "randomFirstToggle",
      "auctionToggle",
      "roomRuleHint",
      "leaveRoomBtn",
      "genericModal",
      "genericModalCard",
      "genericModalContent",
      "genericCloseBtn",
      "toastStack",
    ].forEach((id) => {
      dom[id] = document.getElementById(id);
    });
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  function icon(name, className = "") {
    return `<i data-lucide="${escapeHtml(name)}"${className ? ` class="${className}"` : ""}></i>`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
      return map[char];
    });
  }

  function money(value) {
    return `$${Math.round(value).toLocaleString("en-US")}`;
  }

  // 远端玩家颜色可能被篡改：所有进入 HTML 属性 / CSS 自定义属性的颜色都必须先经过白名单校验。
  function safeColor(value, fallback = "#8c47e0") {
    const text = String(value || "");
    return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : fallback;
  }

  function paletteColor(value) {
    const color = String(value || "").toLowerCase();
    return COLORS.includes(color) ? color : "";
  }

  function playerColor(player) {
    const id = Math.abs(Number(player?.id) || 0);
    return paletteColor(player?.color) || COLORS[id % COLORS.length] || "#8c47e0";
  }

  function cleanGameName(value, fallback = "玩家") {
    const text = String(value ?? "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12);
    return text || fallback;
  }

  function clampInt(value, fallback, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.max(min, Math.min(max, Math.trunc(number)));
  }

  function cloneSerializable(value) {
    try {
      if (typeof window.structuredClone === "function") return window.structuredClone(value);
    } catch {
      // Fall through to a JSON copy.
    }
    return JSON.parse(JSON.stringify(value));
  }

  function colorWithAlpha(color, alpha) {
    const value = String(color || "").replace("#", "");
    const hex = value.length === 3 ? value.split("").map((char) => char + char).join("") : value;
    if (!/^[0-9a-f]{6}$/i.test(hex)) return `rgba(140, 71, 224, ${alpha})`;
    const red = Number.parseInt(hex.slice(0, 2), 16);
    const green = Number.parseInt(hex.slice(2, 4), 16);
    const blue = Number.parseInt(hex.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  const SOUND_PATTERNS = {
    click: [[0, 240, 0.045, 0.025, "triangle"]],
    dice: [
      [0, 170, 0.06, 0.035, "square"],
      [0.08, 250, 0.06, 0.03, "square"],
      [0.16, 190, 0.07, 0.035, "square"],
    ],
    buy: [
      [0, 392, 0.08, 0.04, "triangle"],
      [0.08, 523, 0.1, 0.04, "triangle"],
      [0.18, 659, 0.14, 0.035, "sine"],
    ],
    rent: [
      [0, 659, 0.08, 0.03, "sine"],
      [0.09, 523, 0.12, 0.03, "triangle"],
    ],
    trade: [
      [0, 440, 0.07, 0.035, "triangle"],
      [0.08, 554, 0.08, 0.035, "triangle"],
      [0.17, 659, 0.13, 0.035, "sine"],
    ],
    build: [
      [0, 294, 0.07, 0.035, "square"],
      [0.08, 392, 0.08, 0.035, "triangle"],
      [0.17, 523, 0.1, 0.03, "sine"],
    ],
    mortgage: [
      [0, 330, 0.08, 0.03, "triangle"],
      [0.08, 247, 0.12, 0.03, "triangle"],
    ],
    jail: [
      [0, 196, 0.12, 0.04, "sawtooth"],
      [0.13, 147, 0.16, 0.035, "triangle"],
    ],
    turn: [[0, 523, 0.1, 0.025, "sine"]],
    win: [
      [0, 523, 0.12, 0.04, "triangle"],
      [0.12, 659, 0.12, 0.04, "triangle"],
      [0.24, 784, 0.18, 0.04, "triangle"],
      [0.42, 1047, 0.22, 0.035, "sine"],
    ],
  };

  function getAudioContext() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioContext) audioContext = new AudioCtor();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  }

  function playSound(name) {
    if (soundMuted) return;
    const context = getAudioContext();
    const pattern = SOUND_PATTERNS[name];
    if (!context || !pattern) return;
    const now = context.currentTime;
    pattern.forEach(([delay, frequency, duration, volume, type]) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(volume, now + delay + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + delay);
      oscillator.stop(now + delay + duration + 0.02);
    });
  }

  function updateSoundButton() {
    if (!dom.soundBtn) return;
    dom.soundBtn.classList.toggle("is-muted", soundMuted);
    dom.soundBtn.setAttribute("aria-pressed", String(!soundMuted));
    dom.soundBtn.setAttribute("aria-label", soundMuted ? "开启音效" : "关闭音效");
    dom.soundBtn.title = soundMuted ? "开启音效" : "关闭音效";
    dom.soundBtn.innerHTML = icon(soundMuted ? "volume-x" : "volume-2");
    refreshIcons();
  }

  function toggleSound() {
    soundMuted = !soundMuted;
    try {
      localStorage.setItem("world-tycoon-sound-muted", String(soundMuted));
    } catch {
      // Ignore unavailable storage.
    }
    updateSoundButton();
    if (!soundMuted) playSound("click");
  }

  function normalizeGameSettings(settings = {}) {
    const startCash = Number(settings.startCash);
    return {
      startCash: START_CASH_OPTIONS.includes(startCash) ? startCash : DEFAULT_GAME_SETTINGS.startCash,
      jailCollectRent: settings.jailCollectRent !== false,
      rentDouble: settings.rentDouble === true,
      vacationCash: settings.vacationCash === true,
      allowMortgage: settings.allowMortgage === true,
      evenBuild: settings.evenBuild !== false,
      randomFirstPlayer: settings.randomFirstPlayer !== false,
      auction: settings.auction === true,
    };
  }

  function gameSettings() {
    return normalizeGameSettings(game?.settings || DEFAULT_GAME_SETTINGS);
  }

  function delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function currentPlayer() {
    return game ? game.players[game.currentPlayerIndex] : null;
  }

  function isMyTurn() {
    if (!game) return false;
    if (!online.active) return true;
    return currentPlayer()?.id === online.playerId;
  }

  function playerById(id) {
    return game ? game.players.find((player) => player.id === id) : null;
  }

  function tileById(id) {
    return BOARD[id];
  }

  function jailTileId() {
    return BOARD.find((tile) => tile.type === "jail")?.id ?? 10;
  }

  function ownableTile(tile) {
    return tile && ["property", "transport", "utility"].includes(tile.type);
  }

  function tileColor(tile) {
    if (!tile) return "#66776f";
    if (tile.country) return safeColor(COUNTRIES[tile.country]?.color, "#66776f");
    return safeColor(tile.color, "#66776f");
  }

  function tileLabel(tile) {
    if (!tile) return "";
    return tile.country ? `${COUNTRIES[tile.country].name} · ${tile.name}` : tile.name;
  }

  function playerInitials(name) {
    const clean = String(name || "?").trim();
    return clean.slice(0, 1).toUpperCase();
  }

  function percentage(value, total) {
    if (!total) return "0%";
    return `${Math.max(0, Math.min(100, (value / total) * 100))}%`;
  }

  function getProperty(tileId) {
    if (!game.properties[tileId]) {
      game.properties[tileId] = { owner: null, houses: 0, mortgaged: false };
    }
    return game.properties[tileId];
  }

  function ownedTiles(playerId) {
    return BOARD.filter((tile) => ownableTile(tile) && getProperty(tile.id).owner === playerId);
  }

  function ownedCountryTiles(playerId, country) {
    return BOARD.filter(
      (tile) => tile.type === "property" && tile.country === country && getProperty(tile.id).owner === playerId,
    );
  }

  function countryTiles(country) {
    return BOARD.filter((tile) => tile.type === "property" && tile.country === country);
  }

  function transportCount(playerId) {
    return BOARD.filter((tile) => tile.type === "transport" && getProperty(tile.id).owner === playerId).length;
  }

  function utilityCount(playerId) {
    return BOARD.filter((tile) => tile.type === "utility" && getProperty(tile.id).owner === playerId).length;
  }

  function alivePlayers() {
    return game ? game.players.filter((player) => !player.bankrupt) : [];
  }

  function netWorth(playerId) {
    if (!game) return 0;
    const player = playerById(playerId);
    if (!player) return 0;
    const propertyValue = ownedTiles(playerId).reduce((sum, tile) => {
      const prop = getProperty(tile.id);
      const houseValue = tile.type === "property" ? prop.houses * tile.houseCost : 0;
      const baseValue = prop.mortgaged ? 0 : tile.price;
      return sum + baseValue + houseValue;
    }, 0);
    return player.cash + propertyValue;
  }

  // ---------------------------------------------------------------------------
  // 本局统计：只在本地真实动作中写入；应用远端快照（normalizeIncomingGame/adoptRemoteGame）
  // 只采纳快照里的 stats，绝不调用这里的写入函数，避免重复累加。
  // ---------------------------------------------------------------------------
  function currentNetWorthValues() {
    const values = {};
    if (!game || !Array.isArray(game.players)) return values;
    game.players.forEach((player) => {
      values[player.id] = Math.max(0, Math.round(netWorth(player.id)));
    });
    return values;
  }

  function ensureStats() {
    if (!game || !Array.isArray(game.players)) return null;
    if (!game.stats || typeof game.stats !== "object" || Array.isArray(game.stats)) {
      const fallback = currentNetWorthValues();
      game.stats = TycoonStats.sanitizeStats(null, game.players, {
        round: Math.max(1, Math.floor(Number(game.round) || 1)),
        values: fallback,
      });
    }
    return game.stats;
  }

  function recordTileArrivalStat(tileId) {
    if (!game) return;
    const stats = ensureStats();
    if (stats) TycoonStats.recordTileArrival(stats, tileId);
  }

  function recordJailStat(player) {
    if (!game || !player) return;
    const stats = ensureStats();
    if (stats) TycoonStats.recordJailEntry(stats, player.id);
  }

  function captureStatsHistory() {
    if (!game || !Array.isArray(game.players) || !game.players.length) return;
    if (online.applyingRemote) return;
    const stats = ensureStats();
    if (!stats) return;
    TycoonStats.appendHistory(stats, {
      round: Math.max(1, Math.floor(Number(game.round) || 1)),
      values: currentNetWorthValues(),
    });
  }

  function renderDice(values = [1, 1], rolling = false) {
    [dom.die1, dom.die2].forEach((die, index) => {
      if (!die) return;
      die.dataset.value = String(values[index] || 1);
      die.classList.toggle("rolling", rolling);
      die.innerHTML = Array.from({ length: 9 }, () => '<span class="die-dot"></span>').join("");
    });
    const total = values.reduce((sum, value) => sum + Number(value || 0), 0);
    if (dom.diceTotal) dom.diceTotal.textContent = String(total);
    if (dom.diceStage) dom.diceStage.classList.toggle("rolling", rolling);
    if (dom.dicePair) dom.dicePair.setAttribute("aria-label", `骰子点数 ${values[0]} 和 ${values[1]}，合计 ${total}`);
  }

  function tileCoordinates(index) {
    // RichUp Classic 的棋盘方向：起点在左上角，顺时针沿上边向右前进。
    if (index <= 10) return { row: 1, col: 1 + index, edge: "top" };
    if (index <= 19) return { row: 1 + (index - 10), col: 11, edge: "right" };
    if (index === 20) return { row: 11, col: 11, edge: "bottom" };
    if (index <= 29) return { row: 11, col: 11 - (index - 20), edge: "bottom" };
    if (index === 30) return { row: 11, col: 1, edge: "left" };
    return { row: 11 - (index - 30), col: 1, edge: "left" };
  }

  function renderBoard() {
    dom.board.querySelectorAll(".tile").forEach((tile) => tile.remove());
    const fragment = document.createDocumentFragment();

    BOARD.forEach((tile) => {
      const coordinate = tileCoordinates(tile.id);
      const prop = ownableTile(tile) && game ? getProperty(tile.id) : null;
      const owner = prop ? playerById(prop.owner) : null;
      const isCorner = [0, 10, 20, 30].includes(tile.id);
      const isCard = ["fund", "card", "tax", "start", "jail", "parking", "gotojail"].includes(tile.type);
      const node = document.createElement("div");
      const classes = ["tile"];

      if (isCorner) classes.push("corner");
      if (isCard) classes.push(`special-${tile.type}`);
      if (tile.type === "property") classes.push("country-tile");
      if (ownableTile(tile)) classes.push("ownable");
      if (prop?.mortgaged) classes.push("mortgaged");
      if (owner) classes.push("owned");

      node.className = classes.join(" ");
      node.dataset.tileId = String(tile.id);
      node.dataset.edge = coordinate.edge;
      node.style.gridRow = String(coordinate.row);
      node.style.gridColumn = String(coordinate.col);
      node.style.setProperty("--tile-color", tileColor(tile));
      if (owner) {
        const ownerColor = playerColor(owner);
        node.style.setProperty("--owner-color", ownerColor);
        node.style.setProperty("--owner-wash", colorWithAlpha(ownerColor, 0.64));
        node.style.setProperty("--owner-wash-hover", colorWithAlpha(ownerColor, 0.78));
        node.style.setProperty("--owner-border", colorWithAlpha(ownerColor, 0.96));
      }
      const displayName = `${tileLabel(tile)}${tile.nameEn ? ` (${tile.nameEn})` : ""}`;
      node.title =
        owner
          ? `${displayName} · 所有者：${owner.name} · 租金 ${money(calculateRent(tile, owner.id, game?.lastRoll?.total || 7))}`
          : displayName;

      let html = "";
      if (tile.country) {
        const country = COUNTRIES[tile.country];
        html += `<div class="property-band" style="--band:${safeColor(country.color, "#66776f")};--band-ink:${safeColor(country.textColor, "#ffffff")}" data-code="${escapeHtml(country.code)}" data-label="${escapeHtml(country.shortName || country.name)}"></div>`;
      }

      if (isCorner) {
        html += `
          <div class="tile-content">
            <div class="tile-icon" style="--tile-color:${safeColor(tile.color, "#66776f")}">${icon(tile.icon)}</div>
            <div class="tile-name">${escapeHtml(tile.name)}</div>
            <div class="corner-sub">${escapeHtml(tile.subtitle || "")}</div>
          </div>`;
      } else if (isCard) {
        const specialSub = tile.type === "tax"
          ? (Number.isFinite(Number(tile.taxPercentage)) ? `${tile.taxPercentage}%` : money(tile.amount))
          : "";
        html += `
          <div class="tile-content tile-special">
            <div class="tile-icon" style="--tile-color:${safeColor(tile.color, "#66776f")}">${icon(tile.icon)}</div>
            <div class="tile-name">${escapeHtml(tile.name)}</div>
            ${specialSub ? `<div class="tile-price">${escapeHtml(specialSub)}</div>` : ""}
          </div>`;
      } else if (tile.type === "property") {
        html += `
          <div class="tile-content">
            <div class="tile-name">${escapeHtml(tile.name)}</div>
            <div class="tile-price">${money(tile.price)}</div>
          </div>`;
      } else {
        html += `
          <div class="tile-content">
            <div class="tile-icon" style="--tile-color:${safeColor(tile.color, "#66776f")}">${icon(tile.icon)}</div>
            <div class="tile-name">${escapeHtml(tile.name)}</div>
            <div class="tile-price">${money(tile.price)}</div>
          </div>`;
      }

      if (owner) {
        html += `<span class="tile-owner-flag" style="--owner-color:${playerColor(owner)}" title="所有者：${escapeHtml(owner.name)}">${escapeHtml(playerInitials(owner.name))}</span>`;
      }
      if (prop?.houses > 0) {
        const count = prop.houses === 5 ? 1 : prop.houses;
        html += `<div class="tile-buildings">${Array.from(
          { length: count },
          () => `<span class="building-dot${prop.houses === 5 ? " hotel" : ""}"></span>`,
        ).join("")}</div>`;
      }

      node.innerHTML = html;
      fragment.appendChild(node);
    });

    dom.board.insertBefore(fragment, dom.tokensLayer);
  }

  const TOKEN_VISIBLE_PER_TILE = 2;
  const tokenPileNames = new Map();
  let tokenPilePopover = null;

  function hideTokenPilePopover() {
    if (!tokenPilePopover) return;
    tokenPilePopover.remove();
    tokenPilePopover = null;
    document.querySelectorAll(".token-pile[aria-expanded='true']").forEach((badge) => {
      badge.setAttribute("aria-expanded", "false");
    });
  }

  function toggleTokenPilePopover(tileId, badge) {
    const alreadyOpen = tokenPilePopover?.dataset.tileId === String(tileId);
    hideTokenPilePopover();
    if (alreadyOpen) return;
    const names = tokenPileNames.get(tileId) || [];
    const popover = document.createElement("div");
    popover.className = "token-pile-popover";
    popover.dataset.tileId = String(tileId);
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "此格玩家名单");
    popover.innerHTML = `<strong>此格玩家（${names.length}）</strong><ul>${names
      .map((name) => `<li>${escapeHtml(name)}</li>`)
      .join("")}</ul>`;
    document.body.appendChild(popover);
    const rect = badge.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - 208, rect.left));
    const top = rect.bottom + 6 + 160 > window.innerHeight ? Math.max(8, rect.top - 166) : rect.bottom + 6;
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    tokenPilePopover = popover;
    badge.setAttribute("aria-expanded", "true");
  }

  function positionTokens() {
    hideTokenPilePopover();
    tokenPileNames.clear();
    dom.tokensLayer.querySelectorAll(".token-pile").forEach((node) => node.remove());
    if (!game) {
      dom.tokensLayer.innerHTML = "";
      return;
    }
    // 清理已不在当前 game.players 中的旧棋子（踢人/重开/远端快照移除玩家后不残留幽灵 token）。
    const activeTokenIds = new Set(game.players.map((player) => String(player.id)));
    dom.tokensLayer.querySelectorAll(".player-token").forEach((token) => {
      if (!activeTokenIds.has(String(token.dataset.playerToken))) token.remove();
    });
    const boardRect = dom.board.getBoundingClientRect();
    const playersByTile = new Map();
    game.players.forEach((player) => {
      if (playersByTile.has(player.id)) return;
      if (!playersByTile.has(player.pos)) playersByTile.set(player.pos, []);
      playersByTile.get(player.pos).push(player);
    });
    // 同一格内优先展示未破产玩家，其余按 id 排序；超过 2 人时整格只显示一个总数聚合徽章。
    playersByTile.forEach((pile) => {
      pile.sort((a, b) => Number(a.bankrupt) - Number(b.bankrupt) || a.id - b.id);
    });

    game.players.forEach((player) => {
      let token = dom.tokensLayer.querySelector(`[data-player-token="${player.id}"]`);
      if (!token) {
        token = document.createElement("div");
        token.className = "player-token";
        token.dataset.playerToken = String(player.id);
        dom.tokensLayer.appendChild(token);
      }
      token.style.setProperty("--token-color", playerColor(player));
      token.textContent = playerInitials(player.name);
      token.dataset.tileId = String(player.pos);
      token.title = player.name;
      token.setAttribute("aria-label", `${player.name} 位于 ${tileLabel(tileById(player.pos))}`);
      token.classList.toggle("current", currentPlayer()?.id === player.id);
      token.classList.toggle("bankrupt", player.bankrupt);
      const previousPosition = online.lastPositions.get(player.id);
      if (previousPosition !== undefined && previousPosition !== player.pos && !player.bankrupt) {
        token.classList.remove("hopping");
        void token.offsetWidth;
        token.classList.add("hopping");
      }
      online.lastPositions.set(player.id, player.pos);

      const tile = dom.board.querySelector(`.tile[data-tile-id="${player.pos}"]`);
      const pile = playersByTile.get(player.pos) || [player];
      const index = pile.findIndex((item) => item.id === player.id);
      // 1-2 人正常显示（单枚/两枚）；超过 2 人整格只保留一个 .token-pile 总数徽章，不再叠加棋子。
      const aggregated = pile.length > TOKEN_VISIBLE_PER_TILE;
      token.hidden = aggregated;
      if (aggregated || !tile) return;
      const tileRect = tile.getBoundingClientRect();
      const offsets = [
        [0, 0],
        [-9, -7],
        [9, -7],
        [-9, 7],
        [9, 7],
        [0, -12],
        [0, 12],
        [-15, 0],
        [15, 0],
      ];
      const [offsetX, offsetY] = offsets[index] || [0, 0];
      const centerX = tileRect.left - boardRect.left + tileRect.width / 2 + offsetX;
      const centerY = tileRect.top - boardRect.top + tileRect.height / 2 + offsetY;
      token.style.left = `${centerX}px`;
      token.style.top = `${centerY}px`;
    });

    // 聚合徽章：文本=总人数，悬停 title / 回车或点击弹出完整名单。
    playersByTile.forEach((pile, tileId) => {
      if (pile.length <= TOKEN_VISIBLE_PER_TILE) return;
      const tile = dom.board.querySelector(`.tile[data-tile-id="${tileId}"]`);
      if (!tile) return;
      const tileRect = tile.getBoundingClientRect();
      const names = pile.map((player) => player.name);
      const count = String(pile.length);
      tokenPileNames.set(tileId, names);
      const badge = document.createElement("button");
      badge.type = "button";
      badge.className = "token-pile";
      badge.dataset.tileId = String(tileId);
      badge.dataset.count = count;
      badge.textContent = count;
      badge.title = `${count} 位玩家在此格：${names.join("、")}`;
      badge.setAttribute("aria-label", `${count} 位玩家在此格：${names.join("、")}。点击或按回车查看名单`);
      badge.setAttribute("aria-haspopup", "dialog");
      badge.setAttribute("aria-expanded", "false");
      badge.style.cssText =
        "position:absolute;z-index:5;transform:translate(-50%,-50%);min-width:20px;height:18px;padding:0 5px;display:inline-flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.75);border-radius:999px;background:#1c132b;color:#fff;font-size:10px;font-weight:800;line-height:1;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.35);";
      // 聚合徽章放在该格正常棋子所在的安全通道上（复用 .player-token 的各边 CSS 边距），
      // 避免像固定右上角那样压住地名 / 价格 / 色带。
      const laneToken =
        pile
          .map((player) => dom.tokensLayer.querySelector(`[data-player-token="${player.id}"]`))
          .find((token) => token && !token.classList.contains("hopping")) ||
        dom.tokensLayer.querySelector(`[data-player-token="${pile[0].id}"]`);
      const laneStyle = laneToken ? getComputedStyle(laneToken) : null;
      const laneX = laneStyle ? parseFloat(laneStyle.marginLeft) || 0 : 22;
      const laneY = laneStyle ? parseFloat(laneStyle.marginTop) || 0 : 0;
      const tokenWidth = laneStyle ? parseFloat(laneStyle.width) || 0 : 0;
      const baseX = tileRect.left - boardRect.left + tileRect.width / 2 + laneX;
      badge.style.left = `${baseX}px`;
      badge.style.top = `${tileRect.top - boardRect.top + tileRect.height / 2 + laneY}px`;
      badge.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleTokenPilePopover(tileId, badge);
      });
      dom.tokensLayer.appendChild(badge);
      // 同一条通道内，数字徽章比棋子略宽：让它的内侧边缘与棋子对齐，避免多出的那一点压到旁边的地名。
      if (laneX > 0 && tokenWidth > 0) {
        const badgeWidth = badge.getBoundingClientRect().width || 0;
        if (badgeWidth > tokenWidth) badge.style.left = `${baseX + (badgeWidth - tokenWidth) / 2}px`;
      }
    });
  }

  function renderCurrentPanel() {
    if (!game) {
      dom.currentPlayerName.textContent = "准备开局";
      dom.currentCash.textContent = money(START_CASH);
      dom.currentToken.textContent = "?";
      dom.currentToken.style.removeProperty("--token-color");
      dom.currentPosition.textContent = "起点";
      dom.currentStatus.textContent = "创建或加入房间，开始对局";
      dom.activeStartCash.textContent = money(DEFAULT_GAME_SETTINGS.startCash);
      dom.activeJailRent.textContent = "监狱收租";
      dom.vacationPotBadge.hidden = true;
      dom.centerPlayerName.textContent = "等待开局";
      dom.roundLabel.textContent = "等待开局";
      dom.board.classList.remove("your-turn");
      return;
    }

    const player = currentPlayer();
    const tile = tileById(player.pos);
    const status = getPlayerStatus(player);
    const mine = isMyTurn();
    const settings = gameSettings();
    dom.currentPlayerName.textContent = player.name;
    dom.currentCash.textContent = money(player.cash);
    dom.currentToken.textContent = playerInitials(player.name);
    dom.currentToken.style.setProperty("--token-color", playerColor(player));
    dom.currentPosition.textContent = tileLabel(tile);
    dom.activeStartCash.textContent = money(settings.startCash);
    dom.activeJailRent.textContent = settings.jailCollectRent ? "监狱收租" : "监狱停租";
    dom.vacationPotBadge.hidden = !settings.vacationCash;
    dom.activeVacationPot.textContent = money(game.vacationPot || 0);
    dom.currentStatus.textContent = mine
      ? status
      : online.active
        ? `等待 ${player.name} 完成本回合`
        : status;
    dom.centerPlayerName.textContent = player.name;
    dom.roundLabel.textContent = `第 ${game.round} 回合`;
    dom.board.classList.toggle("your-turn", mine && online.active && game.phase !== "gameover");
  }

  function getPlayerStatus(player) {
    if (player.bankrupt) return "已破产出局";
    if (player.inJail) return `在监狱中 · 已关 ${player.jailTurns} / 3 回合`;
    if (game.phase === "roll") {
      return game.doubles > 0 && game.lastRoll?.isDouble ? "掷出对子，可再行动一次" : "掷骰子开始本回合";
    }
    if (game.phase === "end") return "本回合行动结束，可先管理资产或交易";
    if (game.phase === "action") return "正在处理当前落点";
    if (game.phase === "auction") return "产业正在拍卖中";
    if (game.phase === "gameover") return "本局已经结束";
    return "";
  }

  function renderPlayers() {
    if (!game) {
      dom.playerCount.textContent = "0 / 8";
      dom.playersList.innerHTML = `
        <div class="empty-state">
          ${icon("users")}
          <p>还没有玩家入场</p>
        </div>`;
      return;
    }

    dom.playerCount.textContent = `${game.players.length} / 8`;
    dom.playersList.innerHTML = game.players
      .map((player) => {
        const assets = ownedTiles(player.id);
        const active = currentPlayer()?.id === player.id && !player.bankrupt;
        const status = player.bankrupt
          ? "已破产"
          : `${assets.length} 处资产${player.inJail ? " · 在监狱" : ""}`;
        return `
          <div class="player-row${active ? " active" : ""}${player.bankrupt ? " bankrupt" : ""}" style="--player-color:${playerColor(player)}">
            <div class="player-avatar" style="--player-color:${playerColor(player)}">
              ${escapeHtml(playerInitials(player.name))}
              ${player.inJail ? '<span class="jail-dot">锁</span>' : ""}
            </div>
            <div class="player-info">
              <strong>${escapeHtml(player.name)}${player.isBot ? '<span class="player-bot-tag">机器人</span>' : ""}</strong>
              <span>${escapeHtml(status)}</span>
              <small class="player-net-worth">净资产 ${money(netWorth(player.id))}</small>
            </div>
            <div class="player-money">${money(player.cash)}</div>
          </div>`;
      })
      .join("");
  }

  function renderLog() {
    if (!game || !game.logs.length) {
      dom.gameLog.innerHTML = '<div class="empty-log">开局后，买地、收租和特殊事件都会记录在这里。</div>';
      return;
    }
    dom.gameLog.innerHTML = game.logs
      .slice(-36)
      .reverse()
      .map(
        (entry) => `
          <div class="log-entry">
            <span class="log-time">${escapeHtml(entry.time)}</span>
            <span class="log-copy">${escapeHtml(entry.text)}</span>
          </div>`,
      )
      .join("");
  }

  function renderControls() {
    if (!game) {
      dom.rollBtn.disabled = true;
      dom.endTurnBtn.disabled = true;
      dom.assetsBtn.disabled = true;
      dom.tradeBtn.disabled = true;
      dom.turnConsole.classList.remove("has-hint");
      dom.turnConsole.classList.remove("ready-to-end");
      dom.endTurnBtn.classList.remove("is-ready");
      dom.consoleHint.textContent = "创建房间并邀请 2—8 位朋友";
      return;
    }

    const player = currentPlayer();
    const mine = isMyTurn();
    const canAct =
      !busy &&
      !pendingDebt &&
      !player.bankrupt &&
      !["gameover", "auction"].includes(game.phase) &&
      mine;
    const rollLabel = dom.rollBtn.querySelector("span");
    const rollIcon = dom.rollBtn.querySelector("[data-lucide]");
    rollLabel.textContent = player.inJail ? "尝试出狱" : "掷骰子";
    if (rollIcon) rollIcon.setAttribute("data-lucide", player.inJail ? "key-round" : "dices");
    dom.rollBtn.disabled = !canAct || game.phase !== "roll";
    dom.endTurnBtn.disabled = !canAct || game.phase !== "end";
    dom.endTurnBtn.classList.toggle("is-ready", canAct && game.phase === "end");
    dom.turnConsole.classList.toggle("ready-to-end", canAct && game.phase === "end");
    const endTurnLabel = dom.endTurnBtn.querySelector("span");
    if (endTurnLabel) endTurnLabel.textContent = game.phase === "end" ? "确认结束回合" : "结束回合";
    dom.assetsBtn.disabled = !canAct;
    dom.tradeBtn.disabled = !canAct || alivePlayers().length < 2;
    dom.bailBtn.hidden = !player.inJail || !canAct || game.phase !== "roll";
    dom.bailBtn.disabled = player.cash < JAIL_BAIL;
    dom.bailBtn.innerHTML = `${icon("key-round")} 支付保释金 ${money(JAIL_BAIL)}`;
    if (dom.pardonBtn) {
      const pardonCount = Math.max(0, Number(player.pardonCards) || 0);
      dom.pardonBtn.hidden = !player.inJail || !canAct || game.phase !== "roll" || pardonCount <= 0;
      dom.pardonBtn.disabled = !canAct || pardonCount <= 0;
      dom.pardonBtn.innerHTML = `${icon("key-round")} 使用免罪卡${pardonCount > 0 ? ` (${pardonCount})` : ""}`;
    }

    let hint = "";
    if (!mine && online.active) {
      hint = `等待 ${player.name} 行动，轮到你时会自动解锁操作。`;
    } else if (game.phase === "roll") {
      hint = player.inJail
        ? `掷出对子即可出狱；也可以先支付 ${money(JAIL_BAIL)} 保释。`
        : game.doubles > 0 && game.lastRoll?.isDouble
          ? "对子奖励：本回合再掷一次。"
          : "掷两颗骰子，移动你的棋子。";
    } else if (game.phase === "end") {
      hint = "操作已就绪，确认后把行动权交给下一位玩家。";
    } else if (game.phase === "action") {
      hint = "请先完成当前落点操作。";
    } else if (game.phase === "gameover") {
      hint = "本局已经结束。";
    }
    dom.turnConsole.classList.toggle("has-hint", Boolean(hint));
    dom.consoleHint.textContent = hint;
  }

  function renderTurnIndicator() {
    const existing = document.getElementById("turnBanner");
    if (!online.active || !game || ["gameover", "auction"].includes(game.phase)) {
      existing?.remove();
      online.lastTurnKey = null;
      return;
    }
    const player = currentPlayer();
    const mine = isMyTurn();
    const key = `${game.round}-${game.currentPlayerIndex}-${mine}`;
    if (existing?.dataset.turnKey === key) return;
    existing?.remove();
    const banner = document.createElement("div");
    banner.id = "turnBanner";
    banner.className = "waiting-turn-banner";
    banner.dataset.turnKey = key;
    banner.innerHTML = mine
      ? `${icon("sparkles")}<span>轮到你了，掷骰子开始行动</span>`
      : `${icon("hourglass")}<span>等待 ${escapeHtml(player.name)} 行动</span>`;
    dom.board.appendChild(banner);
    online.lastTurnKey = key;
    if (mine) {
      window.setTimeout(() => {
        if (banner.dataset.turnKey === key) banner.remove();
      }, 2600);
    }
    refreshIcons();
  }

  function setEffect(type, data = {}) {
    if (!game) return;
    game.effect = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type,
      ...data,
    };
  }

  function tileCenterRelative(tileId) {
    const tileNode = dom.board.querySelector(`.tile[data-tile-id="${tileId}"]`);
    if (!tileNode) return { x: 0, y: 0 };
    return {
      x: tileNode.offsetLeft + tileNode.offsetWidth / 2,
      y: tileNode.offsetTop + tileNode.offsetHeight / 2,
    };
  }

  function pulseTile(tileId) {
    const tileNode = dom.board.querySelector(`.tile[data-tile-id="${tileId}"]`);
    if (!tileNode) return;
    tileNode.classList.remove("landed");
    void tileNode.offsetWidth;
    tileNode.classList.add("landed");
    window.setTimeout(() => tileNode.classList.remove("landed"), 800);
  }

  function spawnMoneyEffect(tileId, amount, positive = false) {
    const center = tileCenterRelative(tileId);
    const node = document.createElement("div");
    node.className = `money-float${positive ? " positive" : " negative"}`;
    node.style.left = `${center.x}px`;
    node.style.top = `${center.y}px`;
    node.innerHTML = `${icon(positive ? "plus" : "minus")} ${positive ? "+" : "-"}${money(Math.abs(amount))}`;
    dom.effectsLayer.appendChild(node);
    refreshIcons();
    window.setTimeout(() => node.remove(), 1750);
  }

  function spawnSparkBurst(tileId, color = "#d6ac57") {
    const center = tileCenterRelative(tileId);
    const particles = Array.from({ length: 14 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 14 + Math.random() * 0.3;
      const distance = 24 + Math.random() * 34;
      const node = document.createElement("span");
      node.className = "spark-particle";
      node.style.left = `${center.x}px`;
      node.style.top = `${center.y}px`;
      node.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
      node.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
      node.style.setProperty("--particle-color", index % 3 === 0 ? "#ffffff" : color);
      node.style.animationDelay = `${Math.random() * 90}ms`;
      dom.effectsLayer.appendChild(node);
      return node;
    });
    window.setTimeout(() => particles.forEach((node) => node.remove()), 1100);
  }

  function playLatestEffect() {
    const effect = game?.effect;
    if (!effect?.id || effect.id === online.lastEffectId) return;
    online.lastEffectId = effect.id;
    window.requestAnimationFrame(() => {
      if (effect.type === "land") {
        pulseTile(effect.tileId);
      }
      if (effect.type === "purchase") {
        playSound("buy");
        pulseTile(effect.tileId);
        spawnSparkBurst(effect.tileId, safeColor(effect.color, "#d6ac57"));
        spawnMoneyEffect(effect.tileId, effect.amount || 0);
      }
      if (effect.type === "rent") {
        playSound("rent");
        pulseTile(effect.tileId);
        spawnMoneyEffect(effect.tileId, effect.amount || 0);
      }
      if (effect.type === "building") {
        playSound("build");
        pulseTile(effect.tileId);
        spawnSparkBurst(effect.tileId, "#f2c34d");
      }
      if (effect.type === "vacation") {
        playSound("rent");
        pulseTile(effect.tileId);
        spawnMoneyEffect(effect.tileId, effect.amount || 0, true);
      }
    });
  }

  // 终局后顶栏“本局统计”入口：关闭终局统计弹窗后仍可随时再次打开（断线重连/刷新自动再次展示）。
  function updateStatsEntry() {
    if (!dom.statsBtn) return;
    const visible = Boolean(game && game.phase === "gameover");
    dom.statsBtn.hidden = !visible;
    dom.statsBtn.disabled = !visible;
    if (dom.statsBtn.classList) dom.statsBtn.classList.toggle("is-ready", visible);
  }

  function renderAll() {
    renderBoard();
    renderCurrentPanel();
    renderPlayers();
    renderLog();
    renderControls();
    updateStatsEntry();
    renderTurnIndicator();
    renderSessionChip();
    updateHostControls();
    updateCloudNotice();
    renderAuction();
    refreshIcons();
    window.requestAnimationFrame(() => {
      positionTokens();
      playLatestEffect();
    });
    scheduleBotStep(450);
  }

  function renderSessionChip() {
    if (!online.active || !online.room) {
      dom.sessionChip.hidden = true;
      return;
    }
    const me = online.room.players.find((player) => player.id === online.playerId);
    if (!me) {
      dom.sessionChip.hidden = true;
      return;
    }
    dom.sessionChip.hidden = false;
    dom.sessionAvatar.textContent = playerInitials(me.name);
    dom.sessionAvatar.style.setProperty("--session-color", playerColor(me));
    dom.sessionName.textContent = me.name;
    dom.sessionRoom.textContent = `房间 ${online.room.code}`;
  }

  function addLog(text) {
    if (!game) return;
    const now = new Date();
    const time = now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
    game.logs.push({ time, text });
    if (game.logs.length > 100) game.logs = game.logs.slice(-100);
  }

  function saveGame(options = {}) {
    if (!game) return;
    try {
      // 每个本地版本单调递增；服务端/云端房主只接受当前代次内更高的 revision。
      game.revision = Math.max(0, Math.floor(Number(game.revision) || 0)) + 1;
      // 深拷贝后发送/落盘：避免传输层（如云端 currentGame）与本地 game 共享 players/properties 等引用。
      const snapshot = cloneSerializable({
        ...game,
        savedAt: Date.now(),
      });
      localStorage.setItem(online.active ? `${SAVE_KEY}-${online.room?.code || "room"}` : SAVE_KEY, JSON.stringify(snapshot));
      savedGame = snapshot;
      if (online.active && !online.applyingRemote && options.sync !== false) {
        window.OnlineClient.send({
          type: "sync_game",
          game: snapshot,
          epoch: snapshot.epoch,
          revision: snapshot.revision,
        });
      }
    } catch (error) {
      console.warn("Unable to save game", error);
    }
  }

  function loadExistingGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.players) || !parsed.players.length) return null;
      if (!parsed.properties || !Array.isArray(parsed.logs)) return null;
      parsed.settings = normalizeGameSettings(parsed.settings);
      parsed.vacationPot = Math.max(0, Number(parsed.vacationPot) || 0);
      parsed.players.forEach((player) => {
        if (player.inJail) player.pos = jailTileId();
      });
      // 旧存档/离线存档中的 stats 同样按白名单清洗；缺失时按当前净资产合成起点采样。
      parsed.stats = TycoonStats.sanitizeStats(parsed.stats, parsed.players, {
        round: parsed.round,
        values: TycoonStats.estimateNetWorthValues(parsed.players, parsed.properties, BOARD),
      });
      return parsed;
    } catch (error) {
      console.warn("Unable to load saved game", error);
      return null;
    }
  }

  function createGame(names, playerIds = null, settingsValue = DEFAULT_GAME_SETTINGS) {
    const settings = normalizeGameSettings(settingsValue);
    const roomPlayers = online.room?.players || [];
    const roomBots = new Set(
      roomPlayers.filter((player) => player.isBot).map((player) => player.id),
    );
    const players = names.slice(0, 8).map((name, index) => {
      const id = Array.isArray(playerIds) && Number.isInteger(playerIds[index]) ? playerIds[index] : index;
      const roomPlayer = roomPlayers.find((player) => player.id === id);
      return {
        id,
        name: String(name || DEFAULT_NAMES[index]).trim() || DEFAULT_NAMES[index],
        color: paletteColor(roomPlayer?.color) || COLORS[(Array.isArray(playerIds) ? playerIds[index] : index) % COLORS.length],
        cash: settings.startCash,
        pos: 0,
        inJail: false,
        jailTurns: 0,
        bankrupt: false,
        pardonCards: 0,
        isBot: online.active && roomBots.has(id),
      };
    });
    const properties = {};
    BOARD.filter(ownableTile).forEach((tile) => {
      properties[tile.id] = { owner: null, houses: 0, mortgaged: false };
    });
    game = {
      version: 1,
      epoch: Math.max(0, Math.floor(Number(online.room?.gameEpoch) || 0)),
      revision: 0,
      players,
      round: 1,
      phase: "roll",
      doubles: 0,
      lastRoll: null,
      properties,
      settings,
      vacationPot: 0,
      logs: [],
      winnerId: null,
      // 新局/重开一律重建 stats：起点、40 格落点计数、每位玩家入狱次数与开局资产采样全部归零。
      stats: TycoonStats.createStats(players, { round: 1 }),
      createdAt: Date.now(),
      currentPlayerIndex:
        settings.randomFirstPlayer && players.length > 1
          ? Math.floor(Math.random() * players.length)
          : 0,
    };
    pendingDebt = null;
    busy = false;
    addLog(`游戏开始：${players.map((player) => player.name).join("、")} 进入棋盘。`);
    addLog(
      `每位玩家初始资金 ${money(settings.startCash)}；${
        settings.jailCollectRent ? "坐牢期间仍可收租" : "坐牢期间暂停收租"
      }。`,
    );
    saveGame();
    renderAll();
  }

  function updateBodyLock() {
    const anyOpen = document.querySelector(".modal-backdrop.show");
    document.body.style.overflow = anyOpen ? "hidden" : "";
  }

  function showModal(backdrop, card) {
    backdrop.classList.add("show");
    if (card) {
      card.classList.remove("shake");
      void card.offsetWidth;
    }
    updateBodyLock();
  }

  function hideModal(backdrop) {
    backdrop.classList.remove("show");
    updateBodyLock();
  }

  const FOCUSABLE_SELECTOR =
    'button:not([disabled]):not([hidden]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function focusFirstIn(container) {
    if (!container) return false;
    const candidates = container.querySelectorAll(FOCUSABLE_SELECTOR);
    for (const node of candidates) {
      if (node.hidden || node.offsetParent === null) continue;
      try {
        node.focus({ preventScroll: true });
      } catch {
        node.focus();
      }
      return true;
    }
    return false;
  }

  function rememberFocusBeforeModal() {
    if (document.querySelector(".modal-backdrop.show")) return;
    lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  function topmostOpenModal() {
    const open = [...document.querySelectorAll(".modal-backdrop.show")];
    return open.length ? open[open.length - 1] : null;
  }

  function restoreFocusAfterModalClose() {
    const open = topmostOpenModal();
    if (open) {
      // 还有其它弹窗（例如房主菜单叠在通用弹窗之上）时，把焦点放到剩余最上层弹窗内。
      if (!focusFirstIn(open)) {
        const card = open.querySelector(".modal") || open;
        try {
          card.focus({ preventScroll: true });
        } catch {
          // Ignore focus failures.
        }
      }
      return;
    }
    if (lastFocusedElement && document.contains(lastFocusedElement)) {
      try {
        lastFocusedElement.focus({ preventScroll: true });
      } catch {
        // Ignore focus failures.
      }
    }
    lastFocusedElement = null;
  }

  function trapModalFocus(event) {
    const modal = topmostOpenModal();
    if (!modal) return;
    const focusables = [...modal.querySelectorAll(FOCUSABLE_SELECTOR)].filter(
      (node) => !node.hidden && node.offsetParent !== null,
    );
    if (!focusables.length) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (!modal.contains(active)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function showGeneric(html, options = {}) {
    const wasOpen = dom.genericModal.classList.contains("show");
    if (!wasOpen) rememberFocusBeforeModal();
    currentModalOptions = {
      onClose: options.onClose || null,
      dismissible: options.dismissible !== false,
      cardClass: options.cardClass || "",
    };
    dom.genericModalContent.innerHTML = html;
    dom.genericModalCard.className = `modal generic-modal ${options.cardClass || ""}`.trim();
    dom.genericModal.dataset.mode = options.mode || "";
    dom.genericCloseBtn.hidden = options.dismissible === false;
    // 让 aria-labelledby 始终指向本次渲染的真实标题（index.html 中的 genericTitle 常常不存在）。
    const titleNode = dom.genericModalContent.querySelector(".modal-title, h2, h3");
    if (titleNode) {
      if (!titleNode.id) titleNode.id = "genericTitle";
      dom.genericModal.setAttribute("aria-labelledby", titleNode.id);
      dom.genericModal.removeAttribute("aria-label");
    } else {
      dom.genericModal.removeAttribute("aria-labelledby");
      dom.genericModal.setAttribute("aria-label", "游戏对话框");
    }
    showModal(dom.genericModal, dom.genericModalCard);
    // 新弹窗内容注入后统一回到顶部，避免沿用上一个弹窗（如资产/规则）的滚动位置。
    dom.genericModalContent.scrollTop = 0;
    dom.genericModalCard.scrollTop = 0;
    dom.genericModal.scrollTop = 0;
    const modalScrollBody = dom.genericModalCard.querySelector(".modal-scroll, .modal-body");
    if (modalScrollBody) modalScrollBody.scrollTop = 0;
    syncHostModalEntry();
    refreshIcons();
    focusFirstIn(dom.genericModalContent);
  }

  function hideGeneric() {
    currentModalOptions = null;
    dom.genericModal.dataset.mode = "";
    hideModal(dom.genericModal);
    syncHostModalEntry();
    restoreFocusAfterModalClose();
  }

  function dismissGeneric() {
    const options = currentModalOptions;
    if (!options || !options.dismissible) return;
    const callback = options.onClose;
    hideGeneric();
    if (callback) callback();
  }

  function bind(id, event, handler) {
    const node = document.getElementById(id);
    if (node) node.addEventListener(event, handler);
    return node;
  }

  function randomDie() {
    return Math.floor(Math.random() * 6) + 1;
  }

  async function animateDice(d1, d2) {
    playSound("dice");
    renderDice([randomDie(), randomDie()], true);
    await delay(340);
    renderDice([d1, d2], true);
    await delay(150);
    renderDice([d1, d2], false);
  }

  function setBusy(value) {
    busy = value;
    renderControls();
  }

  async function handleRollClick() {
    if (!game || busy || pendingDebt || game.phase !== "roll") return;
    const player = currentPlayer();
    if (player.bankrupt) return;
    if (player.inJail) {
      await rollFromJail(player);
      return;
    }
    await performNormalRoll(player);
  }

  async function performNormalRoll(player) {
    const roundGame = game;
    setBusy(true);
    game.phase = "action";
    renderCurrentPanel();
    const d1 = randomDie();
    const d2 = randomDie();
    const total = d1 + d2;
    const isDouble = d1 === d2;
    game.lastRoll = { d1, d2, total, isDouble };
    game.doubles = isDouble ? game.doubles + 1 : 0;
    addLog(`${player.name} 掷出 ${d1} + ${d2} = ${total}${isDouble ? "，对子！" : "。"}`);
    saveGame();
    await animateDice(d1, d2);
    if (game !== roundGame || playerById(player.id) !== player) return;

    if (game.doubles >= 3) {
      addLog(`${player.name} 连续三次掷出对子，被送往监狱。`);
      sendToJail(player);
      game.phase = "end";
      game.doubles = 0;
      setBusy(false);
      saveGame();
      renderAll();
      showToast("连续三个对子，直接入狱。", "shield-alert");
      return;
    }

    const moved = await movePlayerBy(player, total);
    if (!moved || game !== roundGame) return;
    const resolution = await resolveLanding(player, tileById(player.pos), total);
    if (game !== roundGame) return;
    if (resolution?.deferred) return;
    finishTurnAfterRoll(player, isDouble);
  }

  async function rollFromJail(player) {
    const roundGame = game;
    setBusy(true);
    game.phase = "action";
    renderCurrentPanel();
    const d1 = randomDie();
    const d2 = randomDie();
    const total = d1 + d2;
    const isDouble = d1 === d2;
    game.lastRoll = { d1, d2, total, isDouble };
    game.doubles = isDouble ? 1 : 0;
    addLog(`${player.name} 在监狱中掷出 ${d1} + ${d2} = ${total}${isDouble ? "，成功掷出对子！" : "。"}`);
    await animateDice(d1, d2);
    if (game !== roundGame || playerById(player.id) !== player) return;

    if (isDouble) {
      player.inJail = false;
      player.jailTurns = 0;
      // 出狱后的这一掷不会带来额外回合，对子计数必须清零，避免跨回合累计成“三连对子”。
      game.doubles = 0;
      addLog(`${player.name} 掷出对子，离开监狱。`);
      const moved = await movePlayerBy(player, total);
      if (!moved || game !== roundGame) return;
      const resolution = await resolveLanding(player, tileById(player.pos), total);
      if (game !== roundGame) return;
      if (resolution?.deferred) return;
      finishTurnAfterRoll(player, false);
      return;
    }

    player.jailTurns += 1;
    if (player.jailTurns >= 3) {
      addLog(`${player.name} 第三次未掷出对子，支付 ${money(JAIL_BAIL)} 保释后离开。`);
      const paid = chargePlayer(player, JAIL_BAIL, null, "第三次入狱保释");
      if (!paid) {
        pendingDebt.afterResolved = () => {
          player.inJail = false;
          player.jailTurns = 0;
          finishTurnAfterRoll(player, false);
        };
        return;
      }
      player.inJail = false;
      player.jailTurns = 0;
      const moved = await movePlayerBy(player, total);
      if (!moved || game !== roundGame) return;
      const resolution = await resolveLanding(player, tileById(player.pos), total);
      if (game !== roundGame) return;
      if (resolution?.deferred) return;
      finishTurnAfterRoll(player, false);
      return;
    }

    addLog(`${player.name} 还需等待，当前已关 ${player.jailTurns} / 3 回合。`);
    game.phase = "end";
    setBusy(false);
    saveGame();
    renderAll();
    showToast("这次没有掷出对子，本回合结束。", "key-round");
  }

  async function movePlayerBy(player, steps) {
    const roundGame = game;
    for (let step = 0; step < steps; step += 1) {
      if (game !== roundGame) return false;
      player.pos = (player.pos + 1) % BOARD.length;
      if (player.pos === 0) {
        const landedOnStart = step === steps - 1;
        const reward = landedOnStart ? GO_LAND_REWARD : GO_SALARY;
        player.cash += reward;
        addLog(`${player.name} ${landedOnStart ? "停在" : "经过"}起点，领取 ${money(reward)}。`);
      }
      renderBoard();
      positionTokens();
      refreshIcons();
      await delay(135);
      if (game !== roundGame) return false;
    }
    // 只统计最终落点；移动过程中的每一小步/经过起点都不计数。
    recordTileArrivalStat(player.pos);
    setEffect("land", { tileId: player.pos, playerId: player.id });
    saveGame();
    return true;
  }

  function setPlayerPosition(player, position, collectGo = false) {
    const wrapped = position < player.pos;
    player.pos = position;
    recordTileArrivalStat(player.pos);
    if (collectGo && (wrapped || position === 0)) {
      const reward = position === 0 ? GO_LAND_REWARD : GO_SALARY;
      player.cash += reward;
      addLog(`${player.name} ${position === 0 ? "停在" : "经过"}起点，领取 ${money(reward)}。`);
    }
    renderAll();
  }

  function sendToJail(player) {
    playSound("jail");
    player.pos = jailTileId();
    player.inJail = true;
    player.jailTurns = 0;
    game.doubles = 0;
    addLog(`${player.name} 被送进监狱。`);
    // 真正被送进监狱：入狱次数 +1，并记录“监狱”格落点 +1；仅路过/探监不会走到这里。
    recordJailStat(player);
    recordTileArrivalStat(player.pos);
  }

  function finishTurnAfterRoll(player, isDouble) {
    if (!game || game.phase === "gameover" || player.bankrupt) {
      setBusy(false);
      saveGame();
      renderAll();
      return;
    }
    if (player.inJail) {
      game.phase = "end";
    } else if (isDouble && game.doubles < 3) {
      game.phase = "roll";
    } else {
      game.phase = "end";
    }
    // 每次掷骰/落点结算结束（含对子再掷、入狱、卡牌/税款结算完成）后采样资产曲线。
    captureStatsHistory();
    setBusy(false);
    saveGame();
    renderAll();
  }

  async function resolveLanding(player, tile, rollTotal) {
    const prop = ownableTile(tile) ? getProperty(tile.id) : null;
    const owner = prop?.owner !== null && prop?.owner !== undefined ? playerById(prop.owner) : null;

    if (tile.type === "property" || tile.type === "transport" || tile.type === "utility") {
      if (!owner) {
        openPurchaseModal(player, tile);
        return { deferred: true };
      }
      if (owner.id === player.id) {
        addLog(`${player.name} 回到自己名下的 ${tileLabel(tile)}。`);
        if (!prop.mortgaged) showToast(`${tileLabel(tile)} 是你的产业，安心停留。`, "landmark");
        return { deferred: false };
      }
      if (prop.mortgaged) {
        addLog(`${tileLabel(tile)} 已抵押，本次无需支付租金。`);
        showToast(`${tileLabel(tile)} 已抵押，无需支付租金。`, "badge-dollar-sign");
        return { deferred: false };
      }
      if (owner.inJail && !gameSettings().jailCollectRent) {
        addLog(`${owner.name} 正在监狱，${tileLabel(tile)} 本回合暂停收租。`);
        showToast(`${owner.name} 在监狱中，本次无需支付租金。`, "shield");
        return { deferred: false };
      }

      const rent = calculateRent(tile, owner.id, rollTotal);
      const paid = chargePlayer(player, rent, owner.id, `${tileLabel(tile)} 租金`);
      if (!paid) {
        pendingDebt.afterResolved = () => finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble));
        return { deferred: true };
      }
      setEffect("rent", { tileId: tile.id, payerId: player.id, ownerId: owner.id, amount: rent });
      addLog(`${player.name} 向 ${owner.name} 支付 ${money(rent)} 租金。`);
      showToast(`支付 ${money(rent)} 给 ${owner.name}。`, "banknote");
      return { deferred: false };
    }

    if (tile.type === "fund") {
      openDrawnCard("fund", player, () => finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble)));
      return { deferred: true };
    }

    if (tile.type === "card") {
      openDrawnCard("card", player, () => finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble)));
      return { deferred: true };
    }

    if (tile.type === "tax") {
      const amount = taxAmountFor(tile, player);
      const reason = tile.taxPercentage
        ? `${tile.name}（当前现金 ${tile.taxPercentage}%）`
        : tile.name;
      addLog(`${player.name} 到达 ${tile.name}，应缴 ${money(amount)}。`);
      const paid = chargePlayer(player, amount, null, reason);
      if (!paid) {
        pendingDebt.afterResolved = () => finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble));
        return { deferred: true };
      }
      showToast(`已缴纳 ${tile.name} ${money(amount)}。`, "receipt");
      return { deferred: false };
    }

    if (tile.type === "gotojail") {
      sendToJail(player);
      showToast("直接前往监狱，本回合结束。", "shield-alert");
      return { deferred: false };
    }

    if (tile.type === "parking") {
      if (gameSettings().vacationCash && game.vacationPot > 0) {
        const amount = game.vacationPot;
        game.vacationPot = 0;
        player.cash += amount;
        addLog(`${player.name} 停在休假格，领取度假金 ${money(amount)}。`);
        showToast(`领取度假金 ${money(amount)}。`, "banknote");
        setEffect("vacation", { tileId: tile.id, playerId: player.id, amount });
        return { deferred: false };
      }
      addLog(`${player.name} 到达休假格，免费休整。`);
      showToast("休假格：本回合无需额外支付。", "coffee");
      return { deferred: false };
    }

    if (tile.type === "jail") {
      addLog(`${player.name} 只是路过监狱，安全探监。`);
      return { deferred: false };
    }

    if (tile.type === "start") {
      showToast(`停在起点，领取 ${money(GO_LAND_REWARD)}。`, "flag");
      return { deferred: false };
    }

    return { deferred: false };
  }

  function taxAmountFor(tile, player) {
    if (tile && Number.isFinite(Number(tile.taxPercentage))) {
      return Math.max(0, Math.round((Number(player?.cash) || 0) * Number(tile.taxPercentage) / 100));
    }
    return Math.max(0, Math.round(Number(tile?.amount) || 0));
  }

  function calculateRent(tile, ownerId, rollTotal) {
    const prop = getProperty(tile.id);
    if (prop.mortgaged) return 0;
    if (tile.type === "transport") {
      const count = transportCount(ownerId);
      return [0, 25, 50, 100, 200][count] || 0;
    }
    if (tile.type === "utility") {
      const count = utilityCount(ownerId);
      const multiplier = count >= 2 ? 10 : 4;
      return Math.max(0, Number(rollTotal) || 7) * multiplier;
    }

    const group = countryTiles(tile.country);
    const ownsWholeCountry = group.every((countryTile) => getProperty(countryTile.id).owner === ownerId);
    const base = tile.rents[Math.min(prop.houses, 5)];
    if (prop.houses === 0 && ownsWholeCountry && gameSettings().rentDouble) return base * 2;
    return base;
  }

  function chargePlayer(payer, amount, creditorId = null, reason = "费用") {
    const value = Math.max(0, Math.round(amount));
    if (value === 0) return true;
    if (payer.cash >= value) {
      payer.cash -= value;
      if (creditorId !== null && creditorId !== undefined) {
        const creditor = playerById(creditorId);
        if (creditor) creditor.cash += value;
      } else if (gameSettings().vacationCash) {
        game.vacationPot = (game.vacationPot || 0) + value;
      }
      return true;
    }

    pendingDebt = {
      payerId: payer.id,
      creditorId,
      amount: value,
      reason,
      afterResolved: null,
    };
    openDebtModal();
    return false;
  }

  function completePurchase(player, tile) {
    if (!game || !player || !tile || player.cash < tile.price || getProperty(tile.id).owner !== null) return;
    player.cash -= tile.price;
    setPropertyOwner(tile.id, player.id);
    setEffect("purchase", {
      tileId: tile.id,
      playerId: player.id,
      amount: tile.price,
      color: tileColor(tile),
    });
    addLog(`${player.name} 以 ${money(tile.price)} 买下 ${tileLabel(tile)}。`);
    showToast(`${player.name} 买下 ${tile.name}。`, "badge-check");
    finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble));
  }

  function openPurchaseModal(player, tile) {
    game.phase = "action";
    if (player.isBot && isBotControlledByMe(player)) {
      // 机器人由房主客户端驱动时不向任何人显示购买弹窗：直接按策略决定并写入对局动态。
      renderAll();
      const price = Number(tile.price) || 0;
      const prop = getProperty(tile.id);
      const completesGroup =
        Boolean(tile.country) &&
        countryTiles(tile.country).every(
          (item) => item.id === tile.id || getProperty(item.id).owner === player.id,
        );
      const reserve = completesGroup ? 20 : 100;
      const shouldBuy =
        prop.owner === null &&
        player.cash >= price &&
        (player.cash - price >= reserve || (price <= 100 && player.cash >= price));
      if (shouldBuy) completePurchase(player, tile);
      else declinePurchase(player, tile);
      return;
    }
    renderAll();
    const canBuy = player.cash >= tile.price;
    const color = tileColor(tile);
    const country = tile.country ? COUNTRIES[tile.country].name : tile.type === "transport" ? "机场" : "公司";
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">UNOWNED PROPERTY</span>
          <h2 class="modal-title">${escapeHtml(tile.name)}待售</h2>
          <p class="modal-subtitle">${escapeHtml(player.name)}，你可以现在买下这处产业。${gameSettings().rentDouble ? "持有同一国家全部城市后，空地租金翻倍并可开始建房。" : "持有同一国家全部城市后可以开始建房。"}</p>
        </div>
        ${propertyPreviewHtml(tile)}
        <div class="ownership-note">
          <span class="ownership-dot" style="--owner-color:${playerColor(player)}"></span>
          当前现金 ${money(player.cash)} · 购入后剩余 ${money(player.cash - tile.price)}
        </div>
        <div class="modal-actions">
          <button class="modal-button accent" id="buyPropertyBtn" type="button" ${canBuy ? "" : "disabled"}>
            ${icon("shopping-bag")} 购买 ${money(tile.price)}
          </button>
          <button class="modal-button ghost" id="skipPropertyBtn" type="button">${gameSettings().auction ? "进入拍卖" : "暂不购买"}</button>
        </div>
        ${canBuy ? "" : '<p class="modal-subtitle" style="color:#a03626;margin-top:10px">现金不足，暂时无法购入。</p>'}
      `,
      {
        mode: "purchase",
        onClose: () => {
          declinePurchase(player, tile);
        },
      },
    );

    bind("buyPropertyBtn", "click", () => {
      if (player.cash < tile.price) {
        dom.genericModalCard.classList.add("shake");
        setTimeout(() => dom.genericModalCard.classList.remove("shake"), 360);
        return;
      }
      hideGeneric();
      completePurchase(player, tile);
    });

    bind("skipPropertyBtn", "click", () => {
      hideGeneric();
      declinePurchase(player, tile);
    });
  }

  function setPropertyOwner(tileId, ownerId) {
    const prop = getProperty(tileId);
    prop.owner = ownerId;
    prop.houses = 0;
    prop.mortgaged = false;
  }

  function declinePurchase(player, tile) {
    if (!game || !player || !tile) return;
    addLog(`${player.name} 放弃购买 ${tileLabel(tile)}。`);
    if (gameSettings().auction && !getProperty(tile.id).owner) {
      startAuction(player, tile);
      return;
    }
    finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble));
  }

  function auctionActorId() {
    return online.active ? online.playerId : currentPlayer()?.id ?? null;
  }

  function auctionActivePlayers(auction = game?.auction) {
    if (!auction) return [];
    return auction.participants.filter((id) => !auction.passed.includes(id));
  }

  function startAuction(player, tile) {
    if (!game || getProperty(tile.id).owner) return;
    game.phase = "auction";
    game.auction = {
      propertyId: tile.id,
      turnPlayerId: player.id,
      participants: alivePlayers().map((item) => item.id),
      passed: [],
      highBid: 0,
      highBidderId: null,
      version: 1,
      startedAt: Date.now(),
    };
    lastAuctionSignature = null;
    addLog(`${tileLabel(tile)} 进入拍卖，所有存活玩家都可以竞价。`);
    playSound("trade");
    saveGame();
    renderAll();
  }

  function auctionSignature(auction) {
    return [auction.propertyId, auction.version, auction.highBid, auction.highBidderId, auction.passed.join(".")].join(":");
  }

  function renderAuction() {
    const auction = game?.auction;
    if (!auction) {
      lastAuctionSignature = null;
      if (dom.genericModal?.dataset.mode === "auction") hideGeneric();
      return;
    }
    const signature = auctionSignature(auction);
    if (signature === lastAuctionSignature && dom.genericModal.classList.contains("show")) return;
    lastAuctionSignature = signature;
    showAuctionModal();
  }

  function showAuctionModal() {
    const auction = game.auction;
    const tile = tileById(auction.propertyId);
    const actorId = auctionActorId();
    const actor = playerById(actorId);
    const leader = auction.highBidderId === null ? null : playerById(auction.highBidderId);
    const activeIds = auctionActivePlayers(auction);
    const actorPassed = auction.passed.includes(actorId);
    const actorLeads = auction.highBidderId === actorId;
    const canBid = Boolean(actor && activeIds.includes(actorId) && !actorLeads && actor.cash > auction.highBid);
    const minimumBid = Math.max(1, Number(auction.highBid) + 1);
    const suggestedBid = Math.min(actor?.cash || 0, Math.max(minimumBid, Number(auction.highBid) + 10));
    const participantRows = auction.participants
      .map((id) => {
        const participant = playerById(id);
        if (!participant) return "";
        const passed = auction.passed.includes(id);
        const leading = auction.highBidderId === id;
        return `<div class="auction-player${passed ? " is-passed" : ""}${leading ? " is-leading" : ""}" style="--auction-color:${playerColor(participant)}">
          <span class="auction-avatar" style="--auction-color:${playerColor(participant)}">${escapeHtml(playerInitials(participant.name))}</span>
          <span><strong>${escapeHtml(participant.name)}</strong><small>${leading ? "当前最高价" : passed ? "已退出" : "等待出价"}</small></span>
          <em>${money(participant.cash)}</em>
        </div>`;
      })
      .join("");
    showGeneric(
      `
        <div class="auction-head">
          <span class="auction-gavel">${icon("gavel")}</span>
          <span><span class="modal-kicker">PROPERTY AUCTION</span><h2 class="modal-title">${escapeHtml(tile.name)} 拍卖</h2></span>
          <span class="auction-live"><i></i>${activeIds.length} 人竞拍中</span>
        </div>
        <div class="auction-property" style="--auction-property-color:${tileColor(tile)}">
          <span class="auction-property-swatch"></span>
          <span><small>${escapeHtml(tile.country ? `${COUNTRIES[tile.country].name} · ${tile.name}` : tile.type === "transport" ? "机场" : "公司")}</small><strong>${escapeHtml(tile.name)}</strong></span>
          <em>原价 ${money(tile.price)}</em>
        </div>
        <div class="auction-stats">
          <div><span>当前最高价</span><strong>${money(auction.highBid || 0)}</strong></div>
          <div><span>领先玩家</span><strong>${leader ? escapeHtml(leader.name) : "暂无"}</strong></div>
          <div><span>最低加价</span><strong>${money(minimumBid)}</strong></div>
        </div>
        <div class="auction-player-grid">${participantRows}</div>
        ${
          actor && !actorPassed && !actorLeads
            ? `
              <div class="auction-bid-panel">
                <div class="auction-bid-top"><span>${escapeHtml(actor.name)} 出价</span><small>可用现金 ${money(actor.cash)}</small></div>
                <div class="auction-bid-controls">
                  <div class="auction-cash-input"><span>$</span><input id="auctionBidInput" type="number" min="${minimumBid}" max="${actor.cash}" value="${suggestedBid}"></div>
                  <div class="auction-quick-bids">
                    <button type="button" data-auction-add="10">+10</button>
                    <button type="button" data-auction-add="50">+50</button>
                    <button type="button" data-auction-add="100">+100</button>
                  </div>
                </div>
                <div class="auction-actions">
                  <button class="auction-bid-button" id="placeAuctionBidBtn" type="button" ${canBid ? "" : "disabled"}>${icon("gavel")}确认出价</button>
                  <button class="modal-button ghost" id="passAuctionBtn" type="button" ${actorLeads ? "disabled" : ""}>退出竞拍</button>
                </div>
              </div>`
            : `<div class="auction-observer">${
                actorLeads
                  ? "你目前领先，等待其他玩家出价或退出。"
                  : actorPassed
                    ? "你已经退出本次拍卖，等待结果。"
                    : "你当前无法参与这次拍卖。"
              }</div>`
        }
        <p class="auction-note">领先者不能直接退出。其他竞拍者全部退出后，最高价自动成交。</p>
      `,
      { dismissible: false, cardClass: "auction-modal-card" },
    );
    dom.genericModal.dataset.mode = "auction";
    const bidInput = document.getElementById("auctionBidInput");
    document.querySelectorAll("[data-auction-add]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!bidInput) return;
        const amount = Number(auction.highBid) + Number(button.dataset.auctionAdd);
        bidInput.value = String(Math.min(Number(bidInput.max), Math.max(minimumBid, amount)));
      });
    });
    bind("placeAuctionBidBtn", "click", () => placeAuctionBid(Number(bidInput?.value)));
    bind("passAuctionBtn", "click", () => passAuction());
  }

  function placeAuctionBid(amount, actorIdOverride = null) {
    const auction = game?.auction;
    if (!auction) return;
    const actor = playerById(actorIdOverride ?? auctionActorId());
    if (!actor || auction.passed.includes(actor.id)) return;
    if (auction.highBidderId === actor.id) {
      showToast("你已经是当前最高价。", "gavel");
      return;
    }
    const bid = Math.round(Number(amount) || 0);
    if (bid <= auction.highBid || bid > actor.cash) {
      showToast(`出价必须高于 ${money(auction.highBid)}，且不能超过现金。`, "circle-alert");
      return;
    }
    auction.highBid = bid;
    auction.highBidderId = actor.id;
    auction.version += 1;
    addLog(`${actor.name} 为 ${tileLabel(tileById(auction.propertyId))} 出价 ${money(bid)}。`);
    playSound("trade");
    // 只剩最高价玩家一人时无法被超过也无法退出，直接成交，避免拍卖卡死。
    if (auctionActivePlayers(auction).length <= 1) {
      finalizeAuction();
      return;
    }
    saveGame();
    renderAll();
  }

  function passAuction(actorIdOverride = null) {
    const auction = game?.auction;
    if (!auction) return;
    const actor = playerById(actorIdOverride ?? auctionActorId());
    if (!actor || auction.passed.includes(actor.id)) return;
    if (auction.highBidderId === actor.id) {
      showToast("领先者不能直接退出，等待其他人超过当前最高价。", "gavel");
      return;
    }
    auction.passed.push(actor.id);
    auction.version += 1;
    addLog(`${actor.name} 退出 ${tileLabel(tileById(auction.propertyId))} 的拍卖。`);
    const remaining = auctionActivePlayers(auction);
    if (!remaining.length || (remaining.length === 1 && auction.highBidderId !== null)) {
      finalizeAuction();
      return;
    }
    saveGame();
    renderAll();
  }

  function finalizeAuction() {
    const auction = game?.auction;
    if (!auction) return;
    const tile = tileById(auction.propertyId);
    const winner = auction.highBidderId === null ? null : playerById(auction.highBidderId);
    if (winner && auction.highBid > 0 && winner.cash >= auction.highBid && !getProperty(tile.id).owner) {
      winner.cash -= auction.highBid;
      setPropertyOwner(tile.id, winner.id);
      setEffect("purchase", {
        tileId: tile.id,
        playerId: winner.id,
        amount: auction.highBid,
        color: tileColor(tile),
      });
      addLog(`${winner.name} 以 ${money(auction.highBid)} 赢得 ${tileLabel(tile)} 的拍卖。`);
      showToast(`${winner.name} 赢得 ${tile.name}，成交价 ${money(auction.highBid)}。`, "gavel");
      playSound("buy");
    } else {
      addLog(`${tileLabel(tile)} 拍卖流拍，仍然无人持有。`);
      showToast("无人出价，本次拍卖流拍。", "gavel");
    }
    game.auction = null;
    lastAuctionSignature = null;
    const current = currentPlayer();
    if (
      current &&
      current.id === auction.turnPlayerId &&
      game.lastRoll?.isDouble &&
      !current.inJail &&
      game.doubles < 3
    ) {
      // 掷出对子后放弃购买进入拍卖：拍卖收尾仍应返还额外掷骰。
      finishTurnAfterRoll(current, true);
      return;
    }
    game.phase = "end";
    saveGame();
    renderAll();
  }

  function propertyPreviewHtml(tile) {
    const color = tileColor(tile);
    const country = tile.country ? COUNTRIES[tile.country] : null;
    const bandInk = safeColor(country?.textColor, "#ffffff");
    const subtitle = country ? country.name : tile.type === "transport" ? "机场" : "公司";
    let rows = "";
    if (tile.type === "property") {
      const rentRows = [["空地租金", tile.rents[0]]];
      if (gameSettings().rentDouble) rentRows.push(["成套空地", tile.rents[0] * 2]);
      rentRows.push(
        ["1 栋房屋", tile.rents[1]],
        ["2 栋房屋", tile.rents[2]],
        ["3 栋房屋", tile.rents[3]],
        ["4 栋房屋", tile.rents[4]],
        ["旅馆", tile.rents[5]],
      );
      rows = rentRows
        .map(
          ([label, value]) =>
            `<div class="rent-row"><span>${label}</span><strong>${money(value)}</strong></div>`,
        )
        .join("");
    } else if (tile.type === "transport") {
      rows = [1, 2, 3, 4]
        .map(
          (count) =>
            `<div class="rent-row"><span>持有 ${count} 座机场</span><strong>${money([0, 25, 50, 100, 200][count])}</strong></div>`,
        )
        .join("");
    } else {
      rows = `
        <div class="rent-row"><span>持有 1 家公司</span><strong>骰子点数 × 4</strong></div>
        <div class="rent-row"><span>持有 2 家公司</span><strong>骰子点数 × 10</strong></div>`;
    }
    return `
      <div class="property-preview">
        <div class="property-preview-band" style="--property-color:${color};--property-ink:${bandInk};--band-ink:${bandInk}" data-code="${escapeHtml(country?.code || "")}">
          <span>${escapeHtml(subtitle)}</span>
          <small>${money(tile.price)}</small>
        </div>
        <div class="property-preview-body">
          <div class="property-preview-name">
            <h3>${escapeHtml(tile.name)}</h3>
            <span>${tile.type === "property" ? `每栋 ${money(tile.houseCost)}` : "不可建房"}</span>
          </div>
          <div class="rent-list">${rows}</div>
        </div>
      </div>`;
  }

  function openTileDetails(tileId) {
    if (!game || !ownableTile(tileById(tileId))) return;
    const tile = tileById(tileId);
    const prop = getProperty(tileId);
    const owner = prop.owner !== null ? playerById(prop.owner) : null;
    const ownerHtml = owner
      ? `<div class="ownership-note">
          <span class="ownership-dot" style="--owner-color:${playerColor(owner)}"></span>
          ${escapeHtml(owner.name)} 持有${prop.mortgaged ? " · 已抵押" : ""}${prop.houses ? ` · ${prop.houses === 5 ? "旅馆" : `${prop.houses} 栋房屋`}` : ""}
        </div>`
      : `<div class="ownership-note"><span class="ownership-dot" style="--owner-color:#87958e"></span>尚未售出</div>`;
    const canManage =
      owner &&
      owner.id === currentPlayer().id &&
      isMyTurn() &&
      !busy &&
      !pendingDebt &&
      game.phase !== "gameover" &&
      game.phase !== "action";
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">PROPERTY DEED</span>
          <h2 class="modal-title">${escapeHtml(tileLabel(tile))}</h2>
          <p class="modal-subtitle">查看地契和当前持有状态。</p>
        </div>
        ${propertyPreviewHtml(tile)}
        ${ownerHtml}
        <div class="modal-actions">
          ${canManage ? `<button class="modal-button dark" id="openManageFromTile" type="button">${icon("landmark")} 管理资产</button>` : ""}
          <button class="modal-button ghost" id="closeTileDetail" type="button">关闭</button>
        </div>
      `,
    );
    bind("openManageFromTile", "click", () => {
      hideGeneric();
      openAssetsModal(currentPlayer().id);
    });
    bind("closeTileDetail", "click", () => hideGeneric());
  }

  function openDrawnCard(deck, player, onDone) {
    if (!game || !player) return;
    game.phase = "action";
    const cards = deck === "fund" ? COMMUNITY_CHEST_CARDS : CHANCE_CARDS;
    const card = cards[Math.floor(Math.random() * cards.length)];
    const deckName = deck === "fund" ? "宝箱" : "惊喜";
    addLog(`${player.name} 抽到${deckName}卡「${card.title}」：${card.text}`);
    showToast(`${player.name} 抽到${deckName}卡「${card.title}」`, card.icon || "sparkles");
    renderAll();
    applyDrawnCard(card, player, onDone);
  }

  function applyDrawnCard(card, player, onDone) {
    if (card.action === "pardon") {
      player.pardonCards = Math.min(10, Math.max(0, Number(player.pardonCards) || 0) + 1);
      addLog(`${player.name} 将免罪卡收入手牌，可在入狱时使用。`);
      showToast("获得免罪卡，入狱时可使用。", "key-round");
      renderAll();
      onDone();
      return;
    }

    if (card.action === "go") {
      player.pos = 0;
      recordTileArrivalStat(0);
      player.cash += GO_LAND_REWARD;
      addLog(`${player.name} 领取起点收入 ${money(GO_LAND_REWARD)}。`);
      renderAll();
      onDone();
      return;
    }

    if (card.action === "jail") {
      sendToJail(player);
      renderAll();
      onDone();
      return;
    }

    if (card.action === "repairs") {
      const properties = ownedTiles(player.id);
      const houses = properties.reduce((sum, tile) => sum + Math.min(getProperty(tile.id).houses, 4), 0);
      const hotels = properties.reduce((sum, tile) => sum + (getProperty(tile.id).houses === 5 ? 1 : 0), 0);
      const total = houses * 25 + hotels * 100;
      if (total === 0) {
        showToast("你没有任何房屋或旅馆，无需支付维修费。", "wrench");
        onDone();
        return;
      }
      const paid = chargePlayer(player, total, null, "房屋和旅馆维修");
      if (!paid) {
        pendingDebt.afterResolved = onDone;
        return;
      }
      addLog(`${player.name} 支付维修费 ${money(total)}（${houses} 栋房屋，${hotels} 座旅馆）。`);
      onDone();
      return;
    }

    if (card.cash > 0) {
      player.cash += card.cash;
      addLog(`${player.name} 获得 ${money(card.cash)}。`);
      onDone();
      return;
    }

    if (card.cash < 0) {
      const paid = chargePlayer(player, Math.abs(card.cash), null, card.title);
      if (!paid) {
        pendingDebt.afterResolved = onDone;
        return;
      }
      addLog(`${player.name} 支付 ${money(Math.abs(card.cash))}。`);
      onDone();
      return;
    }

    onDone();
  }

  function openDebtModal() {
    if (!pendingDebt) return;
    const payer = playerById(pendingDebt.payerId);
    if (!payer) return;
    const creditor =
      pendingDebt.creditorId !== null && pendingDebt.creditorId !== undefined
        ? playerById(pendingDebt.creditorId)
        : null;
    const canPay = payer.cash >= pendingDebt.amount;
    // 欠款弹窗打开时同步刷新侧栏位置/现金等展示（欠款来自移动后的落点）。
    renderAll();
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">PAYMENT DUE</span>
          <h2 class="modal-title">${escapeHtml(payer.name)}需要结算</h2>
          <p class="modal-subtitle">${escapeHtml(pendingDebt.reason)}${creditor ? `，收款方为 ${escapeHtml(creditor.name)}` : "，收款方为银行"}。</p>
        </div>
        <div class="debt-alert">
          ${icon("circle-alert")}
          <div>
            <strong>应付 ${money(pendingDebt.amount)}</strong>
            <span>当前现金 ${money(payer.cash)} · ${canPay ? `支付后剩余 ${money(payer.cash - pendingDebt.amount)}` : `还差 ${money(pendingDebt.amount - payer.cash)}，请先周转资产。`}</span>
          </div>
        </div>
        <p class="modal-subtitle debt-step-hint">${
          canPay ? "现金已经足够，可以立即结算。" : "现金不足：先出售房屋或抵押地产筹款，再回来结算。"
        }</p>
        <div class="modal-actions">
          <button class="${canPay ? "modal-button accent" : "modal-button ghost"}" id="payDebtBtn" type="button" ${canPay ? "" : "disabled"}>${icon("wallet")} 立即结算</button>
          <button class="${canPay ? "modal-button dark" : "modal-button accent"}" id="manageDebtAssetsBtn" type="button">${icon("landmark")} ${canPay ? "管理资产" : "出售/抵押筹款"}</button>
          <button class="modal-button danger" id="declareBankruptBtn" type="button">宣布破产</button>
        </div>
      `,
      {
        dismissible: false,
        mode: "debt",
      },
    );

    bind("payDebtBtn", "click", () => settleDebt());
    bind("manageDebtAssetsBtn", "click", () => {
      hideGeneric();
      openAssetsModal(payer.id, { debtMode: true });
    });
    bind("declareBankruptBtn", "click", () => openBankruptcyConfirm());
  }

  function settleDebt() {
    if (!pendingDebt) return;
    const debt = pendingDebt;
    const payer = playerById(debt.payerId);
    if (!payer || payer.cash < debt.amount) return;
    payer.cash -= debt.amount;
    if (debt.creditorId !== null && debt.creditorId !== undefined) {
      const creditor = playerById(debt.creditorId);
      if (creditor) creditor.cash += debt.amount;
    } else if (gameSettings().vacationCash) {
      // 延期结算的银行欠款与立即支付一样进入度假金池。
      game.vacationPot = (game.vacationPot || 0) + debt.amount;
    }
    addLog(`${payer.name} 结算 ${debt.reason} ${money(debt.amount)}。`);
    const after = debt.afterResolved;
    pendingDebt = null;
    hideGeneric();
    saveGame();
    renderAll();
    if (after) after();
  }

  function openBankruptcyConfirm() {
    if (!pendingDebt) return;
    const payer = playerById(pendingDebt.payerId);
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">BANKRUPTCY</span>
          <h2 class="modal-title">确认${escapeHtml(payer.name)}破产？</h2>
          <p class="modal-subtitle">破产前房屋会按半价卖回银行并计入可分配现金；${pendingDebt.creditorId !== null ? "现金和未抵押产业将转交给债权玩家" : "名下产业收归银行，不进行拍卖"}。这个操作不可撤销。</p>
        </div>
        <div class="modal-actions">
          <button class="modal-button danger" id="confirmBankruptBtn" type="button">确认破产</button>
          <button class="modal-button ghost" id="cancelBankruptBtn" type="button">返回结算</button>
        </div>
      `,
      { dismissible: false, mode: "debt" },
    );
    bind("confirmBankruptBtn", "click", declareBankruptcy);
    bind("cancelBankruptBtn", "click", () => openDebtModal());
  }

  function declareBankruptcy() {
    if (!pendingDebt) return;
    const debt = pendingDebt;
    const payer = playerById(debt.payerId);
    const creditor =
      debt.creditorId !== null && debt.creditorId !== undefined ? playerById(debt.creditorId) : null;
    if (!payer) return;

    // 破产前先按半价把所有房屋/旅馆卖回银行，所得并入可分配现金（官方规则：建筑不能直接转交）。
    let buildingRefund = 0;
    ownedTiles(payer.id).forEach((tile) => {
      const prop = getProperty(tile.id);
      if (prop.houses > 0) {
        buildingRefund += Math.floor(tile.houseCost / 2) * prop.houses;
        prop.houses = 0;
      }
    });
    if (buildingRefund > 0) {
      payer.cash += buildingRefund;
      addLog(`${payer.name} 的房屋按半价卖回银行，共得 ${money(buildingRefund)}。`);
    }
    ownedTiles(payer.id).forEach((tile) => {
      const prop = getProperty(tile.id);
      prop.houses = 0;
      prop.owner = creditor ? creditor.id : null;
      if (!creditor) prop.mortgaged = false;
    });
    if (creditor) {
      creditor.cash += payer.cash;
      addLog(`${payer.name} 宣布破产，全部资产和现金转交给 ${creditor.name}。`);
    } else {
      addLog(`${payer.name} 宣布破产，名下产业收归银行。`);
    }
    payer.cash = 0;
    payer.bankrupt = true;
    payer.inJail = false;
    pendingDebt = null;
    hideGeneric();

    if (alivePlayers().length <= 1) {
      finishGame();
      return;
    }

    if (payer.id === currentPlayer().id) {
      game.doubles = 0;
      advanceToNextPlayer();
    }
    // 非终局破产立即采样（终局由 finishGame 统一记录最终点）；破产玩家的净资产按现有 netWorth 口径记 0。
    captureStatsHistory();
    saveGame();
    renderAll();
    showToast(`${payer.name} 已退出本局。`, "user-round-x");
  }

  function openAssetsModal(playerId = currentPlayer().id, options = {}) {
    if (!game) return;
    const player = playerById(playerId);
    if (!player) return;
    const debtMode = Boolean(options.debtMode && pendingDebt);
    const assets = ownedTiles(player.id);
    const debt = debtMode ? pendingDebt : null;
    const assetGroups = Object.keys(COUNTRIES)
      .map((countryCode) => {
        const tiles = assets.filter((tile) => tile.country === countryCode);
        return { countryCode, tiles };
      })
      .filter((group) => group.tiles.length);
    const specialAssets = assets.filter((tile) => !tile.country);

    let groupsHtml = "";
    if (assetGroups.length) {
      groupsHtml += assetGroups
        .map((group) => {
          const country = COUNTRIES[group.countryCode];
          return `
            <div class="asset-country">
              <div class="asset-country-head">
                <h4><span class="country-swatch" style="--swatch:${safeColor(country.color, "#66776f")}"></span>${escapeHtml(country.name)}</h4>
                <span>${group.tiles.length} / ${countryTiles(group.countryCode).length} 处</span>
              </div>
              <div class="asset-list">
                ${group.tiles.map((tile) => assetRowHtml(tile, player, debtMode)).join("")}
              </div>
            </div>`;
        })
        .join("");
    }
    if (specialAssets.length) {
      groupsHtml += `
        <div class="asset-country">
          <div class="asset-country-head">
            <h4><span class="country-swatch" style="--swatch:#3f5d51"></span>机场与公司</h4>
            <span>${specialAssets.length} 处</span>
          </div>
          <div class="asset-list">
            ${specialAssets.map((tile) => assetRowHtml(tile, player, debtMode)).join("")}
          </div>
        </div>`;
    }

    const debtStrip = debt
      ? `
        <div class="debt-alert" style="margin-top:0">
          ${icon("circle-alert")}
          <div>
            <strong>待结算 ${money(debt.amount)}</strong>
            <span>当前现金 ${money(player.cash)}${player.cash >= debt.amount ? "，已经可以结清。" : `，还差 ${money(debt.amount - player.cash)}。`}</span>
          </div>
        </div>`
      : "";

    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">ASSET MANAGEMENT</span>
          <h2 class="modal-title">${escapeHtml(player.name)}的产业</h2>
          <p class="modal-subtitle">${debtMode ? "出售房屋、抵押地产来凑齐欠款。" : "在整组持有且未抵押时，可以按顺序建房；房屋最多升到旅馆。"}</p>
        </div>
        ${debtStrip}
        <div class="asset-summary">
          <span>现金 ${money(player.cash)} · 净资产约 ${money(netWorth(player.id))}</span>
          <strong>${assets.length} 处</strong>
        </div>
        ${groupsHtml || '<div class="empty-assets" style="margin-top:16px">还没有购入任何产业。</div>'}
        <div class="modal-actions">
          ${debtMode ? `<button class="modal-button accent" id="returnDebtBtn" type="button">返回欠款单</button>` : ""}
          <button class="modal-button ghost" id="closeAssetsBtn" type="button">关闭</button>
        </div>
      `,
      {
        onClose: debtMode ? () => openDebtModal() : null,
        mode: debtMode ? "debt" : "assets",
      },
    );

    dom.genericModalContent.querySelectorAll("[data-asset-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const action = button.dataset.assetAction;
        const tileId = Number(button.dataset.tileId);
        handleAssetAction(player, tileId, action);
      });
    });
    bind("returnDebtBtn", "click", () => openDebtModal());
    bind("closeAssetsBtn", "click", () => {
      if (debtMode) {
        openDebtModal();
      } else {
        hideGeneric();
      }
    });
  }

  function assetRowHtml(tile, player, debtMode) {
    const prop = getProperty(tile.id);
    const statusParts = [];
    if (prop.mortgaged) statusParts.push("已抵押");
    if (prop.houses) statusParts.push(prop.houses === 5 ? "旅馆" : `${prop.houses} 栋房屋`);
    if (!statusParts.length) statusParts.push(tile.type === "property" ? "空地" : "已持有");

    const canBuildNow = tile.type === "property" && canBuildOnTile(player, tile);
    const canSellNow = tile.type === "property" && canSellHouse(tile);
    const canMortgageNow = gameSettings().allowMortgage && !prop.mortgaged && canMortgageTile(tile);
    const unmortgageCost = Math.ceil(tile.price * 0.55);
    const canUnmortgageNow = !pendingDebt && gameSettings().allowMortgage && prop.mortgaged && player.cash >= unmortgageCost;
    let buttons = "";

    if (tile.type === "property") {
      buttons += `<button class="mini-action" data-asset-action="build" data-tile-id="${tile.id}" ${canBuildNow ? "" : "disabled"}>${prop.houses === 4 ? "建旅馆" : "建房"}</button>`;
      buttons += `<button class="mini-action" data-asset-action="sell" data-tile-id="${tile.id}" ${canSellNow ? "" : "disabled"}>卖房</button>`;
    }
    if (prop.mortgaged) {
      buttons += `<button class="mini-action" data-asset-action="unmortgage" data-tile-id="${tile.id}" ${canUnmortgageNow ? "" : "disabled"}>赎回 ${money(unmortgageCost)}</button>`;
    } else {
      buttons += `<button class="mini-action" data-asset-action="mortgage" data-tile-id="${tile.id}" ${canMortgageNow ? "" : "disabled"}>抵押 ${money(Math.floor(tile.price / 2))}</button>`;
    }

    return `
      <div class="asset-row">
        <div class="asset-row-info">
          <strong>${escapeHtml(tile.name)}</strong>
          <span>${statusParts.join(" · ")}${tile.type === "property" ? ` · 每栋 ${money(tile.houseCost)}` : ""}</span>
        </div>
        <div class="asset-row-actions">${buttons}</div>
      </div>`;
  }

  function canManagePlayer(player) {
    if (!game || !player) return false;
    if (!online.active) return true;
    if (player.id === online.playerId) return isMyTurn();
    return isBotControlledByMe(player);
  }

  function handleAssetAction(player, tileId, action) {
    if (!canManagePlayer(player) || game.phase === "gameover") return;
    const tile = tileById(tileId);
    const prop = getProperty(tileId);
    if (!tile || prop.owner !== player.id) return;

    if (action === "build") {
      if (pendingDebt) {
        showToast("欠款结算期间只能卖房、抵押或交易筹资，不能建房。", "circle-alert");
        return;
      }
      if (!canBuildOnTile(player, tile)) {
        showToast("需要整组持有且按顺序建房。", "circle-alert");
        return;
      }
      player.cash -= tile.houseCost;
      prop.houses += 1;
      setEffect("building", { tileId: tile.id, playerId: player.id, amount: tile.houseCost });
      addLog(`${player.name} 在 ${tile.name} ${prop.houses === 5 ? "建成旅馆" : `建成第 ${prop.houses} 栋房屋`}，支付 ${money(tile.houseCost)}。`);
      showToast(`${tile.name} ${prop.houses === 5 ? "已升级为旅馆" : `已有 ${prop.houses} 栋房屋`}。`, "building-2");
    }

    if (action === "sell") {
      if (!canSellHouse(tile)) {
        showToast("需要从建房数量最多的产业开始出售。", "circle-alert");
        return;
      }
      const refund = Math.floor(tile.houseCost / 2);
      prop.houses -= 1;
      player.cash += refund;
      addLog(`${player.name} 出售 ${tile.name} 的一级建筑，收回 ${money(refund)}。`);
      showToast(`出售建筑，收回 ${money(refund)}。`, "undo-2");
      playSound("mortgage");
    }

    if (action === "mortgage") {
      if (!gameSettings().allowMortgage) {
        showToast("本局已关闭抵押功能。", "lock-keyhole");
        return;
      }
      if (!canMortgageTile(tile)) {
        showToast("请先卖光该色组的全部建筑，再抵押地产。", "house");
        return;
      }
      const value = Math.floor(tile.price / 2);
      prop.mortgaged = true;
      player.cash += value;
      addLog(`${player.name} 抵押 ${tileLabel(tile)}，获得 ${money(value)}。`);
      showToast(`已抵押 ${tile.name}，获得 ${money(value)}。`, "lock-keyhole");
      playSound("mortgage");
    }

    if (action === "unmortgage") {
      if (pendingDebt) {
        showToast("欠款结算期间请先清偿欠款，不能赎回地产。", "circle-alert");
        return;
      }
      if (!gameSettings().allowMortgage) {
        showToast("本局已关闭抵押功能。", "lock-keyhole");
        return;
      }
      const cost = Math.ceil(tile.price * 0.55);
      if (player.cash < cost) return;
      player.cash -= cost;
      prop.mortgaged = false;
      addLog(`${player.name} 赎回 ${tileLabel(tile)}，支付 ${money(cost)}。`);
      showToast(`已赎回 ${tile.name}。`, "unlock");
      playSound("buy");
    }

    saveGame();
    renderAll();
    if (pendingDebt) {
      openAssetsModal(player.id, { debtMode: true });
    } else {
      openAssetsModal(player.id);
    }
  }

  function canMortgageTile(tile) {
    const prop = getProperty(tile.id);
    if (prop.houses > 0) return false;
    if (tile.type === "property" && countryTiles(tile.country).some((item) => getProperty(item.id).houses > 0)) {
      return false;
    }
    return true;
  }

  function canBuildOnTile(player, tile) {
    if (pendingDebt) return false;
    if (tile.type !== "property" || player.cash < tile.houseCost) return false;
    const group = countryTiles(tile.country);
    if (!group.every((item) => getProperty(item.id).owner === player.id)) return false;
    if (group.some((item) => getProperty(item.id).mortgaged)) return false;
    const prop = getProperty(tile.id);
    if (prop.houses >= 5) return false;
    const minHouses = Math.min(...group.map((item) => getProperty(item.id).houses));
    return !gameSettings().evenBuild || prop.houses === minHouses;
  }

  function canSellHouse(tile) {
    const prop = getProperty(tile.id);
    if (prop.houses <= 0) return false;
    const group = countryTiles(tile.country);
    const maxHouses = Math.max(...group.map((item) => getProperty(item.id).houses));
    return !gameSettings().evenBuild || prop.houses === maxHouses;
  }

  function openTradeModal(draft = null) {
    if (!game || busy || pendingDebt || game.phase === "gameover") return;
    tradeActorId = Number.isInteger(draft?.fromId) ? draft.fromId : online.playerId ?? currentPlayer().id;
    const player = playerById(tradeActorId) || currentPlayer();
    const recipients = alivePlayers().filter((item) => {
      if (item.id === player.id) return false;
      if (!online.active) return true;
      const roomPlayer = online.room?.players.find((roomPlayer) => roomPlayer.id === item.id);
      return Boolean(roomPlayer) && roomPlayer.connected !== false;
    });
    if (!recipients.length) return;
    showGeneric(`
      <div class="modal-title-row trade-modal-title">
        <span class="modal-kicker">TRADE DESK</span>
        <h2 class="modal-title">发起玩家交易</h2>
        <p class="modal-subtitle">先组合双方筹码，确认提案后再发送。带建筑的产业需要先卖光建筑才能交易。</p>
      </div>
      <div class="trade-target-card">
        <span class="trade-target-icon">${icon("handshake")}</span>
        <label for="tradeRecipient">
          <strong>交易对象</strong>
          <small>只能和仍在局中的玩家交易</small>
        </label>
        <select class="select-input" id="tradeRecipient" aria-label="选择交易对象">
          ${recipients
            .map(
              (item) =>
                `<option value="${item.id}" ${draft?.toId === item.id ? "selected" : ""}>${escapeHtml(item.name)}${item.isBot ? "（机器人）" : ""} · ${money(item.cash)}</option>`,
            )
            .join("")}
        </select>
      </div>
      <div id="tradeComposer"></div>
    `, { cardClass: "trade-modal-card" });
    bind("tradeRecipient", "change", renderTradeComposer);
    const composer = document.getElementById("tradeComposer");
    if (composer) {
      // 事件委托只绑定一次（#tradeComposer 节点在切换对象时只替换 innerHTML，不会被重建）。
      composer.addEventListener("change", updateTradeLiveSummary);
      composer.addEventListener("input", updateTradeLiveSummary);
      composer.addEventListener("click", (event) => {
        const button = event.target.closest("[data-cash-value]");
        if (!button) return;
        const side = button.closest("[data-cash-side]")?.dataset.cashSide;
        const input = document.getElementById(side === "give" ? "giveCash" : "getCash");
        if (!input) return;
        const maximum = Number(input.max) || 0;
        const current = Math.max(0, Number(input.value) || 0);
        const isAdd = button.textContent.trim().startsWith("+");
        const next = isAdd ? current + (Number(button.dataset.cashValue) || 0) : maximum;
        input.value = String(Math.min(maximum, next));
        updateTradeLiveSummary();
      });
    }
    renderTradeComposer(draft);
  }

  function renderTradeComposer(draft = null) {
    if (!game) return;
    const player = playerById(tradeActorId) || currentPlayer();
    const recipientId = Number(document.getElementById("tradeRecipient")?.value);
    const recipient = playerById(recipientId);
    if (!recipient) return;
    const playerAssets = ownedTiles(player.id);
    const recipientAssets = ownedTiles(recipient.id);

    const propertyChecklist = (tiles, side) => {
      if (!tiles.length) return '<p class="trade-empty">暂无可交易地产</p>';
      // 可交易资产优先展示，带建筑的资产折叠到列表末尾，避免首屏全是禁用项。
      const ordered = tiles.slice().sort((a, b) => {
        const aLocked = getProperty(a.id).houses > 0 ? 1 : 0;
        const bLocked = getProperty(b.id).houses > 0 ? 1 : 0;
        return aLocked - bLocked || a.id - b.id;
      });
      const lockedCount = ordered.filter((tile) => getProperty(tile.id).houses > 0).length;
      const summary = lockedCount
        ? `<p class="trade-property-summary">共 ${ordered.length} 处，其中 ${lockedCount} 处需先售出建筑</p>`
        : "";
      return (
        summary +
        ordered
          .map((tile) => {
            const prop = getProperty(tile.id);
            const disabled = prop.houses > 0;
            const meta = [
              tile.country ? COUNTRIES[tile.country].name : tile.type === "transport" ? "机场" : "公司",
              prop.mortgaged ? "已抵押" : "",
              disabled ? "有建筑，需先售出" : "",
            ]
              .filter(Boolean)
              .join(" · ");
            const checked = draft?.[side === "give" ? "giveProps" : "getProps"]?.includes(tile.id);
            return `
                <label class="trade-property${disabled ? " disabled" : ""}" style="--property-color:${tileColor(tile)}">
                  <input type="checkbox" data-trade-side="${side}" value="${tile.id}" ${disabled ? "disabled" : ""} ${checked && !disabled ? "checked" : ""}>
                  <span class="trade-property-swatch"></span>
                  <span class="trade-property-copy">
                    <strong>${escapeHtml(tile.name)}</strong>
                    <small>${escapeHtml(meta)}</small>
                  </span>
                  <span class="trade-property-value">${money(tile.price)}</span>
                </label>`;
          })
          .join("")
      );
    };

    document.getElementById("tradeComposer").innerHTML = `
      <div class="trade-composer-note">
        ${icon("shield-check")}
        <span><strong>提案不会立即生效</strong><small>发送后仍需对方确认，双方资产才会同时变更。</small></span>
      </div>
      <div class="trade-columns">
        <div class="trade-box" style="--trade-color:${playerColor(player)}">
          <div class="trade-box-head">
            <span class="trade-avatar" style="--trade-color:${playerColor(player)}">${escapeHtml(playerInitials(player.name))}</span>
            <span><h5>${escapeHtml(player.name)}</h5><small>你付出</small></span>
            <strong class="trade-cash-badge">${money(player.cash)}</strong>
          </div>
          <div class="trade-property-list">
          ${propertyChecklist(playerAssets, "give")}
          </div>
          <label class="trade-cash-label" for="giveCash"><span>附带现金</span><small>最多 ${money(player.cash)}</small></label>
          <div class="trade-cash-input"><span>$</span><input class="cash-input" id="giveCash" type="number" inputmode="numeric" min="0" max="${player.cash}" value="${draft?.giveCash || 0}"></div>
          <div class="cash-quick-row" data-cash-side="give">
            <button type="button" data-cash-value="100">+100</button>
            <button type="button" data-cash-value="500">+500</button>
            <button type="button" data-cash-value="${player.cash}">全部</button>
          </div>
        </div>
        <div class="trade-box" style="--trade-color:${playerColor(recipient)}">
          <div class="trade-box-head">
            <span class="trade-avatar" style="--trade-color:${playerColor(recipient)}">${escapeHtml(playerInitials(recipient.name))}</span>
            <span><h5>${escapeHtml(recipient.name)}</h5><small>对方付出</small></span>
            <strong class="trade-cash-badge">${money(recipient.cash)}</strong>
          </div>
          <div class="trade-property-list">
          ${propertyChecklist(recipientAssets, "get")}
          </div>
          <label class="trade-cash-label" for="getCash"><span>索要现金</span><small>最多 ${money(recipient.cash)}</small></label>
          <div class="trade-cash-input"><span>$</span><input class="cash-input" id="getCash" type="number" inputmode="numeric" min="0" max="${recipient.cash}" value="${draft?.getCash || 0}"></div>
          <div class="cash-quick-row" data-cash-side="get">
            <button type="button" data-cash-value="100">+100</button>
            <button type="button" data-cash-value="500">+500</button>
            <button type="button" data-cash-value="${recipient.cash}">全部</button>
          </div>
        </div>
      </div>
      <div class="trade-live-summary" id="tradeLiveSummary" aria-live="polite"></div>
      <div class="modal-actions">
        <button class="modal-button dark" id="reviewTradeBtn" type="button">预览交易提案</button>
        <button class="modal-button ghost" id="cancelTradeBtn" type="button">取消</button>
      </div>`;
    bind("reviewTradeBtn", "click", () => reviewTrade(recipient));
    bind("cancelTradeBtn", "click", () => hideGeneric());
    updateTradeLiveSummary();
  }

  function updateTradeLiveSummary() {
    const target = document.getElementById("tradeLiveSummary");
    if (!target || !game) return;
    const player = playerById(tradeActorId) || currentPlayer();
    const recipientId = Number(document.getElementById("tradeRecipient")?.value);
    const recipient = playerById(recipientId);
    if (!recipient) return;
    const selected = (side) =>
      [...document.querySelectorAll(`[data-trade-side="${side}"]:checked`)].map((input) => tileById(Number(input.value)));
    const describe = (tiles, cash) => {
      const parts = [];
      if (cash) parts.push(money(cash));
      if (tiles.length) parts.push(`${tiles.length} 处地产`);
      return parts.length ? parts.join(" + ") : "暂不付出";
    };
    const giveTiles = selected("give");
    const getTiles = selected("get");
    const giveCash = Math.max(0, Number(document.getElementById("giveCash")?.value) || 0);
    const getCash = Math.max(0, Number(document.getElementById("getCash")?.value) || 0);
    target.innerHTML = `
      <div style="--summary-color:${playerColor(player)}"><span>你付出</span><strong>${escapeHtml(describe(giveTiles, giveCash))}</strong></div>
      <i data-lucide="arrow-left-right"></i>
      <div style="--summary-color:${playerColor(recipient)}"><span>你获得</span><strong>${escapeHtml(describe(getTiles, getCash))}</strong></div>`;
    refreshIcons();
  }

  function reviewTrade(recipient) {
    const player = playerById(tradeActorId) || currentPlayer();
    const giveProps = [...document.querySelectorAll('[data-trade-side="give"]:checked')].map((input) =>
      Number(input.value),
    );
    const getProps = [...document.querySelectorAll('[data-trade-side="get"]:checked')].map((input) =>
      Number(input.value),
    );
    const giveCash = Math.max(0, Math.min(player.cash, Number(document.getElementById("giveCash").value) || 0));
    const getCash = Math.max(
      0,
      Math.min(recipient.cash, Number(document.getElementById("getCash").value) || 0),
    );

    if (!giveProps.length && !getProps.length && !giveCash && !getCash) {
      showToast("交易至少要包含一项现金或地产。", "circle-alert");
      dom.genericModalCard.classList.add("shake");
      window.setTimeout(() => dom.genericModalCard.classList.remove("shake"), 360);
      return;
    }

    const offer = { fromId: player.id, toId: recipient.id, giveProps, getProps, giveCash, getCash };
    showTradeReview(offer, recipient);
  }

  function showTradeReview(offer, recipient) {
    showGeneric(
      `
        <div class="modal-title-row trade-review-title">
          <span class="modal-kicker">PROPOSAL PREVIEW</span>
          <h2 class="modal-title">确认交易提案</h2>
          <p class="modal-subtitle">这是发送前的最后一步。${online.active ? "对方接受后，资产才会同步变更。" : `确认后请把设备交给 ${escapeHtml(recipient.name)} 决定。`}</p>
        </div>
        ${tradeOfferHtml(offer)}
        <div class="trade-review-note">
          ${icon("info")}
          <span>交易中的地产不能处于带建筑状态；双方现金不足时，交易会被拒绝。</span>
        </div>
        <div class="modal-actions">
          <button class="modal-button accent" id="sendTradeBtn" type="button">
            ${icon("send")} ${online.active ? `发送给 ${escapeHtml(recipient.name)}` : `交给 ${escapeHtml(recipient.name)} 确认`}
          </button>
          <button class="modal-button ghost" id="editTradeBtn" type="button">返回修改</button>
        </div>
      `,
      { dismissible: false, cardClass: "trade-modal-card" },
    );
    bind("editTradeBtn", "click", () => openTradeModal(offer));
    bind("sendTradeBtn", "click", () => {
      if (online.active) {
        sendTradeProposal(offer, recipient);
      } else {
        showOfflineTradeConfirmation(offer, playerById(offer.fromId), recipient);
      }
    });
  }

  function sendTradeProposal(offer, recipient) {
    const tradeId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    online.outgoingTrades.set(tradeId, offer);
    window.OnlineClient.send({
      type: "trade_offer",
      tradeId,
      toId: recipient.id,
      offer,
    });
    hideGeneric();
    showToast(
      recipient.isBot
        ? `交易提案已发送给 ${recipient.name}，机器人正在评估。`
        : `交易提案已发送给 ${recipient.name}，等待对方确认。`,
      "send",
    );
  }

  function showOfflineTradeConfirmation(offer, player, recipient) {
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">TRADE OFFER</span>
          <h2 class="modal-title">请 ${escapeHtml(recipient.name)} 确认</h2>
          <p class="modal-subtitle">确认资产无误后接受或拒绝。</p>
        </div>
        ${tradeOfferHtml(offer)}
        <div class="modal-actions">
          <button class="modal-button accent" id="acceptTradeBtn" type="button">接受交易</button>
          <button class="modal-button ghost" id="rejectTradeBtn" type="button">拒绝交易</button>
        </div>
      `,
      { dismissible: false, cardClass: "trade-modal-card" },
    );
    bind("acceptTradeBtn", "click", () => executeTrade(offer));
    bind("rejectTradeBtn", "click", () => {
      addLog(`${recipient.name} 拒绝了 ${player.name} 的交易提案。`);
      hideGeneric();
      showToast("交易已拒绝。", "x");
      renderAll();
      saveGame();
    });
  }

  function tradeOfferHtml(offer) {
    const from = playerById(offer.fromId);
    const to = playerById(offer.toId);
    const renderOfferItems = (propertyIds, cash, fallback) => {
      const items = [];
      if (cash) {
        items.push(`
          <div class="offer-item cash">
            <span class="offer-item-icon">${icon("banknote")}</span>
            <span class="offer-item-copy"><strong>现金</strong><small>${money(cash)}</small></span>
          </div>`);
      }
      propertyIds.forEach((id) => {
        const tile = tileById(id);
        const prop = getProperty(id);
        items.push(`
          <div class="offer-item" style="--offer-property-color:${tileColor(tile)}">
            <span class="offer-property-swatch"></span>
            <span class="offer-item-copy"><strong>${escapeHtml(tile.name)}</strong><small>${escapeHtml(
              tile.country ? COUNTRIES[tile.country].name : tile.type === "transport" ? "机场" : "公司",
            )}${prop.mortgaged ? " · 已抵押" : ""}</small></span>
            <span class="offer-item-price">${money(tile.price)}</span>
          </div>`);
      });
      return items.length ? items.join("") : `<div class="offer-empty">${escapeHtml(fallback)}</div>`;
    };
    const assetValue = (propertyIds, cash) =>
      Math.round(Number(cash || 0) + propertyIds.reduce((sum, id) => sum + Number(tileById(id)?.price || 0), 0));
    const side = (player, title, propertyIds, cash, fallback) => `
      <div class="offer-side" style="--offer-color:${playerColor(player)}">
        <div class="offer-person">
          <span class="offer-avatar">${escapeHtml(playerInitials(player.name))}</span>
          <span><strong>${escapeHtml(player.name)}</strong><small>${title}</small></span>
        </div>
        <div class="offer-items">${renderOfferItems(propertyIds, cash, fallback)}</div>
        <div class="offer-value"><span>牌面价值</span><strong>${money(assetValue(propertyIds, cash))}</strong></div>
      </div>`;
    return `
      <div class="trade-offer">
        ${side(from, "发起方 · 付出", offer.giveProps, offer.giveCash, "不付出资产")}
        <div class="offer-direction">${icon("arrow-right-left")}</div>
        ${side(to, "接收方 · 付出", offer.getProps, offer.getCash, "不付出资产")}
      </div>`;
  }

  function executeTrade(offer) {
    const from = playerById(offer.fromId);
    const to = playerById(offer.toId);
    if (!from || !to) return;
    const giveCash = Math.max(0, Math.round(Number(offer.giveCash) || 0));
    const getCash = Math.max(0, Math.round(Number(offer.getCash) || 0));
    const giveProps = [...new Set(offer.giveProps.map(Number))];
    const getProps = [...new Set(offer.getProps.map(Number))];
    if (from.cash < giveCash || to.cash < getCash) {
      showToast("交易双方的现金已经发生变化。", "circle-alert");
      return;
    }
    if (
      giveProps.some((id) => getProperty(id).owner !== from.id) ||
      getProps.some((id) => getProperty(id).owner !== to.id)
    ) {
      showToast("有地产已经换了主人，交易无法继续。", "circle-alert");
      return;
    }
    if (
      [...giveProps, ...getProps].some((id) => {
        const prop = getProperty(id);
        return prop.houses > 0;
      })
    ) {
      showToast("有建筑的地产不能直接交易。", "circle-alert");
      return;
    }

    giveProps.forEach((id) => {
      getProperty(id).owner = to.id;
    });
    getProps.forEach((id) => {
      getProperty(id).owner = from.id;
    });
    from.cash -= giveCash;
    to.cash += giveCash;
    to.cash -= getCash;
    from.cash += getCash;
    addLog(`${from.name} 与 ${to.name} 完成交易。`);
    playSound("trade");
    hideGeneric();
    showToast("交易完成，地产和现金已更新。", "handshake");
    renderAll();
    saveGame();
  }

  async function bailPlayer() {
    if (!game || !currentPlayer().inJail || pendingDebt || busy) return;
    const player = currentPlayer();
    const paid = chargePlayer(player, JAIL_BAIL, null, "监狱保释金");
    if (!paid) {
      pendingDebt.afterResolved = () => {
        player.inJail = false;
        player.jailTurns = 0;
        game.phase = "roll";
        addLog(`${player.name} 支付保释金，可以正常掷骰。`);
        renderAll();
        saveGame();
      };
      return;
    }
    player.inJail = false;
    player.jailTurns = 0;
    game.phase = "roll";
    addLog(`${player.name} 支付 ${money(JAIL_BAIL)} 保释金出狱。`);
    renderAll();
    saveGame();
    showToast("保释成功，现在可以掷骰子。", "key-round");
  }

  function usePardonCardFor(player) {
    if (!game || !player || !player.inJail || pendingDebt || busy) return false;
    const count = Math.max(0, Math.floor(Number(player.pardonCards) || 0));
    if (count <= 0) return false;
    player.pardonCards = count - 1;
    player.inJail = false;
    player.jailTurns = 0;
    game.phase = "roll";
    addLog(`${player.name} 使用了一张免罪卡，立即离开监狱。`);
    showToast("免罪卡生效，可以掷骰子。", "key-round");
    saveGame();
    renderAll();
    return true;
  }

  function usePardonCard() {
    if (!game || pendingDebt || busy || !isMyTurn()) return;
    const player = currentPlayer();
    if (!player || !player.inJail) return;
    if (!usePardonCardFor(player)) showToast("没有可用的免罪卡。", "circle-alert");
  }

  function endTurn() {
    if (!game || busy || pendingDebt || game.phase !== "end" || game.phase === "gameover") return;
    const leavingId = currentPlayer().id;
    addLog(`${currentPlayer().name} 结束回合。`);
    game.doubles = 0;
    advanceToNextPlayer();
    captureStatsHistory();
    saveGame();
    renderAll();
  }

  // ---------------------------------------------------------------------------
  // Bot controller (host client drives bots in both Node-room and cloud modes)
  // ---------------------------------------------------------------------------
  function isBotControlledByMe(player = currentPlayer()) {
    if (!online.active || !online.room || !player || !player.isBot) return false;
    return online.room.hostId === online.playerId;
  }

  function botNeedsDrive() {
    if (!online.active || !online.room || online.room.hostId !== online.playerId) return false;
    if (!game || game.phase === "gameover" || !game.players.some((player) => player.isBot)) return false;
    if (game.phase === "auction") {
      const auction = game.auction;
      if (!auction) return false;
      return game.players.some((player) => {
        if (!player.isBot || player.bankrupt) return false;
        if (!auction.participants.includes(player.id)) return false;
        if (auction.passed.includes(player.id)) return false;
        return auction.highBidderId !== player.id;
      });
    }
    const player = currentPlayer();
    return Boolean(player && player.isBot && !player.bankrupt);
  }

  function clearBotTimer() {
    if (botTimer) window.clearTimeout(botTimer);
    botTimer = null;
    botDebtGiveUpFor = null;
    botLastAuctionKey = null;
  }

  function scheduleBotStep(delay = 500) {
    if (!online.active || !online.room || online.room.hostId !== online.playerId) return;
    if (!game || game.phase === "gameover") return;
    if (botTimer) return;
    if (!botNeedsDrive()) return;
    botTimer = window.setTimeout(() => {
      botTimer = null;
      runBotStep().catch((error) => {
        console.warn("Bot step failed", error);
        scheduleBotStep(900);
      });
    }, delay);
  }

  async function runBotStep() {
    if (!online.active || !online.room || online.room.hostId !== online.playerId) return;
    if (!game || game.phase === "gameover") return;
    if (botRunning) {
      scheduleBotStep(300);
      return;
    }

    if (game.phase === "auction") {
      if (botAuctionStep()) scheduleBotStep(700);
      return;
    }

    const player = currentPlayer();
    if (!player || !player.isBot || player.bankrupt) return;

    if (pendingDebt && pendingDebt.payerId === player.id) {
      if (botHandleDebtStep(player)) scheduleBotStep(650);
      return;
    }

    if (dom.genericModal.classList.contains("show")) {
      if (botHandleActionModal(player)) scheduleBotStep(700);
      return;
    }

    if (busy) {
      scheduleBotStep(450);
      return;
    }

    if (game.phase === "roll") {
      if (player.inJail && Number(player.pardonCards) > 0 && usePardonCardFor(player)) {
        scheduleBotStep(750);
        return;
      }
      botRunning = true;
      try {
        if (player.inJail) await rollFromJail(player);
        else await performNormalRoll(player);
      } finally {
        botRunning = false;
      }
      scheduleBotStep(750);
      return;
    }

    if (game.phase === "end") {
      botRunning = true;
      try {
        botBuildAssets(player);
        endTurn();
      } finally {
        botRunning = false;
      }
      scheduleBotStep(750);
      return;
    }

    // phase=action while dice/movement animation is still resolving: wait for it.
    scheduleBotStep(450);
  }

  function botHandleActionModal(player) {
    const buyBtn = document.getElementById("buyPropertyBtn");
    const skipBtn = document.getElementById("skipPropertyBtn");
    if (buyBtn || skipBtn) {
      const tile = tileById(player.pos);
      let shouldBuy = false;
      if (tile && ownableTile(tile) && buyBtn && !buyBtn.disabled) {
        const prop = getProperty(tile.id);
        const price = Number(tile.price) || 0;
        const completesGroup =
          Boolean(tile.country) &&
          countryTiles(tile.country).every(
            (item) => item.id === tile.id || getProperty(item.id).owner === player.id,
          );
        const reserve = completesGroup ? 20 : 100;
        shouldBuy = prop.owner === null && (player.cash - price >= reserve || (price <= 100 && player.cash >= price));
      }
      if (shouldBuy && buyBtn) {
        buyBtn.click();
        return true;
      }
      if (skipBtn) {
        skipBtn.click();
        return true;
      }
      return false;
    }
    return false;
  }

  function botHandleDebtStep(bot) {
    if (!pendingDebt || pendingDebt.payerId !== bot.id) return false;
    const confirmBankruptBtn = document.getElementById("confirmBankruptBtn");
    if (confirmBankruptBtn) {
      botDebtGiveUpFor = null;
      confirmBankruptBtn.click();
      return true;
    }
    const payBtn = document.getElementById("payDebtBtn");
    const manageBtn = document.getElementById("manageDebtAssetsBtn");
    const bankruptBtn = document.getElementById("declareBankruptBtn");
    if (payBtn) {
      if (!payBtn.disabled) {
        botDebtGiveUpFor = null;
        payBtn.click();
        return true;
      }
      if (botDebtGiveUpFor === bot.id && bankruptBtn) {
        bankruptBtn.click();
        return true;
      }
      if (manageBtn) {
        manageBtn.click();
        return true;
      }
      if (bankruptBtn) {
        bankruptBtn.click();
        return true;
      }
      return false;
    }
    // 欠款资产管理弹窗：卖房/抵押筹款，无法再筹款时返回欠款单并宣布破产。
    const assetButtons = Array.from(document.querySelectorAll("[data-asset-action]")).filter((button) => {
      const action = button.dataset.assetAction;
      return !button.disabled && (action === "sell" || action === "mortgage");
    });
    if (bot.cash >= pendingDebt.amount) {
      const returnBtn = document.getElementById("returnDebtBtn");
      if (returnBtn) {
        returnBtn.click();
        return true;
      }
      return false;
    }
    if (assetButtons.length) {
      assetButtons.sort(
        (a, b) =>
          (a.dataset.assetAction === "sell" ? 0 : 1) - (b.dataset.assetAction === "sell" ? 0 : 1),
      );
      assetButtons[0].click();
      return true;
    }
    botDebtGiveUpFor = bot.id;
    const returnBtn = document.getElementById("returnDebtBtn");
    if (returnBtn) {
      returnBtn.click();
      return true;
    }
    return false;
  }

  function botAuctionStep() {
    const auction = game?.auction;
    if (!auction) return false;
    const candidates = auction.participants.filter((id) => {
      const player = playerById(id);
      return (
        player &&
        player.isBot &&
        !player.bankrupt &&
        !auction.passed.includes(id) &&
        auction.highBidderId !== id
      );
    });
    if (!candidates.length) return false;
    const bot = playerById(candidates[0]);
    const tile = tileById(auction.propertyId);
    const price = Math.max(60, Number(tile?.price) || 120);
    const minimum = Math.max(1, Number(auction.highBid) + 1);
    const keep = Math.min(100, Math.floor(bot.cash * 0.25));
    const bidCap = Math.min(bot.cash, Math.max(0, Math.floor(price * 0.9)), Math.max(0, bot.cash - keep));
    const increment = price >= 250 ? 20 : price >= 150 ? 10 : 5;
    const desired = Math.min(bidCap, Math.max(minimum, Number(auction.highBid) + increment));
    if (bidCap >= minimum && desired >= minimum && desired > auction.highBid && desired <= bot.cash) {
      placeAuctionBid(desired, bot.id);
    } else {
      passAuction(bot.id);
    }
    return true;
  }

  function botBuildAssets(bot) {
    if (!bot || pendingDebt) return false;
    let built = false;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const options = ownedTiles(bot.id).filter(
        (tile) => canBuildOnTile(bot, tile) && bot.cash - tile.houseCost >= 120,
      );
      if (!options.length) break;
      options.sort((a, b) => a.houseCost - b.houseCost || a.id - b.id);
      const tile = options[0];
      const prop = getProperty(tile.id);
      bot.cash -= tile.houseCost;
      prop.houses += 1;
      setEffect("building", { tileId: tile.id, playerId: bot.id, amount: tile.houseCost });
      addLog(
        `${bot.name} 在 ${tile.name} ${prop.houses === 5 ? "建成旅馆" : `建成第 ${prop.houses} 栋房屋`}，支付 ${money(tile.houseCost)}。`,
      );
      built = true;
    }
    if (built) {
      saveGame();
      renderAll();
    }
    return built;
  }

  function advanceToNextPlayer() {
    if (!game) return;
    const oldIndex = game.currentPlayerIndex;
    let nextIndex = oldIndex;
    for (let step = 0; step < game.players.length; step += 1) {
      nextIndex = (nextIndex + 1) % game.players.length;
      if (!game.players[nextIndex].bankrupt) break;
    }
    if (nextIndex <= oldIndex) game.round += 1;
    game.currentPlayerIndex = nextIndex;
    game.phase = "roll";
    game.doubles = 0;
  }

  function finishGame() {
    const alive = alivePlayers();
    const winner = alive[0] || null;
    playSound("win");
    game.phase = "gameover";
    game.winnerId = winner ? winner.id : null;
    pendingDebt = null;
    hideGeneric();
    // 终局最后一个资产采样点：与终局排行榜展示的最终净资产同口径。
    captureStatsHistory();
    saveGame();
    renderAll();
    openWinnerModal();
  }

  // ---------------------------------------------------------------------------
  // 终局统计界面（内联 SVG 自绘财产曲线，不依赖任何外部图表库/CDN）
  // ---------------------------------------------------------------------------
  const STATS_TILE_TYPE_TEXT = {
    property: "城市地产",
    transport: "机场",
    utility: "公司",
    tax: "税格",
    card: "惊喜",
    fund: "宝箱",
    jail: "监狱",
    start: "起点",
    parking: "休假",
    gotojail: "前往监狱",
  };

  function statsTileMeta(tile) {
    if (tile?.country && COUNTRIES[tile.country]) return `${COUNTRIES[tile.country].name} · 城市`;
    return STATS_TILE_TYPE_TEXT[tile?.type] || "特殊格";
  }

  function formatAxisMoney(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "$0";
    const abs = Math.abs(number);
    if (abs >= 1e9) return `$${(number / 1e9).toFixed(abs % 1e9 === 0 ? 0 : 1)}B`;
    if (abs >= 1e6) return `$${(number / 1e6).toFixed(abs % 1e6 === 0 ? 0 : 1)}M`;
    if (abs >= 1000) return `$${(number / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
    if (abs >= 10) return `$${Math.round(number)}`;
    const rounded = Math.round(number * 10) / 10;
    return `$${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}`;
  }

  function niceAxisStep(raw) {
    if (!Number.isFinite(raw) || raw <= 0) return 1;
    const power = Math.pow(10, Math.floor(Math.log10(raw)));
    const fraction = raw / power;
    let nice;
    if (fraction <= 1) nice = 1;
    else if (fraction <= 2) nice = 2;
    else if (fraction <= 2.5) nice = 2.5;
    else if (fraction <= 5) nice = 5;
    else nice = 10;
    return nice * power;
  }

  function niceMoneyDomain(minValue, maxValue) {
    let min = Number.isFinite(minValue) ? Math.max(0, minValue) : 0;
    let max = Number.isFinite(maxValue) ? Math.max(min, maxValue) : min;
    if (min === max) {
      if (min === 0) return { min: 0, max: 1000, ticks: [0, 250, 500, 750, 1000] };
      const equalPad = Math.max(100, Math.abs(min) * 0.1);
      min = Math.max(0, min - equalPad);
      max += equalPad;
    } else {
      const pad = Math.max(1, (max - min) * 0.08);
      min = Math.max(0, min - pad);
      max += pad;
    }
    const step = niceAxisStep((max - min) / 4);
    const niceMin = Math.max(0, Math.floor(min / step) * step);
    let niceMax = Math.ceil(max / step) * step;
    if (niceMax <= niceMin) niceMax = niceMin + step;
    const ticks = [];
    for (let value = niceMin; value <= niceMax + step * 1e-6 && ticks.length < 9; value += step) {
      ticks.push(Math.round(value * 1000) / 1000);
    }
    return { min: niceMin, max: niceMax, ticks };
  }

  function pickXTickIndices(count, maxTicks) {
    if (count <= 1) return [0];
    const total = Math.max(2, Math.min(count, maxTicks));
    const indices = [];
    for (let index = 0; index < total; index += 1) {
      const position = Math.round((index * (count - 1)) / (total - 1));
      if (!indices.includes(position)) indices.push(position);
    }
    return indices;
  }

  // 根据视口计算 SVG 的 viewBox 宽度，使手机端 390px 下也能以约 1:1 比例渲染 10—11px 刻度文字。
  function statsChartWidth() {
    const viewport = Math.max(280, Number(window.innerWidth) || 1024);
    if (viewport <= 720) return Math.max(200, viewport - 72);
    return Math.max(360, Math.min(880, viewport - 92));
  }

  function buildStatsChartHtml(players, history) {
    const width = statsChartWidth();
    const height = width < 420 ? 256 : 304;
    const safePlayers = Array.isArray(players) ? players : [];
    const safeHistory = Array.isArray(history) ? history : [];
    if (!safePlayers.length) {
      return {
        html: '<div class="stats-chart-empty">本局没有可绘制的玩家财产数据。</div>',
        width,
        pointCount: safeHistory.length,
      };
    }
    const points = safeHistory.length
      ? safeHistory
      : [{ t: 0, round: 1, values: {} }];
    const lastIndex = points.length - 1;
    const series = safePlayers.map((player) => {
      const color = playerColor(player);
      return {
        id: player.id,
        name: String(player.name ?? "玩家"),
        color,
        isBot: Boolean(player.isBot),
        bankrupt: Boolean(player.bankrupt),
        values: points.map((point) => {
          const raw = point.values && typeof point.values === "object" ? point.values[player.id] : 0;
          const value = Number(raw);
          return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
        }),
      };
    });
    let minValue = Infinity;
    let maxValue = -Infinity;
    series.forEach((item) => {
      item.values.forEach((value) => {
        if (value < minValue) minValue = value;
        if (value > maxValue) maxValue = value;
      });
    });
    if (!Number.isFinite(minValue) || !Number.isFinite(maxValue)) {
      minValue = 0;
      maxValue = 0;
    }
    const domain = niceMoneyDomain(minValue, maxValue);
    const count = points.length;
    const short = width < 420;
    const margin = { top: 18, right: short ? 12 : 18, bottom: 38, left: short ? 48 : 60 };
    const plotWidth = Math.max(40, width - margin.left - margin.right);
    const plotHeight = Math.max(80, height - margin.top - margin.bottom);
    const rawX = points.map((point, index) => {
      const t = Number(point.t);
      return Number.isFinite(t) ? t : index;
    });
    const tSpan = count > 1 ? rawX[count - 1] - rawX[0] : 0;
    const useT = count > 1 && tSpan > 0;
    const xPositions = points.map((_, index) => {
      if (count === 1) return margin.left + plotWidth / 2;
      const fraction = useT ? (rawX[index] - rawX[0]) / tSpan : index / (count - 1);
      return margin.left + Math.min(1, Math.max(0, fraction)) * plotWidth;
    });
    const yOf = (value) => {
      const span = domain.max - domain.min || 1;
      const clamped = Math.min(domain.max, Math.max(domain.min, value));
      return margin.top + plotHeight - ((clamped - domain.min) / span) * plotHeight;
    };
    const parts = [];
    parts.push(
      `<svg class="stats-chart-svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="每位玩家的净资产变化折线图：横轴为回合或行动序号，纵轴为净资产" preserveAspectRatio="xMidYMid meet" data-chart-width="${width}">`,
    );
    domain.ticks.forEach((tick) => {
      const y = yOf(tick).toFixed(1);
      parts.push(
        `<line class="stats-grid-line" x1="${margin.left}" y1="${y}" x2="${(width - margin.right).toFixed(1)}" y2="${y}" stroke="rgba(255,255,255,0.08)" stroke-width="1"></line>`,
      );
      parts.push(
        `<text class="stats-axis-label stats-y-tick" x="${(margin.left - 8).toFixed(1)}" y="${(Number(y) + 4).toFixed(1)}" text-anchor="end" font-size="${short ? 10.5 : 11}" fill="#b0a3c5">${escapeHtml(formatAxisMoney(tick))}</text>`,
      );
    });
    parts.push(
      `<line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${(margin.top + plotHeight).toFixed(1)}" stroke="rgba(255,255,255,0.18)" stroke-width="1"></line>`,
    );
    parts.push(
      `<line x1="${margin.left}" y1="${(margin.top + plotHeight).toFixed(1)}" x2="${(margin.left + plotWidth).toFixed(1)}" y2="${(margin.top + plotHeight).toFixed(1)}" stroke="rgba(255,255,255,0.18)" stroke-width="1"></line>`,
    );
    const maxXTicks = short ? 3 : width < 640 ? 4 : 5;
    const tickIndices = pickXTickIndices(count, maxXTicks);
    const usedLabels = new Set();
    tickIndices.forEach((index, order) => {
      const point = points[index];
      let label;
      if (count === 1) label = "开局 · 终局";
      else if (index === 0) label = "开局";
      else if (index === count - 1) label = "终局";
      else {
        label = `第 ${Math.max(1, Math.round(Number(point.round) || 1))} 回合`;
        if (usedLabels.has(label)) {
          const t = Number.isFinite(Number(point.t)) ? Math.round(Number(point.t)) : index;
          label = `行动 #${t}`;
        }
      }
      usedLabels.add(label);
      let anchor = "middle";
      if (count > 1 && order === 0) anchor = "start";
      else if (count > 1 && order === tickIndices.length - 1) anchor = "end";
      const x = xPositions[index].toFixed(1);
      parts.push(
        `<line x1="${x}" y1="${(margin.top + plotHeight).toFixed(1)}" x2="${x}" y2="${(margin.top + plotHeight + 4).toFixed(1)}" stroke="rgba(255,255,255,0.22)" stroke-width="1"></line>`,
      );
      parts.push(
        `<text class="stats-axis-label stats-x-tick" x="${x}" y="${(height - 12).toFixed(1)}" text-anchor="${anchor}" font-size="${short ? 10.5 : 11}" fill="#b0a3c5">${escapeHtml(label)}</text>`,
      );
    });
    series.forEach((item) => {
      const coords = item.values.map((value, index) => `${xPositions[index].toFixed(1)},${yOf(value).toFixed(1)}`);
      parts.push(`<g class="stats-series" data-player-id="${item.id}">`);
      if (count > 1) {
        parts.push(
          `<polyline class="stats-line" data-player-id="${item.id}" data-player-color="${item.color}" fill="none" stroke="${item.color}" stroke-width="${short ? 2.2 : 2.6}" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(" ")}"></polyline>`,
        );
      }
      const dotIndices = new Set();
      if (count <= 24) {
        for (let index = 0; index < count; index += 1) dotIndices.add(index);
      } else {
        dotIndices.add(0);
        dotIndices.add(count - 1);
      }
      dotIndices.forEach((index) => {
        const value = item.values[index];
        const isFinal = index === count - 1;
        const radius = isFinal ? (short ? 3.6 : 4.2) : short ? 2.5 : 2.8;
        const point = points[index];
        const t = Number.isFinite(Number(point.t)) ? Math.round(Number(point.t)) : index;
        const round = Math.max(1, Math.round(Number(point.round) || 1));
        const title = isFinal || count <= 24
          ? `<title>${escapeHtml(`${item.name} · 第 ${round} 回合（行动 #${t}） · ${money(value)}`)}</title>`
          : "";
        parts.push(
          `<circle class="stats-dot${isFinal ? " is-final" : ""}" data-player-id="${item.id}" cx="${xPositions[index].toFixed(1)}" cy="${yOf(value).toFixed(1)}" r="${radius}" fill="${item.color}" stroke="#191321" stroke-width="${isFinal ? 1.6 : 1}">${title}</circle>`,
        );
      });
      parts.push("</g>");
    });
    parts.push("</svg>");
    const legend = series
      .map((item) => {
        const finalValue = item.values[lastIndex] || 0;
        return `<div class="stats-legend-item" data-player-id="${item.id}" data-player-color="${item.color}">
          <span class="stats-legend-swatch" style="--legend-color:${item.color}" aria-hidden="true"></span>
          <span class="stats-legend-name">${escapeHtml(item.name)}${item.isBot ? '<em class="stats-legend-bot">机器人</em>' : ""}</span>
          <strong class="stats-legend-value">${money(finalValue)}</strong>
          ${item.bankrupt ? '<span class="stats-legend-bankrupt">已破产</span>' : ""}
        </div>`;
      })
      .join("");
    return {
      html: `<div class="stats-chart-wrap" data-chart-width="${width}">${parts.join("")}</div>
        <div class="stats-chart-legend" aria-label="图例：玩家与线色">${legend}</div>`,
      width,
      pointCount: count,
    };
  }

  function buildLeaderboardData(winnerId) {
    const rows = (game?.players || []).map((player, order) => {
      const tiles = ownedTiles(player.id);
      return {
        id: player.id,
        name: String(player.name ?? "玩家"),
        color: playerColor(player),
        cash: Math.max(0, Math.round(Number(player.cash) || 0)),
        worth: Math.max(0, Math.round(netWorth(player.id))),
        propertyCount: tiles.length,
        houseCount: tiles.reduce((sum, tile) => sum + (Number(getProperty(tile.id).houses) || 0), 0),
        bankrupt: player.bankrupt === true,
        isBot: player.isBot === true,
        isWinner: player.id === winnerId,
        order,
      };
    });
    rows.sort((a, b) => {
      if (b.worth !== a.worth) return b.worth - a.worth;
      if (a.bankrupt !== b.bankrupt) return Number(a.bankrupt) - Number(b.bankrupt);
      return a.order - b.order;
    });
    let previousWorth = null;
    let previousRank = 0;
    rows.forEach((row, index) => {
      if (previousWorth === null || row.worth !== previousWorth) {
        previousRank = index + 1;
        previousWorth = row.worth;
      }
      row.rank = previousRank;
    });
    return rows;
  }

  function openWinnerModal() {
    if (!game || game.phase !== "gameover") return;
    const players = Array.isArray(game.players) ? game.players : [];
    const alive = alivePlayers();
    const winner =
      (game.winnerId !== null && game.winnerId !== undefined ? playerById(game.winnerId) : null) ||
      (alive.length === 1 ? alive[0] : null);
    const winnerId = winner ? winner.id : null;
    const assets = winner ? ownedTiles(winner.id) : [];
    const isOnline = online.active;
    const isSelf = Boolean(winner && isOnline && winner.id === online.playerId);
    const isHost = !isOnline || online.room?.hostId === online.playerId;
    const canRestart = isHost;
    const title = winner ? (isSelf ? "你赢下了本局" : `${winner.name}赢下本局`) : "本局结束";
    const subtitle = winner
      ? isSelf
        ? "其他玩家都已破产出局。你在这张棋盘上守住了最后的现金流。"
        : `其他玩家都已破产出局，${winner.name}赢得了本局。`
      : "本局没有产生胜者，终局统计如下。";

    // 展示层同样走一遍白名单清洗（不修改 game.stats），保证任何来源的 stats 都不会把非法值带进 DOM。
    const stats = ensureStats();
    const currentValues = currentNetWorthValues();
    const modelStats = TycoonStats.sanitizeStats(stats, players, {
      round: Math.max(1, Math.floor(Number(game.round) || 1)),
      values: currentValues,
    });
    const history = modelStats.history.map((point) => ({
      t: point.t,
      round: point.round,
      values: { ...point.values },
    }));
    if (players.length && history.length) {
      const lastPoint = history[history.length - 1];
      const finalMatches = players.every(
        (player) => Number(lastPoint.values?.[player.id] ?? 0) === Number(currentValues[player.id] ?? 0),
      );
      if (!finalMatches) {
        // 旧快照/不完整历史：图表补一个“终局”点，使曲线终值始终与终局排行榜的最终净资产一致。
        history.push({
          t: Math.min(1000000000, (Number(lastPoint.t) || 0) + 1),
          round: Math.max(1, Math.floor(Number(game.round) || 1)),
          values: { ...currentValues },
        });
        if (history.length > TycoonStats.MAX_HISTORY) history.splice(1, 1);
      }
    }

    const leaderboard = buildLeaderboardData(winnerId);
    const leaderboardHtml = leaderboard.length
      ? leaderboard
          .map(
            (row) => `
              <div class="stats-rank-row${row.isWinner ? " is-winner" : ""}${row.bankrupt ? " is-bankrupt" : ""}" role="row" data-player-id="${row.id}" data-rank="${row.rank}" data-worth="${row.worth}" data-player-name="${escapeHtml(row.name)}">
                <span class="stats-rank-no" role="cell"><small>#</small>${row.rank}</span>
                <div class="stats-rank-player" role="cell">
                  <span class="stats-player-dot" style="--player-color:${row.color}" aria-hidden="true"></span>
                  <strong>${escapeHtml(row.name)}</strong>
                  ${row.isWinner ? '<span class="stats-badge is-winner">获胜</span>' : ""}
                  ${row.bankrupt ? '<span class="stats-badge is-bankrupt">破产</span>' : ""}
                  ${row.isBot ? '<span class="stats-badge is-bot">机器人</span>' : ""}
                </div>
                <div class="stats-rank-worth" role="cell"><strong>${money(row.worth)}</strong><small>最终净资产</small></div>
                <div class="stats-rank-meta" role="cell">
                  <span>现金 <b>${money(row.cash)}</b></span>
                  <span>地产 <b>${row.propertyCount} 处</b></span>
                  <span>建筑 <b>${row.houseCount} 级</b></span>
                </div>
              </div>`,
          )
          .join("")
      : '<div class="stats-empty">本局没有玩家数据。</div>';

    const tileRows = TycoonStats.rankTiles(modelStats, BOARD);
    const maxTileCount = tileRows.reduce((top, row) => Math.max(top, row.count), 0);
    const totalArrivals = tileRows.reduce((sum, row) => sum + row.count, 0);
    const tileRowsHtml = tileRows
      .map((row, index) => {
        const tile = BOARD[row.tileId] || {};
        const percent = maxTileCount > 0 ? Math.max(0, Math.min(100, (row.count / maxTileCount) * 100)) : 0;
        return `<div class="stats-tile-row${row.count === 0 ? " is-zero" : ""}" role="listitem" data-tile-id="${row.tileId}" data-tile-name="${escapeHtml(row.name)}" data-count="${row.count}">
          <span class="stats-tile-rank">${index + 1}</span>
          <span class="stats-tile-name"><strong>${escapeHtml(row.name || "未知地点")}</strong><small>${escapeHtml(statsTileMeta(tile))}</small></span>
          <span class="stats-tile-bar" aria-hidden="true"><i style="width:${percent.toFixed(1)}%"></i></span>
          <span class="stats-tile-count"><strong>${row.count}</strong><small>次</small></span>
        </div>`;
      })
      .join("");

    const jail = TycoonStats.jailLeaderboard(modelStats, players);
    const jailCountsHtml = jail.rows
      .map((row) => {
        const player = playerById(row.id);
        const name = String(player?.name ?? row.name ?? "玩家");
        return `<span class="stats-jail-count" data-player-id="${row.id}"><i style="--jail-count-color:${playerColor(player || row)}" aria-hidden="true"></i>${escapeHtml(name)} <strong>${row.count}</strong></span>`;
      })
      .join("");
    let jailHeroHtml;
    if (jail.allZero) {
      jailHeroHtml = `
        <div class="stats-jail-empty">
          <span class="stats-jail-empty-icon" aria-hidden="true">${icon("shield")}</span>
          <strong>本局无人入狱</strong>
          <p>全员入狱次数都是 0，监狱之王空缺；路过或探监不算入狱。</p>
        </div>`;
    } else {
      const leaders = jail.leaders.map((row) => {
        const player = playerById(row.id) || row;
        return {
          id: row.id,
          name: String(player.name ?? "玩家"),
          color: playerColor(player),
          initials: playerInitials(player.name),
        };
      });
      const names = leaders.map((item) => escapeHtml(item.name)).join("、");
      const avatars = leaders
        .map(
          (item) =>
            `<span class="stats-jail-avatar" style="--jail-color:${item.color}" aria-hidden="true">${escapeHtml(item.initials)}</span>`,
        )
        .join("");
      jailHeroHtml = `
        <div class="stats-jail-hero">
          <div class="stats-jail-avatars">${avatars}</div>
          <div class="stats-jail-copy">
            <span class="stats-jail-kicker">${jail.tied ? "并列监狱之王" : "监狱之王"}</span>
            <strong class="stats-jail-names">${names}</strong>
            <span class="stats-jail-count-line">${jail.tied ? `各被送进监狱 <b>${jail.max}</b> 次` : `被送进监狱 <b>${jail.max}</b> 次`}</span>
          </div>
        </div>`;
    }

    const chart = buildStatsChartHtml(players, history);
    const statsMarkup = `
      <section class="match-stats" id="matchStats" aria-label="本局统计">
        <header class="match-stats-head">
          <div>
            <span class="match-stats-kicker">MATCH REPORT</span>
            <h3 class="match-stats-title">本局统计</h3>
          </div>
          <div class="match-stats-summary">
            <span>第 ${Math.max(1, Math.floor(Number(game.round) || 1))} 回合结束</span>
            <span>${history.length} 个采样点</span>
            <span>${totalArrivals} 次落点停留</span>
          </div>
        </header>

        <section class="stats-card stats-leaderboard" id="statsLeaderboard" aria-labelledby="statsLeaderboardTitle">
          <div class="stats-card-head">
            <h4 id="statsLeaderboardTitle">${icon("trophy")}终局排行榜</h4>
            <span>按最终净资产从高到低 · 现金与地产数量为终局值</span>
          </div>
          <div class="stats-rank-list" role="table" aria-label="终局排行榜">${leaderboardHtml}</div>
        </section>

        <section class="stats-card stats-chart-card" id="statsNetWorthChart" aria-labelledby="statsChartTitle">
          <div class="stats-card-head">
            <h4 id="statsChartTitle">${icon("chart-column")}每位玩家的财产曲线</h4>
            <span>每种棋子颜色一条线 · 带终值与图例</span>
          </div>
          <p class="stats-chart-caption">横轴：回合 / 行动序号（开局 → 终局） · 纵轴：净资产（美元）</p>
          ${chart.html}
        </section>

        <div class="stats-lower-grid">
          <section class="stats-card stats-jail-card" id="statsJailKing" aria-labelledby="statsJailTitle">
            <div class="stats-card-head">
              <h4 id="statsJailTitle">${icon("shield-alert")}监狱之王</h4>
              <span>仅统计真正被送进监狱的次数</span>
            </div>
            ${jailHeroHtml}
            ${jail.rows.length ? `<div class="stats-jail-counts" aria-label="全员入狱次数">${jailCountsHtml}</div>` : ""}
            <p class="stats-card-note">前往监狱格、卡牌“税务稽查”和连续三次对子等真正入狱才 +1；路过/探监不计。</p>
          </section>

          <section class="stats-card stats-tile-card" id="statsTileRanking" aria-labelledby="statsTileTitle">
            <div class="stats-card-head">
              <h4 id="statsTileTitle">${icon("map-pin")}地点到达次数排行</h4>
              <span>移动结束落在格子上才计数，经过不算（共 40 格）</span>
            </div>
            <div class="stats-tile-list" id="statsTileList" role="list" tabindex="0" aria-label="地点到达次数排行，共 ${tileRows.length} 个地点，可上下滚动">${tileRowsHtml}</div>
          </section>
        </div>

        <p class="stats-footnote">采集口径：落点次数含掷骰、卡牌移动与入狱落点（机器人同样计数，经过不算）；财产曲线在开局、每次掷骰/落点结算、结束回合、破产与终局时采样，最多保留 ${TycoonStats.MAX_HISTORY} 个点；统计仅保存数字与 id，随棋局快照同步并由服务端/云端房主清洗。</p>
      </section>`;

    showGeneric(
      `
        <div class="winner-panel endgame-panel">
          <div class="winner-hero">
            <div class="winner-crown">${icon(winner ? "crown" : "flag")}</div>
            <span class="modal-kicker">${winner ? "WINNER · MATCH REPORT" : "MATCH COMPLETE"}</span>
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(subtitle)}</p>
            ${
              winner
                ? `<div class="winner-stats">
                    <div class="winner-stat"><strong>${money(winner.cash)}</strong><span>剩余现金</span></div>
                    <div class="winner-stat"><strong>${assets.length}</strong><span>持有产业</span></div>
                    <div class="winner-stat"><strong>${money(netWorth(winner.id))}</strong><span>总净资产</span></div>
                  </div>`
                : ""
            }
            <div class="modal-actions endgame-actions">
              ${
                canRestart
                  ? '<button class="modal-button accent" id="winnerNewGameBtn" type="button">再开一局</button>'
                  : ""
              }
              ${
                winner
                  ? `<button class="${canRestart ? "modal-button ghost" : "modal-button accent"}" id="winnerViewAssetsBtn" type="button">查看资产</button>`
                  : ""
              }
              <button class="modal-button ghost" id="winnerCloseStatsBtn" type="button">关闭统计</button>
            </div>
            ${canRestart ? "" : '<p class="modal-subtitle winner-wait-note">等待房主开始新一局… 关闭后可通过顶栏“本局统计”再次打开。</p>'}
            ${canRestart ? '<p class="modal-subtitle winner-reopen-note">关闭后可通过顶栏“本局统计”再次打开。</p>' : ""}
          </div>
          ${statsMarkup}
        </div>
      `,
      { dismissible: true, mode: "winner", cardClass: "stats-modal-card" },
    );
    bind("winnerNewGameBtn", "click", () => {
      if (!online.active) {
        hideGeneric();
        openSetup({ preserveNames: true });
        return;
      }
      showGeneric(
        `
          <div class="modal-title-row">
            <span class="modal-kicker">RESTART GAME</span>
            <h2 class="modal-title">用当前玩家重新开始？</h2>
            <p class="modal-subtitle">会立即开始一局新游戏：相同玩家、新棋盘和初始资金，本局结算与地产归属都会清除。</p>
          </div>
          <div class="modal-actions">
            <button class="modal-button accent" id="confirmWinnerRestartBtn" type="button">确认重新开始</button>
            <button class="modal-button ghost" id="cancelWinnerRestartBtn" type="button">取消</button>
          </div>
        `,
        { dismissible: false, mode: "winner" },
      );
      bind("confirmWinnerRestartBtn", "click", () => {
        hideGeneric();
        window.OnlineClient.send({ type: "restart_room" });
      });
      bind("cancelWinnerRestartBtn", "click", () => openWinnerModal());
    });
    if (winner) bind("winnerViewAssetsBtn", "click", () => openAssetsModal(winner.id));
    bind("winnerCloseStatsBtn", "click", () => hideGeneric());
  }

  function openRulesModal() {
    const settings = game
      ? gameSettings()
      : online.active && online.room
        ? normalizeGameSettings(online.room.settings)
        : DEFAULT_GAME_SETTINGS;
    const ruleChip = (label, enabled) =>
      `<span class="${enabled ? "" : "is-off"}">${icon(enabled ? "check" : "x")}${escapeHtml(label)}</span>`;
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">HOW TO PLAY</span>
          <h2 class="modal-title">游戏规则</h2>
          <p class="modal-subtitle">经典地产交易玩法，2—8 人在线房间，每个人只控制自己的角色。</p>
        </div>
        <div class="rule-summary-chips" aria-label="当前房间规则">
          <span>${icon("wallet-cards")}启动资金 ${money(settings.startCash)}</span>
          ${ruleChip("成套租金 ×2", settings.rentDouble)}
          ${ruleChip("度假金池", settings.vacationCash)}
          ${ruleChip("允许抵押", settings.allowMortgage)}
          ${ruleChip("均建房屋", settings.evenBuild)}
          ${ruleChip("随机先手", settings.randomFirstPlayer)}
          ${ruleChip("购买转拍卖", settings.auction)}
          ${ruleChip("监狱收租", settings.jailCollectRent)}
        </div>
        <div class="help-grid">
          <div class="help-item">${icon("dices")}<strong>移动与奖励</strong><p>掷两颗骰子沿棋盘前进。经过起点领取 $200，停在起点领取 $300；掷出对子可再掷一次，连续三次对子直接入狱。</p></div>
          <div class="help-item">${icon("landmark")}<strong>买地与收租</strong><p>停在无主产业上可选择购买。其他玩家停到时支付租金；${settings.rentDouble ? "本局同一国家空城成套时租金翻倍。" : "本局同一国家空城成套时不额外翻倍。"}</p></div>
          <div class="help-item">${icon("plane")}<strong>机场与公司</strong><p>机场价格 $200，持有 1 / 2 / 3 / 4 座时租金分别为 $25 / $50 / $100 / $200；公司价格 $150，持有一家时租金为骰子点数 × 4，持有两家时为 × 10。</p></div>
          <div class="help-item">${icon("receipt")}<strong>税格与特殊格</strong><p>收益税为当前现金的 10%，奢侈税 $75。宝箱与惊喜分别从对应牌堆抽牌，抽到后立即执行并记入本局动态。</p></div>
          <div class="help-item">${icon("sparkles")}<strong>卡牌牌组</strong><p>棋盘采用 RichUp Classic 世界城市棋盘（8 个国家/色组）；宝箱 / 惊喜牌组为自定义 9+9 张（含免罪卡），并非官方牌组。免罪卡会保留在手牌，可在入狱时使用一次立即出狱。</p></div>
          <div class="help-item">${icon("building-2")}<strong>建房与旅馆</strong><p>整组持有且没有抵押时，${settings.evenBuild ? "同一组房屋必须按均建规则逐级建设。" : "本局关闭均建限制，可以集中发展单块地产。"}第 5 级建筑为旅馆，租金大幅提高。</p></div>
          <div class="help-item">${icon("handshake")}<strong>玩家交易</strong><p>现金和地产可以自由交换。带建筑的产业不能直接交易，需要先卖掉房屋。</p></div>
          <div class="help-item">${icon("shield")}<strong>监狱</strong><p>入狱后最多尝试三回合掷出对子，也可以立即支付 $50 保释。${
            settings.jailCollectRent
              ? "本局开启监狱收租，业主在监狱中仍可收取名下产业租金。"
              : "本局关闭监狱收租，业主在监狱期间暂停收取租金。"
          }</p></div>
          <div class="help-item">${icon("lock-keyhole")}<strong>抵押与破产</strong><p>${settings.allowMortgage ? "本局开放抵押：可按地价一半抵押，赎回需支付 55%。" : "本局关闭抵押，只能用现金、卖房或交易筹资。"}无法结清欠款时，可以宣布破产并转移资产。</p></div>
          <div class="help-item">${icon("banknote")}<strong>度假金池</strong><p>${settings.vacationCash ? "本局税款和银行费用（含延期结清的欠款）会进入度假金池，停在休假格可领取全部余额。" : "本局不启用度假金池：税款和银行费用直接归银行，停在休假格没有额外奖惩。"}</p></div>
        </div>
        <div class="modal-actions">
          <button class="modal-button dark" id="closeRulesBtn" type="button">知道了</button>
        </div>
      `,
    );
    bind("closeRulesBtn", "click", () => hideGeneric());
  }

  function showToast(message, iconName = "sparkles") {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `${icon(iconName)}<span>${escapeHtml(message)}</span>`;
    dom.toastStack.appendChild(toast);
    refreshIcons();
    window.setTimeout(() => {
      toast.classList.add("out");
      window.setTimeout(() => toast.remove(), 190);
    }, 3000);
  }

  function transportLabel(mode) {
    if (mode === "realtime") return "实时连接";
    if (mode === "cloud") return "云端连接";
    return "跨网兼容";
  }

  // 云端模式（公共 MQTT / 静态托管）没有服务端鉴权：在入口、房间与顶栏明确提示安全边界。
  function ensureCloudNotice() {
    if (dom.cloudRiskNotice) return;
    const notice = document.createElement("div");
    notice.id = "cloudRiskNotice";
    notice.className = "cloud-risk-notice";
    notice.hidden = true;
    notice.setAttribute("role", "note");
    notice.style.cssText =
      "display:flex;gap:6px;align-items:flex-start;margin-top:10px;padding:8px 10px;border:1px solid rgba(219,68,55,.45);border-radius:6px;font-size:11px;line-height:1.5;";
    notice.innerHTML = `${icon("triangle-alert")}<span>休闲云模式：由房主客户端执行棋局，公共 MQTT 主题上的消息可能被旁观者看到，没有服务端级防作弊/隐私保护。重要对局请使用 Node 服务器。</span>`;
    if (dom.onlineStatusBar?.parentNode) {
      dom.onlineStatusBar.parentNode.insertBefore(notice, dom.onlineStatusBar.nextSibling);
    } else {
      dom.setupModal?.querySelector(".setup-form")?.appendChild(notice);
    }
    dom.cloudRiskNotice = notice;

    const chip = document.createElement("span");
    chip.id = "cloudRiskChip";
    chip.className = "cloud-risk-chip";
    chip.hidden = true;
    chip.title = "休闲云模式：无服务端防作弊与隐私保护；重要对局请使用 Node 服务器。";
    chip.textContent = "休闲云 · 无防作弊";
    chip.style.cssText =
      "display:inline-flex;align-items:center;padding:3px 8px;border:1px solid rgba(219,68,55,.4);border-radius:999px;font-size:10px;font-weight:800;white-space:nowrap;";
    if (dom.connectionPill?.parentNode) {
      dom.connectionPill.parentNode.insertBefore(chip, dom.connectionPill);
    } else {
      dom.topbarActionsFallback?.appendChild(chip);
    }
    dom.cloudRiskChip = chip;
  }

  function updateCloudNotice() {
    const cloud = window.OnlineClient?.mode === "cloud";
    if (dom.cloudRiskNotice) dom.cloudRiskNotice.hidden = !cloud;
    if (dom.cloudRiskChip) {
      dom.cloudRiskChip.hidden = !cloud;
      const hostPlayer = online.room?.players?.find((player) => player.id === online.room.hostId);
      const hostOffline = Boolean(cloud && online.active && hostPlayer && hostPlayer.connected === false);
      dom.cloudRiskChip.textContent = hostOffline ? "休闲云 · 房主离线" : "休闲云 · 无防作弊";
    }
  }

  function setConnectionStatus(state, label, mode = online.mode) {
    online.connected = state === "online";
    online.mode = mode || "idle";
    dom.connectionPill.dataset.state = state;
    dom.connectionPill.dataset.mode = online.mode;
    // 房间号已经在 sessionChip 中显示；连接胶囊只保留连接方式/状态，避免桌面顶栏重复同一房间号。
    dom.connectionLabel.textContent = state === "online" && online.active ? transportLabel(online.mode) : label;
    dom.connectionPill.title =
      state === "online"
        ? transportLabel(online.mode)
        : label;
    dom.networkModeBadge.dataset.mode = state === "online" ? online.mode : state;
    dom.networkModeLabel.textContent =
      state === "online" ? transportLabel(online.mode) : label;
    dom.onlineStatusBar.classList.toggle("online", state === "online");
    dom.onlineStatusBar.classList.toggle("offline", state === "offline");
    dom.onlineStatusText.textContent =
      state === "online"
        ? online.active
          ? `已加入房间 ${online.room?.code || ""} · ${transportLabel(online.mode)}`
          : `服务器已连接 · ${transportLabel(online.mode)}`
        : state === "connecting"
          ? "正在连接游戏服务器…"
          : "连接中断，正在自动重连…";
    [dom.createRoomBtn, dom.joinRoomBtn].forEach((button) => {
      if (button) button.disabled = state !== "online";
    });
    updateCloudNotice();
  }

  async function connectRealtime() {
    setConnectionStatus("connecting", "连接中");
    try {
      await window.OnlineClient.connect();
      setConnectionStatus(
        "online",
        online.active ? `房间 ${online.room?.code || ""}` : "在线",
        window.OnlineClient.mode,
      );
    } catch {
      setConnectionStatus("offline", "连接失败");
    }
  }

  function showFormError(message = "") {
    dom.onlineFormError.hidden = !message;
    dom.onlineFormError.textContent = message;
  }

  function renderColorPicker() {
    if (!dom.playerColorPicker) return;
    const selected = paletteColor(online.selectedColor) || COLORS[0];
    const used = online.usedColors instanceof Set ? online.usedColors : new Set();
    dom.playerColorPicker.querySelectorAll("[data-player-color]").forEach((button) => {
      const color = paletteColor(button.dataset.playerColor);
      const unavailable = used.has(color);
      const active = color === selected && !unavailable;
      button.classList.toggle("is-selected", active);
      button.classList.toggle("is-unavailable", unavailable);
      button.disabled = unavailable;
      button.setAttribute("aria-checked", String(active));
      button.title = unavailable ? "这个颜色已被其他玩家选择" : (COLOR_NAMES[COLORS.indexOf(color)] || "玩家颜色");
    });
    if (dom.selectedColorName) {
      const index = COLORS.indexOf(selected);
      dom.selectedColorName.textContent = COLOR_NAMES[index] || "玩家颜色";
      dom.selectedColorName.style.setProperty("--selected-color", selected);
    }
  }

  function selectOnlineColor(value, persist = true) {
    const color = paletteColor(value);
    if (!color || online.usedColors?.has(color)) return;
    online.selectedColor = color;
    if (persist) {
      try {
        localStorage.setItem("world-tycoon-player-color", color);
      } catch {
        // Saving the preferred color is optional.
      }
    }
    renderColorPicker();
  }

  function handleOnlineError(message) {
    const usedColors = Array.isArray(message?.usedColors)
      ? message.usedColors.map(paletteColor).filter(Boolean)
      : [];
    if (usedColors.length) {
      online.usedColors = new Set(usedColors);
      if (online.usedColors.has(online.selectedColor)) {
        const nextColor = COLORS.find((color) => !online.usedColors.has(color));
        if (nextColor) selectOnlineColor(nextColor);
      }
      renderColorPicker();
    }
    if (message?.code === "COLOR_TAKEN") {
      showFormError("这个颜色已被其他玩家选择，已为你选中下一个可用颜色，请再次点击加入。");
      return;
    }
    showFormError(message?.message || "操作失败，请重试。");
  }

  function sessionStorageKey(roomCode) {
    return `world-tycoon-session-${roomCode}`;
  }

  function saveSession(roomCode, playerId, token, name) {
    try {
      localStorage.setItem(
        sessionStorageKey(roomCode),
        JSON.stringify({ playerId, token, name, savedAt: Date.now() }),
      );
    } catch {
      // Session recovery is helpful, but not required to play.
    }
  }

  function readSession(roomCode) {
    try {
      const raw = localStorage.getItem(sessionStorageKey(roomCode));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearSession(roomCode) {
    if (!roomCode) return;
    try {
      localStorage.removeItem(sessionStorageKey(roomCode));
      localStorage.removeItem(`${SAVE_KEY}-${roomCode}`);
    } catch {
      // Ignore unavailable storage.
    }
  }

  function showEntryView() {
    dom.setupModal.dataset.view = "entry";
    dom.onlineEntryView.hidden = false;
    dom.onlineLobbyView.hidden = true;
    dom.closeSetupBtn.hidden = true;
    dom.sessionChip.hidden = true;
    online.usedColors = new Set();
    showFormError("");
    renderColorPicker();
    refreshIcons();
  }

  function showLobbyView() {
    dom.setupModal.dataset.view = "lobby";
    dom.onlineEntryView.hidden = true;
    dom.onlineLobbyView.hidden = false;
    dom.closeSetupBtn.hidden = true;
    renderLobby();
    refreshIcons();
  }

  function renderLobby() {
    if (!online.active || !online.room) {
      showEntryView();
      return;
    }
    const room = online.room;
    dom.lobbyRoomCode.textContent = room.code;
    dom.lobbyPlayerCount.textContent = `${room.players.length} / ${room.maxPlayers || 8}`;
    const connectedCount = room.players.filter((player) => player.connected).length;
    const host = room.players.find((player) => player.id === room.hostId);
    const roomSettings = normalizeGameSettings(room.settings);
    dom.lobbyConnectedCount.textContent = String(connectedCount);
    dom.lobbyHostName.textContent = host?.name || "待定";
    const canEditRules = room.hostId === online.playerId && !room.started;
    dom.startCashOptions.querySelectorAll("[data-start-cash]").forEach((button) => {
      const active = Number(button.dataset.startCash) === roomSettings.startCash;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = !canEditRules;
    });
    dom.jailRentToggle.checked = roomSettings.jailCollectRent;
    dom.jailRentToggle.disabled = !canEditRules;
    [
      [dom.rentDoubleToggle, roomSettings.rentDouble],
      [dom.vacationCashToggle, roomSettings.vacationCash],
      [dom.mortgageRuleToggle, roomSettings.allowMortgage],
      [dom.evenBuildToggle, roomSettings.evenBuild],
      [dom.randomFirstToggle, roomSettings.randomFirstPlayer],
      [dom.auctionToggle, roomSettings.auction],
    ].forEach(([toggle, checked]) => {
      toggle.checked = checked;
      toggle.disabled = !canEditRules;
    });
    dom.roomRuleHint.textContent = canEditRules ? "房主可在开局前修改" : "由房主设置";

    const inviteUrl = new URL(window.location.href);
    inviteUrl.searchParams.set("room", room.code);
    inviteUrl.hash = "";
    dom.inviteLinkText.textContent = `${inviteUrl.host}${inviteUrl.pathname}?room=${room.code}`;
    dom.copyRoomBtn.title = inviteUrl.toString();

    dom.lobbyPlayerGrid.innerHTML = Array.from({ length: 8 }, (_, index) => {
      const player = room.players[index];
      if (!player) {
        return `
          <div class="lobby-player lobby-seat is-empty" aria-label="空席位 ${index + 1}">
            <span class="seat-number">${String(index + 1).padStart(2, "0")}</span>
            <span class="empty-seat-copy"><strong>等待加入</strong><small>空席位</small></span>
            <span class="empty-seat-icon">${icon("plus")}</span>
          </div>`;
      }
      return `
        <div class="lobby-player lobby-seat ${player.id === online.playerId ? "is-you" : ""} ${player.connected ? "is-online" : "is-offline"}${player.isBot ? " is-bot" : ""}">
          <span class="lobby-avatar" style="--avatar-color:${playerColor(player)}">${escapeHtml(playerInitials(player.name))}</span>
          <span class="seat-player-copy">
            <strong>${escapeHtml(player.name)}${player.id === online.playerId ? "（你）" : ""}${player.isBot ? '<span class="player-bot-tag">机器人</span>' : ""}</strong>
            <small><i class="seat-status-dot"></i>${player.isBot ? "机器人" : player.connected ? "已连接" : "暂时离线"}</small>
          </span>
          ${player.id === room.hostId ? '<span class="host-badge"><i data-lucide="crown"></i>房主</span>' : `<span class="seat-number">${String(index + 1).padStart(2, "0")}</span>`}
        </div>`;
    }).join("");

    const isHost = room.hostId === online.playerId;
    const botCount = room.players.filter((player) => player.isBot).length;
    const humanCount = room.players.length - botCount;
    dom.startGameBtn.hidden = false;
    dom.startGameBtn.disabled = !isHost || room.players.length < 2;
    dom.startGameLabel.textContent =
      !isHost
        ? "等待房主开局"
        : room.players.length < 2
          ? "等待朋友加入"
          : `开始游戏 · ${humanCount} 人${botCount ? ` + ${botCount} 机器人` : ""}`;
    if (dom.addBotBtn) {
      const roomFull = room.players.length >= (room.maxPlayers || 8);
      dom.addBotBtn.hidden = !isHost || room.started;
      dom.addBotBtn.disabled = !isHost || room.started || roomFull;
      if (dom.addBotLabel) dom.addBotLabel.textContent = roomFull ? "席位已满" : "添加机器人";
    }
    dom.leaveRoomBtn.hidden = room.started;
    renderSessionChip();
    updateHostControls();
    refreshIcons();
  }

  function isOnlineHost() {
    return Boolean(online.active && online.room && online.room.hostId === online.playerId);
  }

  // 房主入口由 JS 注入：顶栏“房主”按钮 + 大厅按钮 + 弹窗内安全入口（打开欠款/拍卖/规则等弹窗时也能用）。
  function ensureHostUi() {
    if (dom.hostTopbarBtn) return;

    const topbarBtn = document.createElement("button");
    topbarBtn.type = "button";
    topbarBtn.id = "hostTopbarBtn";
    topbarBtn.className = "host-topbar-btn topbar-host-button";
    topbarBtn.title = "房主菜单：结束本局 / 重新开始 / 踢人";
    topbarBtn.setAttribute("aria-label", "打开房主菜单");
    topbarBtn.innerHTML = `${icon("crown")}<span>房主</span>`;
    topbarBtn.hidden = true;
    topbarBtn.addEventListener("click", openHostMenu);
    const topbarAnchor = dom.rulesBtn || dom.newGameBtn || dom.soundBtn;
    if (topbarAnchor?.parentNode) topbarAnchor.parentNode.insertBefore(topbarBtn, topbarAnchor);
    else dom.newGameBtn?.parentNode?.appendChild(topbarBtn);
    dom.hostTopbarBtn = topbarBtn;

    const lobbyBtn = document.createElement("button");
    lobbyBtn.type = "button";
    lobbyBtn.id = "lobbyHostMenuBtn";
    lobbyBtn.className = "secondary-button lobby-leave-button";
    lobbyBtn.innerHTML = `${icon("crown")}<span>房主管理</span>`;
    lobbyBtn.hidden = true;
    lobbyBtn.addEventListener("click", openHostMenu);
    const anchor = dom.leaveRoomBtn || dom.onlineLobbyView?.lastElementChild;
    if (anchor?.parentNode) anchor.parentNode.insertBefore(lobbyBtn, anchor);
    else dom.onlineLobbyView?.appendChild(lobbyBtn);
    dom.lobbyHostMenuBtn = lobbyBtn;

    const modal = document.createElement("div");
    modal.id = "hostModal";
    modal.className = "modal-backdrop";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "hostModalTitle");
    modal.style.zIndex = "160";
    modal.innerHTML =
      '<div class="modal generic-modal" id="hostModalCard"><button class="host-modal-close" id="hostModalCloseBtn" type="button" aria-label="关闭房主菜单"><i data-lucide="x"></i></button><div id="hostModalContent"></div></div>';
    modal.addEventListener("click", (event) => {
      if (event.target === modal) hideHostMenu();
    });
    document.body.appendChild(modal);
    dom.hostModal = modal;
    dom.hostModalCard = modal.querySelector("#hostModalCard");
    dom.hostModalContent = modal.querySelector("#hostModalContent");
    dom.hostModalCloseBtn = modal.querySelector("#hostModalCloseBtn");
    dom.hostModalCloseBtn.addEventListener("click", hideHostMenu);
    pendingHostAction = null;
  }

  // 在通用弹窗（欠款/拍卖/规则/交易等）右上角提供房主入口，避免被弹窗遮罩挡住。
  function syncHostModalEntry() {
    const card = dom.genericModalCard;
    if (!card) return;
    let entry = card.querySelector(".host-modal-entry");
    const shouldShow = isOnlineHost() && dom.genericModal.classList.contains("show");
    if (!shouldShow) {
      if (entry) entry.remove();
      return;
    }
    if (!entry) {
      entry = document.createElement("button");
      entry.type = "button";
      entry.id = "hostModalEntry";
      entry.className = "secondary-button compact host-modal-entry";
      entry.style.cssText = "position:absolute;top:14px;z-index:3;";
      entry.title = "打开房主菜单";
      entry.setAttribute("aria-label", "打开房主菜单");
      entry.innerHTML = `${icon("crown")}<span>房主</span>`;
      entry.addEventListener("click", openHostMenu);
      card.appendChild(entry);
    }
    entry.style.right = dom.genericCloseBtn?.hidden === false ? "54px" : "14px";
    entry.hidden = false;
    refreshIcons();
  }

  function updateHostControls() {
    const host = isOnlineHost();
    if (dom.hostTopbarBtn) dom.hostTopbarBtn.hidden = !host;
    if (dom.lobbyHostMenuBtn) dom.lobbyHostMenuBtn.hidden = !host;
    syncHostModalEntry();
  }

  function hideHostMenu() {
    if (!dom.hostModal) return;
    hideModal(dom.hostModal);
    pendingHostAction = null;
    restoreFocusAfterModalClose();
  }

  function showHostView(html) {
    if (!dom.hostModal.classList.contains("show")) rememberFocusBeforeModal();
    dom.hostModalContent.innerHTML = html;
    showModal(dom.hostModal, dom.hostModalCard);
    refreshIcons();
    focusFirstIn(dom.hostModalContent);
  }

  function openHostMenu() {
    if (!isOnlineHost()) {
      showToast("只有房主可以打开房主菜单。", "crown");
      return;
    }
    renderHostMenu();
  }

  function renderHostMenu() {
    if (!online.room) {
      hideHostMenu();
      return;
    }
    const room = online.room;
    const started = Boolean(room.started);
    const players = room.players.slice().sort((a, b) => a.id - b.id);
    const rows = players
      .map((player) => {
        const isRoomHost = player.id === room.hostId;
        const isYou = player.id === online.playerId;
        const canKick = !isRoomHost && !isYou;
        const stateText = isRoomHost
          ? (isYou ? "房主 · 你" : "房主")
          : player.isBot
            ? "机器人"
            : isYou
              ? "你"
              : player.connected
                ? "在线"
                : "离线";
        return `
          <div class="asset-row host-player-row">
            <div class="asset-row-info">
              <strong>${escapeHtml(player.name)}${player.isBot ? '<span class="player-bot-tag">机器人</span>' : ""}</strong>
              <span>${stateText}</span>
            </div>
            <div class="asset-row-actions">
              ${
                canKick
                  ? `<button class="mini-action" type="button" data-host-kick="${player.id}" data-host-kick-name="${escapeHtml(player.name)}">${player.isBot ? "移除" : "踢出"}</button>`
                  : ""
              }
            </div>
          </div>`;
      })
      .join("");
    pendingHostAction = null;
    const subtitle = started
      ? "这些操作只对房主开放。结束本局与重新开始都会立刻停止当前棋盘，并向所有玩家广播。"
      : "房主可在这里管理玩家；对局中可结束本局或重新开始。";
    showHostView(`
      <div class="modal-title-row">
        <span class="modal-kicker">HOST CONTROLS</span>
        <h2 class="modal-title" id="hostModalTitle">房主管理</h2>
        <p class="modal-subtitle">${subtitle}</p>
      </div>
      ${
        started
          ? `<div class="modal-actions" style="justify-content:flex-start">
              <button class="modal-button danger host-end-game-btn" id="hostEndGameBtn" type="button">${icon("square")} 结束本局</button>
              <button class="modal-button dark host-restart-btn" id="hostRestartBtn" type="button">${icon("rotate-ccw")} 重新开始</button>
            </div>`
          : ""
      }
      <div class="asset-list host-player-list" style="margin-top:12px">${rows || '<div class="empty-assets">房间里还没有玩家。</div>'}</div>
      <div class="modal-actions">
        <button class="modal-button ghost" id="hostMenuCloseBtn" type="button">关闭</button>
      </div>
    `);
    bind("hostEndGameBtn", "click", () => renderHostConfirm("end"));
    bind("hostRestartBtn", "click", () => renderHostConfirm("restart"));
    bind("hostMenuCloseBtn", "click", () => hideHostMenu());
    dom.hostModalContent.querySelectorAll("[data-host-kick]").forEach((button) => {
      button.addEventListener("click", () =>
        renderHostConfirm("kick", Number(button.dataset.hostKick), button.dataset.hostKickName),
      );
    });
  }

  function renderHostConfirm(action, targetId = null, targetName = "") {
    if (!isOnlineHost() || !online.room) {
      hideHostMenu();
      return;
    }
    const room = online.room;
    const target = targetId === null ? null : room.players.find((player) => player.id === targetId);
    if (action === "kick" && !target) {
      hideHostMenu();
      showToast("这位玩家已经不在房间中。", "circle-alert");
      return;
    }
    if (action === "restart" && room.players.length < 2) {
      showToast("至少需要 2 位玩家才能开始。", "users");
      return;
    }
    const name = target?.name || targetName || "玩家";
    const configs = {
      end: {
        kicker: "END GAME",
        title: "结束本局？",
        body: "当前对局会立即停止并回到大厅，房间编号和所有玩家都会保留，房主可以再次开始。欠款、拍卖等未完成状态会被清除。",
        confirm: "确认结束",
        cls: "danger",
      },
      restart: {
        kicker: "RESTART GAME",
        title: "重新开始？",
        body: "会立即用当前房间的玩家开始一局新游戏：相同玩家、新棋盘和初始资金，当前地产、拍卖与欠款状态都会清除。",
        confirm: "确认重新开始",
        cls: "accent",
      },
      kick: {
        kicker: "KICK PLAYER",
        title: `踢出「${name}」？`,
        body: `「${name}」会被立即请出房间，原房间身份随即失效，无法用旧身份重新加入。若对局进行中，其名下产业会收归银行并重置抵押，若轮到他则回合自动顺延。`,
        confirm: "确认踢出",
        cls: "danger",
      },
    };
    const config = configs[action];
    if (!config) {
      renderHostMenu();
      return;
    }
    pendingHostAction = { action, targetId, targetName: name };
    showHostView(`
      <div class="modal-title-row">
        <span class="modal-kicker">${config.kicker}</span>
        <h2 class="modal-title" id="hostModalTitle">${escapeHtml(config.title)}</h2>
        <p class="modal-subtitle">${escapeHtml(config.body)}</p>
      </div>
      <div class="modal-actions">
        <button class="modal-button ${config.cls}" id="hostConfirmBtn" type="button">${escapeHtml(config.confirm)}</button>
        <button class="modal-button ghost" id="hostCancelBtn" type="button">取消</button>
      </div>
    `);
    bind("hostConfirmBtn", "click", runHostAction);
    bind("hostCancelBtn", "click", () => {
      pendingHostAction = null;
      renderHostMenu();
    });
  }

  function runHostAction() {
    const pending = pendingHostAction;
    pendingHostAction = null;
    if (!pending) return;
    hideHostMenu();
    try {
      if (pending.action === "end") {
        window.OnlineClient.send({ type: "end_game" });
      } else if (pending.action === "restart") {
        window.OnlineClient.send({ type: "restart_room" });
      } else if (pending.action === "kick") {
        window.OnlineClient.send({ type: "kick_player", targetId: pending.targetId });
      }
    } catch {
      showToast("操作没有发送成功，请检查网络连接。", "circle-alert");
    }
  }

  // 房主本地棋盘踢人清理：与 server.js / CloudRoomClient 的 kickPlayerFromGame 规则一致，但原地修改以保留本地弹窗引用。
  function applyKickToLocalGame(kickedId) {
    if (!game) return null;
    const kickedIndex = game.players.findIndex((player) => player.id === kickedId);
    if (kickedIndex === -1) return null;
    const kicked = game.players[kickedIndex];
    const previousPhase = game.phase;
    const oldIndex = Math.max(0, Math.min(game.currentPlayerIndex || 0, game.players.length - 1));
    const wasCurrent = kickedIndex === oldIndex;

    BOARD.filter(ownableTile).forEach((tile) => {
      const prop = getProperty(tile.id);
      if (prop.owner === kickedId) {
        prop.owner = null;
        prop.houses = 0;
        prop.mortgaged = false;
      }
    });
    if (game.winnerId === kickedId) game.winnerId = null;
    if (pendingDebt && pendingDebt.creditorId === kickedId) pendingDebt.creditorId = null;
    if (pendingDebt && pendingDebt.payerId === kickedId) pendingDebt = null;

    if (game.auction) {
      const auction = game.auction;
      if (Array.isArray(auction.participants)) {
        auction.participants = auction.participants.filter((id) => id !== kickedId);
      }
      if (Array.isArray(auction.passed)) {
        auction.passed = auction.passed.filter((id) => id !== kickedId);
      }
      if (auction.highBidderId === kickedId) {
        auction.highBidderId = null;
        auction.highBid = 0;
      }
      if (auction.turnPlayerId === kickedId) auction.turnPlayerId = null;
      auction.version = (Number(auction.version) || 0) + 1;
    }

    game.players.splice(kickedIndex, 1);
    // 被踢玩家不再属于本局：同步移除其入狱计数与历史曲线取值，避免残留非法玩家 id。
    if (game.stats) TycoonStats.removePlayer(game.stats, kickedId);
    addLog(`${kicked.name} 被房主请出房间，其名下产业收归银行。`);

    const count = game.players.length;
    if (count === 0) {
      game.currentPlayerIndex = 0;
      game.phase = "gameover";
      game.winnerId = null;
      game.auction = null;
      lastAuctionSignature = null;
      return { kicked, wasCurrent, ended: true };
    }
    if (wasCurrent && kickedIndex >= count) game.round = (Number(game.round) || 1) + 1;
    let index;
    if (wasCurrent) {
      index = kickedIndex % count;
      for (let step = 0; step < count; step += 1) {
        if (!game.players[index]?.bankrupt) break;
        index = (index + 1) % count;
      }
    } else {
      index = oldIndex - (kickedIndex < oldIndex ? 1 : 0);
      index = Math.max(0, Math.min(index, count - 1));
    }
    game.currentPlayerIndex = index;

    const alive = alivePlayers();
    if (game.auction) {
      const auction = game.auction;
      const passed = Array.isArray(auction.passed) ? auction.passed : [];
      const participants = Array.isArray(auction.participants) ? auction.participants : [];
      const activeIds = participants.filter((id) => !passed.includes(id) && playerById(id));
      const bidder =
        auction.highBidderId === null || auction.highBidderId === undefined
          ? null
          : playerById(auction.highBidderId);
      const validBid = bidder && activeIds.includes(bidder.id) && Number(auction.highBid) > 0;
      if (wasCurrent || activeIds.length <= 1) {
        const prop = getProperty(auction.propertyId);
        const tile = tileById(auction.propertyId);
        if (validBid && prop.owner === null && bidder.cash >= auction.highBid) {
          bidder.cash -= auction.highBid;
          setPropertyOwner(auction.propertyId, bidder.id);
          addLog(`${bidder.name} 以 ${money(auction.highBid)} 赢得 ${tileLabel(tile)} 的拍卖。`);
        } else {
          addLog(`${tileLabel(tile)} 拍卖因玩家变动流拍。`);
        }
        game.auction = null;
      }
    }

    let ended = false;
    if (previousPhase === "gameover") {
      game.phase = "gameover";
      if (!alive.length) game.winnerId = null;
      else if (!playerById(game.winnerId)) game.winnerId = alive[0].id;
    } else if (alive.length <= 1) {
      game.phase = "gameover";
      game.winnerId = alive[0]?.id ?? null;
      game.auction = null;
      ended = true;
    } else if (wasCurrent) {
      game.phase = "roll";
      game.doubles = 0;
    } else if (game.phase === "auction" && !game.auction) {
      game.phase = "end";
    }
    lastAuctionSignature = null;
    return { kicked, wasCurrent, ended };
  }

  function handleKickApplied(message) {
    if (!online.active) return;
    if (message.room) online.room = message.room;
    const targetId = Number(message.targetId);
    const fallbackName = message.targetName || "玩家";
    if (game) {
      const wasGameover = game.phase === "gameover";
      const debtModalOpen =
        dom.genericModal.classList.contains("show") && dom.genericModal.dataset.mode === "debt";
      const result = applyKickToLocalGame(targetId);
      if (!result) {
        // 本地棋盘里已经没有该玩家（状态不同步/重复通知）：不能静默停在旧回合，至少重绘并在下一次权威同步时恢复。
        console.warn("Kick applied but target not found in local game", targetId);
        renderAll();
        renderLobby();
        updateHostControls();
        return;
      }
      // 服务端/云端房主在踢人时开启新棋局代次；本地变换后的状态必须使用新代次与初始序号再落盘。
      game.epoch = Math.max(0, Math.floor(Number(online.room?.gameEpoch ?? message.epoch ?? game.epoch ?? 0)));
      game.revision = Math.max(0, Math.floor(Number(message.revision ?? 0)));
      if (game.phase === "gameover" && !wasGameover) {
        pendingDebt = null;
        busy = false;
        hideGeneric();
        captureStatsHistory();
        saveGame();
        renderAll();
        openWinnerModal();
      } else {
        if (!pendingDebt && debtModalOpen) hideGeneric();
        else if (pendingDebt && debtModalOpen) openDebtModal();
        saveGame();
        renderAll();
      }
      showToast(`已将 ${result.kicked.name} 请出房间，名下产业收归银行。`, "user-round-x");
    } else {
      showToast(`已将 ${fallbackName} 请出房间。`, "user-round-x");
      renderLobby();
    }
    updateHostControls();
  }

  function handleKicked(message) {
    const code = message?.roomCode || online.room?.code || "";
    const notice = message?.message || "你已被房主请出房间。";
    clearHostGameWait();
    try {
      window.OnlineClient.resetSession?.();
    } catch {
      // 即使旧会话清理失败，下面的本地清理仍会把玩家送回入口。
    }
    if (code) clearSession(code);
    online.active = false;
    online.room = null;
    online.token = null;
    online.playerId = null;
    online.applyingRemote = false;
    online.lastTurnKey = null;
    online.lastEffectId = null;
    online.lastPositions.clear();
    online.outgoingTrades.clear();
    game = null;
    pendingDebt = null;
    busy = false;
    lastAuctionSignature = null;
    pendingHostAction = null;
    hideGeneric();
    hideHostMenu();
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState({}, "", url.pathname);
    showModal(dom.setupModal);
    showEntryView();
    renderAll();
    setConnectionStatus(online.connected ? "online" : "connecting", online.connected ? "在线" : "连接中");
    updateHostControls();
    showToast(notice, "user-round-x");
    refreshIcons();
  }

  // 同一会话在另一个窗口接管：旧窗口停止同步与自动重连，保留 localStorage 会话给新窗口使用。
  function handleSessionReplaced(message) {
    const notice = message?.message || "此角色已在另一个窗口接管，本页已停止同步。";
    clearHostGameWait();
    online.active = false;
    online.room = null;
    online.token = null;
    online.playerId = null;
    online.applyingRemote = false;
    online.lastTurnKey = null;
    online.lastEffectId = null;
    online.lastPositions.clear();
    online.outgoingTrades.clear();
    game = null;
    pendingDebt = null;
    busy = false;
    lastAuctionSignature = null;
    pendingHostAction = null;
    hideGeneric();
    hideHostMenu();
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState({}, "", url.pathname);
    showModal(dom.setupModal);
    showEntryView();
    renderAll();
    setConnectionStatus("offline", "已被其他窗口接管");
    updateHostControls();
    showFormError("此角色已在另一个窗口接管，本页已停止同步。刷新页面可重新连接。");
    showToast(notice, "monitor-x");
    refreshIcons();
  }

  function handleJoined(message) {
    online.active = true;
    online.token = message.token;
    online.playerId = message.playerId;
    online.room = message.room;
    const joinedPlayer = message.room.players.find((player) => player.id === message.playerId);
    if (joinedPlayer?.color) selectOnlineColor(joinedPlayer.color, false);
    online.usedColors = new Set(message.room.players.map((player) => paletteColor(player.color)).filter(Boolean));
    saveSession(message.room.code, message.playerId, message.token, joinedPlayer?.name || "");
    setConnectionStatus("online", `房间 ${message.room.code}`, window.OnlineClient.mode);
    const url = new URL(window.location.href);
    url.searchParams.set("room", message.room.code);
    window.history.replaceState({}, "", url);
    if (message.game) {
      applyRemoteGame(message.game, { force: true });
      return;
    }
    showLobbyView();
    showModal(dom.setupModal);
  }

  function createOnlineRoom() {
    const name = dom.onlineNameInput.value.trim();
    const color = paletteColor(online.selectedColor) || COLORS[0];
    if (!name) {
      showFormError("先输入你的名字，再创建房间。");
      dom.onlineNameInput.focus();
      return;
    }
    showFormError("");
    try {
      window.OnlineClient.send({ type: "create_room", name, color });
    } catch {
      showFormError("服务器尚未连接，请稍后再试。");
    }
  }

  function joinOnlineRoom(explicitCode = null) {
    const code = String(explicitCode || dom.roomCodeInput.value || "")
      .toUpperCase()
      .trim();
    const name = dom.onlineNameInput.value.trim();
    const color = paletteColor(online.selectedColor) || COLORS[0];
    if (!/^[A-Z2-9]{6}$/.test(code)) {
      showFormError("请输入 6 位房间号。");
      dom.roomCodeInput.focus();
      return;
    }
    if (!name) {
      showFormError("先输入你的名字，再加入房间。");
      dom.onlineNameInput.focus();
      return;
    }
    showFormError("");
    try {
      window.OnlineClient.send({ type: "join_room", code, name, color });
    } catch {
      showFormError("服务器尚未连接，请稍后再试。");
    }
  }

  function copyInviteLink() {
    if (!online.room) return;
    const url = new URL(window.location.href);
    url.searchParams.set("room", online.room.code);
    url.hash = "";
    const link = url.toString();
    const done = () => {
      showToast("邀请链接已复制，发给朋友即可加入。", "copy");
      dom.copyRoomBtn.classList.add("copied");
      const label = dom.copyRoomBtn.querySelector(".invite-copy-label");
      if (label) label.innerHTML = `${icon("check")}已复制`;
      refreshIcons();
      window.setTimeout(() => {
        dom.copyRoomBtn.classList.remove("copied");
        if (label) label.innerHTML = `${icon("copy")}复制`;
        refreshIcons();
      }, 1600);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(done).catch(() => fallbackCopy(link, done));
    } else {
      fallbackCopy(link, done);
    }
  }

  function fallbackCopy(text, done) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
      done();
    } catch {
      showToast(`邀请链接：${text}`, "link");
    }
    textarea.remove();
  }

  function startOnlineGame() {
    if (!online.active || online.room?.hostId !== online.playerId) return;
    if ((online.room?.players.length || 0) < 2) {
      showToast("至少需要 2 位玩家才能开始。", "users");
      return;
    }
    window.OnlineClient.send({ type: "start_game" });
  }

  function updateRoomSettings(patch) {
    if (!online.active || online.room?.hostId !== online.playerId || online.room?.started) return;
    const settings = {
      ...normalizeGameSettings(online.room.settings),
      ...patch,
    };
    online.room.settings = settings;
    renderLobby();
    window.OnlineClient.send({ type: "update_settings", settings });
  }

  function showGameScreen() {
    hideModal(dom.setupModal);
    hideGeneric();
    hideHostMenu();
    renderAll();
    refreshIcons();
    updateBodyLock();
  }

  // 远端棋局白名单清洗：未知字段丢弃，颜色/姓名/数值/卡牌效果逐项校验，避免快照中的 HTML/脚本进入模板。
  function normalizeIncomingGame(snapshot) {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return null;
    if (!Array.isArray(snapshot.players) || !snapshot.players.length || snapshot.players.length > 8) return null;
    const playerIds = new Set();
    const players = [];
    for (const raw of snapshot.players) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
      const id = Number(raw.id);
      if (!Number.isInteger(id) || id < 0 || id > 63 || playerIds.has(id)) return null;
      playerIds.add(id);
      const inJail = raw.inJail === true;
      const rawPos = Number(raw.pos);
      const pos = Number.isInteger(rawPos) && rawPos >= 0 && rawPos < BOARD.length ? rawPos : 0;
      const cash = Number(raw.cash);
      const roomPlayer = online.room?.players.find((item) => item.id === id);
      players.push({
        id,
        name: cleanGameName(raw.name, `玩家 ${id + 1}`),
        color: playerColor(roomPlayer || raw),
        cash: Number.isFinite(cash) ? Math.max(0, Math.min(1e9, Math.round(cash))) : 0,
        pos: inJail ? jailTileId() : pos,
        inJail,
        jailTurns: clampInt(raw.jailTurns, 0, 0, 10),
        bankrupt: raw.bankrupt === true,
        pardonCards: clampInt(raw.pardonCards, 0, 0, 10),
        isBot: online.room ? Boolean(roomPlayer?.isBot) : raw.isBot === true,
      });
    }

    const properties = {};
    const rawProperties =
      snapshot.properties && typeof snapshot.properties === "object" && !Array.isArray(snapshot.properties)
        ? snapshot.properties
        : {};
    Object.keys(rawProperties).forEach((key) => {
      const tileId = Number(key);
      const boardTile = Number.isInteger(tileId) ? BOARD[tileId] : null;
      if (!boardTile || !ownableTile(boardTile)) return;
      const prop = rawProperties[key];
      if (!prop || typeof prop !== "object" || Array.isArray(prop)) return;
      let owner = null;
      if (prop.owner !== null && prop.owner !== undefined) {
        const ownerId = Number(prop.owner);
        if (Number.isInteger(ownerId) && playerIds.has(ownerId)) owner = ownerId;
      }
      properties[tileId] = {
        owner,
        houses: clampInt(prop.houses, 0, 0, 5),
        mortgaged: prop.mortgaged === true,
      };
    });
    BOARD.filter(ownableTile).forEach((tile) => {
      if (!properties[tile.id]) properties[tile.id] = { owner: null, houses: 0, mortgaged: false };
    });

    let phase = ["roll", "end", "action", "auction", "gameover"].includes(snapshot.phase) ? snapshot.phase : "roll";
    let auction = null;
    if (phase === "auction" && snapshot.auction && typeof snapshot.auction === "object" && !Array.isArray(snapshot.auction)) {
      const propertyId = Number(snapshot.auction.propertyId);
      const boardTile = Number.isInteger(propertyId) ? BOARD[propertyId] : null;
      if (boardTile && ownableTile(boardTile)) {
        const uniqueIds = (list) =>
          [
            ...new Set(
              (Array.isArray(list) ? list : []).map(Number).filter((id) => Number.isInteger(id) && playerIds.has(id)),
            ),
          ];
        const participants = uniqueIds(snapshot.auction.participants);
        const passed = uniqueIds(snapshot.auction.passed).filter((id) => participants.includes(id));
        let highBidderId = null;
        if (snapshot.auction.highBidderId !== null && snapshot.auction.highBidderId !== undefined) {
          const bidderId = Number(snapshot.auction.highBidderId);
          if (Number.isInteger(bidderId) && playerIds.has(bidderId)) highBidderId = bidderId;
        }
        let turnPlayerId = null;
        if (snapshot.auction.turnPlayerId !== null && snapshot.auction.turnPlayerId !== undefined) {
          const turnId = Number(snapshot.auction.turnPlayerId);
          if (Number.isInteger(turnId) && playerIds.has(turnId)) turnPlayerId = turnId;
        }
        auction = {
          propertyId,
          turnPlayerId,
          participants,
          passed,
          highBid: Math.max(0, Math.round(Number(snapshot.auction.highBid) || 0)),
          highBidderId,
          version: clampInt(snapshot.auction.version, 1, 0, 1_000_000_000),
          startedAt: Number.isFinite(Number(snapshot.auction.startedAt)) ? Number(snapshot.auction.startedAt) : Date.now(),
        };
      }
    }
    if (phase === "auction" && !auction) phase = "end";

    let lastRoll = null;
    if (snapshot.lastRoll && typeof snapshot.lastRoll === "object") {
      const d1 = Number(snapshot.lastRoll.d1);
      const d2 = Number(snapshot.lastRoll.d2);
      if (Number.isInteger(d1) && Number.isInteger(d2) && d1 >= 1 && d1 <= 6 && d2 >= 1 && d2 <= 6) {
        lastRoll = { d1, d2, total: d1 + d2, isDouble: d1 === d2 };
      }
    }
    let winnerId = null;
    if (snapshot.winnerId !== null && snapshot.winnerId !== undefined) {
      const id = Number(snapshot.winnerId);
      if (Number.isInteger(id) && playerIds.has(id)) winnerId = id;
    }
    const logs = (Array.isArray(snapshot.logs) ? snapshot.logs.slice(-100) : []).map((entry) => ({
      time: String(entry && typeof entry === "object" ? entry.time ?? "" : "").slice(0, 24),
      text: String(entry && typeof entry === "object" ? entry.text ?? "" : "").slice(0, 300),
    }));
    let effect = null;
    if (
      snapshot.effect &&
      typeof snapshot.effect === "object" &&
      ["land", "purchase", "rent", "building", "vacation"].includes(snapshot.effect.type)
    ) {
      effect = {
        id: String(snapshot.effect.id ?? "").slice(0, 80),
        type: snapshot.effect.type,
        tileId: clampInt(snapshot.effect.tileId, 0, 0, BOARD.length - 1),
        amount: Number.isFinite(Number(snapshot.effect.amount)) ? Number(snapshot.effect.amount) : 0,
      };
      if (/^#[0-9a-f]{6}$/i.test(String(snapshot.effect.color || ""))) {
        effect.color = String(snapshot.effect.color).toLowerCase();
      }
    }

    // stats 白名单清洗：未知字段丢弃、tile/player id 校验、计数与 history 长度设上限；
    // 旧快照没有 stats 时按当前净资产合成起点采样。缺少/畸形 stats 不会导致整盘快照被拒。
    const round = clampInt(snapshot.round, 1, 1, 1_000_000);
    const stats = TycoonStats.sanitizeStats(snapshot.stats, players, {
      round,
      values: TycoonStats.estimateNetWorthValues(players, properties, BOARD),
    });

    return {
      version: 1,
      epoch: Math.max(0, Math.floor(Number(snapshot.epoch) || 0)),
      revision: Math.max(0, Math.floor(Number(snapshot.revision) || 0)),
      players,
      round,
      phase,
      doubles: clampInt(snapshot.doubles, 0, 0, 3),
      lastRoll,
      properties,
      settings: normalizeGameSettings(snapshot.settings),
      vacationPot: Math.max(0, Math.round(Number(snapshot.vacationPot) || 0)),
      logs,
      winnerId,
      createdAt: Number.isFinite(Number(snapshot.createdAt)) ? Number(snapshot.createdAt) : Date.now(),
      currentPlayerIndex: clampInt(snapshot.currentPlayerIndex, 0, 0, players.length - 1),
      auction,
      effect,
      stats,
    };
  }

  // 原地合并到现有 game：保留玩家/地产对象引用，使已打开的弹窗闭包（购买/抽卡/欠款）继续指向当前对象。
  function adoptRemoteGame(normalized) {
    if (!game) {
      game = normalized;
      return;
    }
    const current = game;
    const existingPlayers = new Map(current.players.map((player) => [player.id, player]));
    const nextPlayers = normalized.players.map((incoming) => {
      const existing = existingPlayers.get(incoming.id);
      if (existing) {
        Object.assign(existing, incoming);
        return existing;
      }
      return incoming;
    });
    const nextProperties = {};
    Object.keys(normalized.properties).forEach((key) => {
      const existingProp = current.properties ? current.properties[key] : null;
      if (existingProp && typeof existingProp === "object") {
        Object.assign(existingProp, normalized.properties[key]);
        nextProperties[key] = existingProp;
      } else {
        nextProperties[key] = normalized.properties[key];
      }
    });
    const { players: _players, properties: _properties, ...scalars } = normalized;
    Object.assign(current, scalars);
    current.players = nextPlayers;
    current.properties = nextProperties;
  }

  function applyRemoteGame(snapshot, options = {}) {
    const normalized = normalizeIncomingGame(snapshot);
    if (!normalized) return false;
    clearHostGameWait();
    const existing = game;
    if (existing) {
      const localEpoch = Math.max(0, Math.floor(Number(existing.epoch) || 0));
      const localRevision = Math.max(0, Math.floor(Number(existing.revision) || 0));
      if (normalized.epoch < localEpoch) return false;
      if (normalized.epoch === localEpoch && normalized.revision < localRevision && !options.force) return false;
    }
    const previousTurnId = existing ? existing.players?.[existing.currentPlayerIndex]?.id : undefined;
    const previousRound = existing?.round;
    const openMode =
      dom.genericModal.classList.contains("show") ? dom.genericModal.dataset.mode || "" : "";

    online.applyingRemote = true;
    adoptRemoteGame(normalized);
    if (online.lastEffectId === null) online.lastEffectId = game.effect?.id || null;
    busy = false;

    // 普通棋局同步不做“免债/跳回合”：只有本地未完成义务依赖的玩家不再是当前玩家，或棋局已经结束/拍卖时，才清理。
    const current = game.players[game.currentPlayerIndex];
    const currentId = current?.id;
    const currentControlled =
      currentId === online.playerId || isBotControlledByMe(current);
    const debtStillMine =
      Boolean(pendingDebt) &&
      currentId === pendingDebt.payerId &&
      (!online.active || currentControlled) &&
      game.phase !== "gameover" &&
      game.phase !== "auction";
    if (pendingDebt && !debtStillMine) pendingDebt = null;
    const actionModalOpen = ["purchase", "card", "debt"].includes(openMode);
    const actionStillMine = online.active ? currentControlled : true;
    const actionStillValid = actionStillMine && game.phase === "action" && !game.auction;
    if (actionModalOpen) {
      // 欠款弹窗独立于 phase：保释欠款发生在 phase=roll，权威 resync 后也必须保留/重开，否则玩家会被锁死。
      if (openMode === "debt") {
        if (!debtStillMine) hideGeneric();
      } else if (!actionStillValid) {
        hideGeneric();
      }
    }
    if (openMode === "winner" && game.phase !== "gameover") hideGeneric();
    if (openMode === "auction" && game.phase !== "auction") hideGeneric();

    try {
      if (online.active && online.room?.code) {
        localStorage.setItem(`${SAVE_KEY}-${online.room.code}`, JSON.stringify(game));
      }
    } catch {
      // Storage can be unavailable in private windows.
    }
    hideModal(dom.setupModal);
    renderAll();
    online.applyingRemote = false;
    // 欠款仍是当前玩家的有效义务时，如果弹窗被前一帧/其他同步关掉了，立即重新打开欠款弹窗（含 phase=roll 的保释欠款）。
    if (debtStillMine && !dom.genericModal.classList.contains("show")) {
      openDebtModal();
    }

    const nextTurnId = game.players[game.currentPlayerIndex]?.id;
    const turnChanged =
      previousTurnId !== undefined && (previousTurnId !== nextTurnId || previousRound !== game.round);
    if (isMyTurn() && turnChanged && game.phase !== "gameover") {
      showToast("轮到你了。", "sparkles");
      playSound("turn");
    }
    if (game.phase === "gameover") {
      hideHostMenu();
      // 所有客户端（房主本地 finishGame 与远端快照采纳）都自动展示含本局统计的终局界面；
      // 即使没有胜者（例如全员被踢）也展示统计，不因 winnerId 为空而静默。
      openWinnerModal();
    }
    return true;
  }

  function clearHostGameWait() {
    if (hostGameWaitTimer) window.clearTimeout(hostGameWaitTimer);
    hostGameWaitTimer = null;
  }

  // 重开/开局时非房主先回到等待界面；若新棋盘事件迟到或丢失，主动用 token 重新拉取一次会话快照。
  function waitForHostGame() {
    clearHostGameWait();
    hostGameWaitTimer = window.setTimeout(() => {
      hostGameWaitTimer = null;
      if (!online.active || !online.room || game || !online.token) return;
      try {
        window.OnlineClient.send({ type: "join_room", code: online.room.code, token: online.token });
      } catch {
        // 连接暂时不可用时由正常重连流程处理。
      }
    }, 1200);
  }

  function handleGameStart(message) {
    clearHostGameWait();
    clearBotTimer();
    online.room = message.room;
    // 新开局（首次开始或房主重新开始）前清掉上一局残留的欠款、拍卖、结算弹窗等本地状态。
    hideHostMenu();
    hideGeneric();
    pendingDebt = null;
    busy = false;
    lastAuctionSignature = null;
    online.lastPositions.clear();
    online.lastEffectId = null;
    online.outgoingTrades.clear();
    showLobbyView();
    dom.onlineStatusText.textContent =
      online.room.hostId === online.playerId ? "正在创建本局棋盘…" : "房主已开始，正在等待棋盘同步…";
    if (online.room.hostId === online.playerId) {
      const players = online.room.players
        .slice()
        .sort((a, b) => a.id - b.id);
      createGame(
        players.map((player) => player.name),
        players.map((player) => player.id),
        online.room.settings,
      );
      showGameScreen();
    } else {
      // 等待房主同步新棋盘；期间用大厅视图覆盖旧棋盘，避免误操作。
      game = null;
      showModal(dom.setupModal);
      renderAll();
      waitForHostGame();
    }
  }

  function handleRoomReset(message) {
    clearHostGameWait();
    clearBotTimer();
    online.room = message.room;
    game = null;
    pendingDebt = null;
    busy = false;
    lastAuctionSignature = null;
    online.lastTurnKey = null;
    online.lastEffectId = null;
    online.lastPositions.clear();
    online.outgoingTrades.clear();
    hideGeneric();
    hideHostMenu();
    try {
      if (online.room?.code) localStorage.removeItem(`${SAVE_KEY}-${online.room.code}`);
    } catch {
      // Storage can be unavailable in private windows.
    }
    showLobbyView();
    showModal(dom.setupModal);
    renderAll();
    showToast("房主已结束本局，房间和玩家保留在大厅。", "refresh-cw");
  }

  function leaveOnlineRoom() {
    clearBotTimer();
    if (online.active) {
      try {
        window.OnlineClient.send({ type: "leave_room" });
      } catch {
        // Local cleanup below is still useful while disconnected.
      }
      clearSession(online.room?.code);
    }
    online.active = false;
    online.room = null;
    online.token = null;
    online.playerId = null;
    clearHostGameWait();
    online.lastTurnKey = null;
    online.lastEffectId = null;
    online.lastPositions.clear();
    online.outgoingTrades.clear();
    game = null;
    pendingDebt = null;
    busy = false;
    lastAuctionSignature = null;
    pendingHostAction = null;
    hideGeneric();
    hideHostMenu();
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState({}, "", url.pathname);
    showModal(dom.setupModal);
    showEntryView();
    renderAll();
    setConnectionStatus(online.connected ? "online" : "connecting", online.connected ? "在线" : "连接中");
  }

  function openSetup() {
    hideGeneric();
    if (online.active && online.room) showLobbyView();
    else showEntryView();
    showModal(dom.setupModal);
    updateBodyLock();
  }

  function confirmAbandonGame() {
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">LEAVE ROOM</span>
          <h2 class="modal-title">退出当前房间？</h2>
          <p class="modal-subtitle">在线房间不能让单个玩家重开整局。退出后，这局仍会保留给其他玩家；房主退出时会自动把房主转给下一位。</p>
        </div>
        <div class="modal-actions">
          <button class="modal-button danger" id="confirmNewGameBtn" type="button">退出房间</button>
          <button class="modal-button ghost" id="cancelNewGameBtn" type="button">继续游戏</button>
        </div>
      `,
    );
    bind("confirmNewGameBtn", "click", () => {
      hideGeneric();
      leaveOnlineRoom();
    });
    bind("cancelNewGameBtn", "click", () => hideGeneric());
  }

  function attachEvents() {
    dom.rollBtn.addEventListener("click", () => {
      handleRollClick().catch((error) => {
        console.error(error);
        setBusy(false);
        showToast("操作没有完成，请再试一次。", "circle-alert");
      });
    });
    dom.endTurnBtn.addEventListener("click", () => {
      playSound("click");
      endTurn();
    });
    dom.assetsBtn.addEventListener("click", () => openAssetsModal(currentPlayer().id));
    dom.tradeBtn.addEventListener("click", openTradeModal);
    dom.bailBtn.addEventListener("click", () => {
      bailPlayer().catch((error) => {
        console.error(error);
        showToast("保释操作没有完成，请再试一次。", "circle-alert");
      });
    });
    dom.rulesBtn.addEventListener("click", openRulesModal);
    dom.statsBtn?.addEventListener("click", () => {
      if (game && game.phase === "gameover") openWinnerModal();
    });
    dom.newGameBtn.addEventListener("click", () => {
      if (game) confirmAbandonGame();
      else openSetup();
    });
    dom.soundBtn.addEventListener("click", toggleSound);
    dom.createRoomBtn.addEventListener("click", createOnlineRoom);
    dom.joinRoomBtn.addEventListener("click", () => joinOnlineRoom());
    dom.roomCodeInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") joinOnlineRoom();
    });
    dom.onlineNameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && dom.roomCodeInput.value) joinOnlineRoom();
    });
    dom.playerColorPicker?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-player-color]");
      if (!button || button.disabled) return;
      selectOnlineColor(button.dataset.playerColor);
    });
    dom.roomCodeInput.addEventListener("input", () => {
      dom.roomCodeInput.value = dom.roomCodeInput.value.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 6);
    });
    dom.startGameBtn.addEventListener("click", startOnlineGame);
    dom.pardonBtn?.addEventListener("click", usePardonCard);
    dom.addBotBtn?.addEventListener("click", () => {
      if (!online.active || !isOnlineHost()) return;
      try {
        window.OnlineClient.send({ type: "add_bot" });
      } catch {
        showToast("服务器尚未连接，暂时无法添加机器人。", "circle-alert");
      }
    });
    dom.startCashOptions.addEventListener("click", (event) => {
      const button = event.target.closest("[data-start-cash]");
      if (!button || button.disabled) return;
      updateRoomSettings({ startCash: Number(button.dataset.startCash) });
    });
    dom.jailRentToggle.addEventListener("change", () => {
      updateRoomSettings({ jailCollectRent: dom.jailRentToggle.checked });
    });
    [
      [dom.rentDoubleToggle, "rentDouble"],
      [dom.vacationCashToggle, "vacationCash"],
      [dom.mortgageRuleToggle, "allowMortgage"],
      [dom.evenBuildToggle, "evenBuild"],
      [dom.randomFirstToggle, "randomFirstPlayer"],
      [dom.auctionToggle, "auction"],
    ].forEach(([toggle, key]) => {
      toggle.addEventListener("change", () => updateRoomSettings({ [key]: toggle.checked }));
    });
    dom.copyRoomBtn.addEventListener("click", copyInviteLink);
    dom.setupRulesBtn.addEventListener("click", openRulesModal);
    dom.leaveRoomBtn.addEventListener("click", leaveOnlineRoom);
    dom.closeSetupBtn.addEventListener("click", () => {
      if (!game) return;
      hideModal(dom.setupModal);
      updateBodyLock();
    });
    dom.genericCloseBtn.addEventListener("click", dismissGeneric);
    dom.genericModal.addEventListener("click", (event) => {
      if (event.target === dom.genericModal) dismissGeneric();
    });
    dom.board.addEventListener("click", (event) => {
      const tileNode = event.target.closest(".tile");
      if (!tileNode || !game) return;
      const tileId = Number(tileNode.dataset.tileId);
      if (ownableTile(tileById(tileId))) openTileDetails(tileId);
    });
    // 手机底部视图切换（棋盘 / 玩家 / 动态）：切换后回到页面顶部，避免沿用上一视图的滚动位置。
    document.querySelectorAll(".mobile-view-input").forEach((input) => {
      input.addEventListener("change", () => {
        if (!input.checked) return;
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      });
    });
    window.addEventListener("resize", positionTokens);
    // 终局统计打开时窗口尺寸变化（手机旋转/桌面缩放）：按新宽度重绘 SVG，保持刻度文字可读。
    let statsResizeTimer = null;
    window.addEventListener("resize", () => {
      if (!game || game.phase !== "gameover") return;
      if (!dom.genericModal.classList.contains("show")) return;
      if (!dom.genericModalContent.querySelector("#matchStats")) return;
      if (statsResizeTimer) window.clearTimeout(statsResizeTimer);
      statsResizeTimer = window.setTimeout(() => {
        statsResizeTimer = null;
        if (
          game &&
          game.phase === "gameover" &&
          dom.genericModal.classList.contains("show") &&
          dom.genericModalContent.querySelector("#matchStats")
        ) {
          openWinnerModal();
        }
      }, 180);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Tab") {
        trapModalFocus(event);
        return;
      }
      if (event.key !== "Escape") return;
      if (tokenPilePopover) {
        hideTokenPilePopover();
        return;
      }
      if (dom.hostModal?.classList.contains("show")) {
        hideHostMenu();
        return;
      }
      if (dom.genericModal.classList.contains("show")) {
        dismissGeneric();
      }
    });
    document.addEventListener("click", (event) => {
      if (!tokenPilePopover) return;
      if (event.target.closest(".token-pile, .token-pile-popover")) return;
      hideTokenPilePopover();
    });
    document.addEventListener(
      "pointerdown",
      () => {
        if (!soundMuted) getAudioContext();
      },
      { passive: true },
    );
  }

  function evaluateBotTrade(message, bot) {
    if (!game || !message?.offer || !bot) return false;
    const offer = message.offer;
    const proposer = playerById(offer.fromId);
    if (!proposer || proposer.bankrupt || bot.bankrupt) return false;
    const giveCash = Math.max(0, Math.round(Number(offer.giveCash) || 0));
    const getCash = Math.max(0, Math.round(Number(offer.getCash) || 0));
    const giveProps = [...new Set((offer.giveProps || []).map(Number))];
    const getProps = [...new Set((offer.getProps || []).map(Number))];
    if (proposer.cash < giveCash || bot.cash < getCash) return false;
    if (giveProps.some((id) => getProperty(id).owner !== proposer.id)) return false;
    if (getProps.some((id) => getProperty(id).owner !== bot.id)) return false;
    if ([...giveProps, ...getProps].some((id) => getProperty(id).houses > 0)) return false;
    const valueOf = (ids, ownerId) =>
      ids.reduce((sum, id) => {
        const tile = tileById(id);
        let value = Number(tile?.price) || 0;
        if (tile?.country) {
          const group = countryTiles(tile.country);
          const owned = group.filter((item) => getProperty(item.id).owner === ownerId).length;
          if (owned === group.length) value *= 1.2;
        }
        return sum + value;
      }, 0);
    const incoming = giveCash + valueOf(giveProps, proposer.id);
    const outgoing = getCash + valueOf(getProps, bot.id);
    return incoming >= outgoing;
  }

  function handleBotTradeOffer(message, bot) {
    if (!game || game.phase === "gameover") return;
    const proposer = playerById(message.fromId);
    if (!proposer) return;
    const accepted = evaluateBotTrade(message, bot);
    addLog(`${proposer.name} 向 ${bot.name} 发起交易，${bot.name} 正在评估。`);
    renderAll();
    const roundGame = game;
    window.setTimeout(() => {
      if (!game || game !== roundGame || !online.active) return;
      try {
        window.OnlineClient.send({
          type: "bot_trade_response",
          tradeId: message.tradeId,
          toId: message.fromId,
          botId: bot.id,
          accepted,
        });
      } catch {
        showToast("机器人交易响应发送失败。", "circle-alert");
      }
    }, 800);
  }

  function handleIncomingTrade(message) {
    const toPlayer =
      playerById(message.toId) ||
      online.room?.players.find((player) => player.id === Number(message.toId));
    const isBotTarget = Boolean(toPlayer?.isBot && isBotControlledByMe(toPlayer));
    if (!message.offer || (Number(message.toId) !== Number(online.playerId) && !isBotTarget)) return;
    if (isBotTarget) {
      handleBotTradeOffer(message, toPlayer);
      return;
    }
    const from =
      playerById(message.fromId) ||
      online.room?.players.find((player) => player.id === Number(message.fromId));
    if (!from) return;
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">INCOMING TRADE</span>
          <h2 class="modal-title">${escapeHtml(from.name)} 发来交易</h2>
          <p class="modal-subtitle">检查双方付出的现金和地产。接受后，交易会立即同步到所有人的棋盘。</p>
        </div>
        ${tradeOfferHtml(message.offer)}
        <div class="modal-actions">
          <button class="modal-button accent" id="acceptRemoteTradeBtn" type="button">接受交易</button>
          <button class="modal-button dark" id="counterRemoteTradeBtn" type="button">反报价</button>
          <button class="modal-button ghost" id="rejectRemoteTradeBtn" type="button">拒绝</button>
        </div>
      `,
      { dismissible: false, cardClass: "trade-modal-card" },
    );
    bind("acceptRemoteTradeBtn", "click", () => {
      const button = document.getElementById("acceptRemoteTradeBtn");
      if (button) {
        button.disabled = true;
        button.textContent = "处理中…";
      }
      window.OnlineClient.send({
        type: "trade_response",
        tradeId: message.tradeId,
        toId: message.fromId,
        accepted: true,
      });
      hideGeneric();
    });
    bind("counterRemoteTradeBtn", "click", () => {
      const counterOffer = {
        fromId: Number(message.offer.toId),
        toId: Number(message.offer.fromId),
        giveProps: [...message.offer.getProps],
        getProps: [...message.offer.giveProps],
        giveCash: Number(message.offer.getCash) || 0,
        getCash: Number(message.offer.giveCash) || 0,
      };
      window.OnlineClient.send({
        type: "trade_response",
        tradeId: message.tradeId,
        toId: message.fromId,
        accepted: false,
        countered: true,
      });
      hideGeneric();
      openTradeModal(counterOffer);
    });
    bind("rejectRemoteTradeBtn", "click", () => {
      window.OnlineClient.send({
        type: "trade_response",
        tradeId: message.tradeId,
        toId: message.fromId,
        accepted: false,
      });
      hideGeneric();
    });
  }

  function handleTradeResponse(message) {
    const offer = online.outgoingTrades.get(message.tradeId);
    if (!offer) return;
    // 只接受“真实交易对象”的响应；accepted/countered 互斥，防止成员伪造或错误响应者推动交易。
    if (message.accepted === true && message.countered === true) return;
    if (Number(message.fromId) !== Number(offer.toId)) return;
    if (message.toId !== undefined && Number(message.toId) !== Number(offer.fromId)) return;
    online.outgoingTrades.delete(message.tradeId);
    const responder = playerById(message.fromId);
    if (message.accepted) {
      executeTrade(offer);
    } else if (message.countered) {
      addLog(`${responder?.name || "对方"} 拒绝了原提案，并提出了反报价。`);
      showToast(`${responder?.name || "对方"} 提出了反报价。`, "arrow-left-right");
      saveGame();
      renderAll();
    } else {
      addLog(`${responder?.name || "对方"} 拒绝了 ${playerById(offer.fromId)?.name || "玩家"} 的交易提案。`);
      showToast("对方拒绝了交易提案。", "x");
      saveGame();
      renderAll();
    }
  }

  function bindRealtimeEvents() {
    window.OnlineClient.on("connection", ({ connected, reconnecting, mode }) => {
      if (connected) {
        setConnectionStatus(
          "online",
          online.active ? `房间 ${online.room?.code || ""}` : "在线",
          mode || window.OnlineClient.mode,
        );
        if (online.active && online.room?.code && online.token) {
          window.OnlineClient.send({
            type: "join_room",
            code: online.room.code,
            token: online.token,
          });
        }
      } else {
        setConnectionStatus(
          reconnecting ? "connecting" : "offline",
          reconnecting ? "重连中" : "已离线",
          mode || window.OnlineClient.mode,
        );
      }
    });
    window.OnlineClient.on("joined", handleJoined);
    window.OnlineClient.on("room_state", (message) => {
      if (!online.active) return;
      online.room = message.room;
      const me = message.room.players.find(
        (player) => player.clientId && player.clientId === window.OnlineClient.clientId,
      );
      if (me) online.playerId = me.id;
      updateHostControls();
      updateCloudNotice();
      renderLobby();
      scheduleBotStep(500);
    });
    window.OnlineClient.on("game_start", handleGameStart);
    window.OnlineClient.on("game_state", (message) => {
      if (message.game) applyRemoteGame(message.game, { force: message.resync === true || message.force === true });
    });
    window.OnlineClient.on("kick_applied", handleKickApplied);
    window.OnlineClient.on("kicked", handleKicked);
    window.OnlineClient.on("room_closed", (message) => handleKicked(message));
    window.OnlineClient.on("host_offline", (message) => {
      updateCloudNotice();
      showToast(message?.message || "房主似乎已离线。", "wifi-off");
    });
    window.OnlineClient.on("room_reset", handleRoomReset);
    window.OnlineClient.on("trade_offer", handleIncomingTrade);
    window.OnlineClient.on("trade_response", handleTradeResponse);
    window.OnlineClient.on("trade_sent", (message) => {
      showToast(`交易已发送给 ${message.toName}。`, "send");
    });
    window.OnlineClient.on("trade_error", (message) => {
      showToast(message.message || "交易没有发送成功。", "circle-alert");
    });
    window.OnlineClient.on("session_replaced", handleSessionReplaced);
    window.OnlineClient.on("error", (message) => {
      if (!game) handleOnlineError(message);
      if (game) showToast(message.message || "操作失败，请重试。", "circle-alert");
    });
  }

  function init() {
    cacheDom();
    ensureHostUi();
    ensureCloudNotice();
    updateCloudNotice();
    dom.roomCodeInput?.setAttribute("aria-label", "6 位房间号");
    updateSoundButton();
    renderDice([1, 1]);
    renderAll();
    attachEvents();
    bindRealtimeEvents();
    refreshIcons();
    const roomCode = (new URLSearchParams(window.location.search).get("room") || "").toUpperCase();
    dom.roomCodeInput.value = roomCode.replace(/[^A-Z2-9]/g, "").slice(0, 6);
    try {
      const rememberedName = localStorage.getItem("world-tycoon-player-name");
      if (rememberedName) dom.onlineNameInput.value = rememberedName;
      const rememberedColor = paletteColor(localStorage.getItem("world-tycoon-player-color"));
      if (rememberedColor) online.selectedColor = rememberedColor;
    } catch {
      // A saved name is optional.
    }
    renderColorPicker();
    dom.onlineNameInput.addEventListener("input", () => {
      try {
        localStorage.setItem("world-tycoon-player-name", dom.onlineNameInput.value.trim());
      } catch {
        // Ignore unavailable storage.
      }
    });
    showEntryView();
    showModal(dom.setupModal);
    updateBodyLock();
    connectRealtime().then(() => {
      const session = roomCode ? readSession(roomCode) : null;
      if (session?.token) {
        window.OnlineClient.send({ type: "join_room", code: roomCode, token: session.token });
      } else if (roomCode) {
        dom.onlineStatusText.textContent = "房间号已填好，输入名字即可加入";
      }
    });
  }

  init();
})();

(() => {
  "use strict";

  const SAVE_KEY = "world-tycoon-save-v1";
  const START_CASH = 1500;
  const GO_SALARY = 200;
  const JAIL_BAIL = 50;
  const START_CASH_OPTIONS = [500, 1000, 1500, 2000, 2500, 3000];
  const DEFAULT_GAME_SETTINGS = {
    startCash: START_CASH,
    jailCollectRent: true,
    rentDouble: true,
    vacationCash: false,
    allowMortgage: true,
    evenBuild: true,
    randomFirstPlayer: true,
    auction: true,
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

  const COUNTRIES = {
    CN: { name: "中国", code: "CN", color: "#d94b3f" },
    JP: { name: "日本", code: "JP", color: "#e66c52" },
    FR: { name: "法国", code: "FR", color: "#4474ba" },
    IT: { name: "意大利", code: "IT", color: "#4b986a" },
    IN: { name: "印度", code: "IN", color: "#ce972d" },
    EG: { name: "埃及", code: "EG", color: "#bba241" },
    BR: { name: "巴西", code: "BR", color: "#38965d" },
    US: { name: "美国", code: "US", color: "#3b628f" },
    GB: { name: "英国", code: "GB", color: "#7856a6" },
    AU: { name: "澳大利亚", code: "AU", color: "#2b98a2" },
    CA: { name: "加拿大", code: "CA", color: "#b95577" },
  };

  const LEGACY_BOARD = [
    {
      id: 0,
      type: "start",
      name: "起点",
      subtitle: "经过领 $200",
      icon: "flag",
      color: "#b98533",
    },
    {
      id: 1,
      type: "property",
      country: "CN",
      name: "北京",
      price: 60,
      rents: [2, 10, 30, 90, 160, 250],
      houseCost: 50,
    },
    { id: 2, type: "fund", name: "世界基金", icon: "landmark", color: "#4e7490" },
    {
      id: 3,
      type: "property",
      country: "CN",
      name: "上海",
      price: 80,
      rents: [4, 20, 60, 180, 320, 450],
      houseCost: 50,
    },
    {
      id: 4,
      type: "tax",
      name: "所得税",
      amount: 200,
      icon: "receipt",
      color: "#a37439",
    },
    {
      id: 5,
      type: "transport",
      name: "环球航空",
      price: 200,
      icon: "plane",
      color: "#3f5d51",
    },
    {
      id: 6,
      type: "property",
      country: "JP",
      name: "东京",
      price: 100,
      rents: [6, 30, 90, 270, 400, 550],
      houseCost: 50,
    },
    { id: 7, type: "card", name: "世界卡", icon: "sparkles", color: "#39866a" },
    {
      id: 8,
      type: "property",
      country: "JP",
      name: "京都",
      price: 120,
      rents: [8, 40, 100, 300, 450, 600],
      houseCost: 50,
    },
    {
      id: 9,
      type: "property",
      country: "FR",
      name: "巴黎",
      price: 140,
      rents: [10, 50, 150, 450, 625, 750],
      houseCost: 100,
    },
    {
      id: 10,
      type: "jail",
      name: "监狱",
      subtitle: "探监 / 在押",
      icon: "shield",
      color: "#8f553b",
    },
    {
      id: 11,
      type: "property",
      country: "FR",
      name: "尼斯",
      price: 160,
      rents: [12, 60, 180, 500, 700, 900],
      houseCost: 100,
    },
    {
      id: 12,
      type: "utility",
      name: "全球电力",
      price: 150,
      icon: "zap",
      color: "#697b48",
    },
    {
      id: 13,
      type: "property",
      country: "IT",
      name: "罗马",
      price: 180,
      rents: [14, 70, 200, 550, 750, 950],
      houseCost: 100,
    },
    {
      id: 14,
      type: "property",
      country: "IT",
      name: "威尼斯",
      price: 200,
      rents: [16, 80, 220, 600, 800, 1000],
      houseCost: 100,
    },
    {
      id: 15,
      type: "transport",
      name: "洲际铁路",
      price: 200,
      icon: "train-front",
      color: "#3f5d51",
    },
    {
      id: 16,
      type: "property",
      country: "IN",
      name: "孟买",
      price: 220,
      rents: [18, 90, 250, 700, 875, 1050],
      houseCost: 150,
    },
    { id: 17, type: "fund", name: "世界基金", icon: "landmark", color: "#4e7490" },
    {
      id: 18,
      type: "property",
      country: "IN",
      name: "斋浦尔",
      price: 240,
      rents: [20, 100, 300, 750, 925, 1100],
      houseCost: 150,
    },
    {
      id: 19,
      type: "property",
      country: "EG",
      name: "开罗",
      price: 260,
      rents: [22, 110, 330, 800, 975, 1150],
      houseCost: 150,
    },
    {
      id: 20,
      type: "parking",
      name: "自由广场",
      subtitle: "免费休整",
      icon: "coffee",
      color: "#477c64",
    },
    {
      id: 21,
      type: "property",
      country: "EG",
      name: "吉萨",
      price: 280,
      rents: [24, 120, 360, 850, 1025, 1200],
      houseCost: 150,
    },
    { id: 22, type: "card", name: "世界卡", icon: "sparkles", color: "#39866a" },
    {
      id: 23,
      type: "property",
      country: "BR",
      name: "里约",
      price: 300,
      rents: [26, 130, 390, 900, 1100, 1275],
      houseCost: 200,
    },
    {
      id: 24,
      type: "property",
      country: "BR",
      name: "圣保罗",
      price: 320,
      rents: [28, 150, 450, 1000, 1200, 1400],
      houseCost: 200,
    },
    {
      id: 25,
      type: "transport",
      name: "远洋邮轮",
      price: 200,
      icon: "ship",
      color: "#3f5d51",
    },
    {
      id: 26,
      type: "property",
      country: "US",
      name: "纽约",
      price: 340,
      rents: [30, 160, 480, 1050, 1250, 1450],
      houseCost: 200,
    },
    {
      id: 27,
      type: "property",
      country: "US",
      name: "旧金山",
      price: 360,
      rents: [32, 180, 500, 1100, 1300, 1500],
      houseCost: 200,
    },
    {
      id: 28,
      type: "utility",
      name: "全球水务",
      price: 150,
      icon: "droplets",
      color: "#4d7f9d",
    },
    {
      id: 29,
      type: "property",
      country: "GB",
      name: "伦敦",
      price: 380,
      rents: [34, 190, 520, 1150, 1350, 1550],
      houseCost: 250,
    },
    {
      id: 30,
      type: "property",
      country: "GB",
      name: "爱丁堡",
      price: 400,
      rents: [36, 200, 550, 1200, 1400, 1600],
      houseCost: 250,
    },
    {
      id: 31,
      type: "gotojail",
      name: "入狱",
      subtitle: "直接前往监狱",
      icon: "badge-alert",
      color: "#a54c3a",
    },
    {
      id: 32,
      type: "property",
      country: "AU",
      name: "悉尼",
      price: 420,
      rents: [38, 210, 600, 1300, 1500, 1750],
      houseCost: 250,
    },
    {
      id: 33,
      type: "property",
      country: "AU",
      name: "墨尔本",
      price: 440,
      rents: [40, 220, 650, 1400, 1600, 1900],
      houseCost: 250,
    },
    { id: 34, type: "fund", name: "世界基金", icon: "landmark", color: "#4e7490" },
    {
      id: 35,
      type: "transport",
      name: "太空航线",
      price: 200,
      icon: "rocket",
      color: "#3f5d51",
    },
    { id: 36, type: "card", name: "世界卡", icon: "sparkles", color: "#39866a" },
    {
      id: 37,
      type: "property",
      country: "CA",
      name: "温哥华",
      price: 460,
      rents: [42, 230, 700, 1500, 1700, 2000],
      houseCost: 300,
    },
    {
      id: 38,
      type: "tax",
      name: "财富税",
      amount: 100,
      icon: "scale",
      color: "#a37439",
    },
    {
      id: 39,
      type: "property",
      country: "CA",
      name: "多伦多",
      price: 500,
      rents: [50, 250, 750, 1600, 1850, 2100],
      houseCost: 300,
    },
  ];

  const BOARD = window.BOARD_DATA;

  const FUND_CARDS = [
    { title: "旅游基金分红", text: "你参与的城市推广项目大获成功，领取 $150。", cash: 150, icon: "trending-up" },
    { title: "行李意外丢失", text: "航空公司赔付前的临时开销，支付 $50。", cash: -50, icon: "luggage" },
    { title: "海外医疗账单", text: "突发不适，支付医疗费用 $100。", cash: -100, icon: "heart-pulse" },
    { title: "新公司开业", text: "你的远程工作室拿到第一笔订单，领取 $200。", cash: 200, icon: "briefcase-business" },
    { title: "慈善拍卖", text: "为世界遗产保护基金捐款 $75。", cash: -75, icon: "heart-handshake" },
    { title: "家族旅行结余", text: "大家把公共预算省了下来，领取 $120。", cash: 120, icon: "wallet-cards" },
    { title: "签证手续加急", text: "临时改签和加急手续共支付 $40。", cash: -40, icon: "passport" },
    { title: "国际会议演讲", text: "受邀分享旅行生意经验，领取 $100。", cash: 100, icon: "presentation" },
  ];

  const WORLD_CARDS = [
    { title: "里程兑换成功", text: "免费回到起点，并领取 $200。", action: "go", icon: "map-pinned" },
    { title: "海关抽查", text: "未申报的纪念品惹了麻烦，直接前往监狱。", action: "jail", icon: "scan-face" },
    { title: "投资分红到账", text: "你的环球基金表现亮眼，领取 $180。", cash: 180, icon: "chart-no-axes-combined" },
    { title: "码头紧急维修", text: "每栋房产支付 $25，每座旅馆支付 $100。", action: "repairs", icon: "wrench" },
    { title: "环球摄影大奖", text: "你的旅行照片获得头奖，领取 $100。", cash: 100, icon: "camera" },
    { title: "护照紧急补办", text: "在异国补办证件，支付 $60。", cash: -60, icon: "book-open-check" },
    { title: "城市发展补贴", text: "当地旅游局发放奖励，领取 $80。", cash: 80, icon: "building-2" },
    { title: "错过转机", text: "改签机票和住宿共支付 $120。", cash: -120, icon: "plane-takeoff" },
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
      "closeSetupBtn",
      "newGameBtn",
      "soundBtn",
      "setupRulesBtn",
      "rulesBtn",
      "onlineStatusBar",
      "onlineStatusText",
      "onlineEntryView",
      "onlineLobbyView",
      "onlineNameInput",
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
      rentDouble: settings.rentDouble !== false,
      vacationCash: settings.vacationCash === true,
      allowMortgage: settings.allowMortgage !== false,
      evenBuild: settings.evenBuild !== false,
      randomFirstPlayer: settings.randomFirstPlayer !== false,
      auction: settings.auction !== false,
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
    return BOARD.find((tile) => tile.type === "jail")?.id ?? 11;
  }

  function ownableTile(tile) {
    return tile && ["property", "transport", "utility"].includes(tile.type);
  }

  function tileColor(tile) {
    if (!tile) return "#66776f";
    if (tile.country) return COUNTRIES[tile.country].color;
    return tile.color || "#66776f";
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
    if (index <= 9) return { row: 11, col: 11 - index, edge: "bottom" };
    if (index === 10) return { row: 11, col: 1, edge: "bottom" };
    if (index <= 19) return { row: 11 - (index - 10), col: 1, edge: "left" };
    if (index === 20) return { row: 1, col: 1, edge: "top" };
    if (index <= 29) return { row: 1, col: 1 + (index - 20), edge: "top" };
    if (index === 30) return { row: 1, col: 11, edge: "top" };
    return { row: 1 + (index - 30), col: 11, edge: "right" };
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
        node.style.setProperty("--owner-color", owner.color);
        node.style.setProperty("--owner-wash", colorWithAlpha(owner.color, 0.32));
        node.style.setProperty("--owner-wash-hover", colorWithAlpha(owner.color, 0.43));
        node.style.setProperty("--owner-border", colorWithAlpha(owner.color, 0.9));
      }
      node.title =
        owner
          ? `${tileLabel(tile)} · 所有者：${owner.name} · 租金 ${money(calculateRent(tile, owner.id, game?.lastRoll?.total || 7))}`
          : tileLabel(tile);

      let html = "";
      if (tile.country) {
        const country = COUNTRIES[tile.country];
        html += `<div class="property-band" style="--band:${country.color}" data-code="${country.code}"></div>`;
      }

      if (isCorner) {
        html += `
          <div class="tile-content">
            <div class="tile-icon" style="--tile-color:${tile.color}">${icon(tile.icon)}</div>
            <div class="tile-name">${escapeHtml(tile.name)}</div>
            <div class="corner-sub">${escapeHtml(tile.subtitle || "")}</div>
          </div>`;
      } else if (isCard) {
        html += `
          <div class="tile-content tile-special">
            <div class="tile-icon" style="--tile-color:${tile.color}">${icon(tile.icon)}</div>
            <div class="tile-name">${escapeHtml(tile.name)}</div>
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
            <div class="tile-icon" style="--tile-color:${tile.color}">${icon(tile.icon)}</div>
            <div class="tile-name">${escapeHtml(tile.name)}</div>
            <div class="tile-price">${money(tile.price)}</div>
          </div>`;
      }

      if (owner) {
        html += `<span class="tile-owner-flag" style="--owner-color:${owner.color}" title="所有者：${escapeHtml(owner.name)}">${escapeHtml(playerInitials(owner.name))}</span>`;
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

  function positionTokens() {
    if (!game) {
      dom.tokensLayer.innerHTML = "";
      return;
    }
    const boardRect = dom.board.getBoundingClientRect();
    const playersByTile = new Map();
    game.players.forEach((player) => {
      if (!playersByTile.has(player.pos)) playersByTile.set(player.pos, []);
      playersByTile.get(player.pos).push(player);
    });

    game.players.forEach((player) => {
      let token = dom.tokensLayer.querySelector(`[data-player-token="${player.id}"]`);
      if (!token) {
        token = document.createElement("div");
        token.className = "player-token";
        token.dataset.playerToken = String(player.id);
        token.style.setProperty("--token-color", player.color);
        dom.tokensLayer.appendChild(token);
      }
      token.textContent = playerInitials(player.name);
      token.dataset.tileId = String(player.pos);
      token.classList.toggle("current", game.currentPlayerIndex === player.id);
      token.classList.toggle("bankrupt", player.bankrupt);
      const previousPosition = online.lastPositions.get(player.id);
      if (previousPosition !== undefined && previousPosition !== player.pos && !player.bankrupt) {
        token.classList.remove("hopping");
        void token.offsetWidth;
        token.classList.add("hopping");
      }
      online.lastPositions.set(player.id, player.pos);

      const tile = dom.board.querySelector(`.tile[data-tile-id="${player.pos}"]`);
      if (!tile) return;
      const tileRect = tile.getBoundingClientRect();
      const pile = playersByTile.get(player.pos);
      const index = pile.findIndex((item) => item.id === player.id);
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
  }

  function renderCurrentPanel() {
    if (!game) {
      dom.currentPlayerName.textContent = "准备开局";
      dom.currentCash.textContent = money(START_CASH);
      dom.currentToken.textContent = "?";
      dom.currentToken.style.removeProperty("--token-color");
      dom.currentPosition.textContent = "起点";
      dom.currentStatus.textContent = "创建或加入房间，开始环球旅程";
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
    dom.currentToken.style.setProperty("--token-color", player.color);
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
        const active = game.currentPlayerIndex === player.id && !player.bankrupt;
        const status = player.bankrupt
          ? "已破产"
          : `${assets.length} 处资产${player.inJail ? " · 在监狱" : ""}`;
        return `
          <div class="player-row${active ? " active" : ""}${player.bankrupt ? " bankrupt" : ""}" style="--player-color:${player.color}">
            <div class="player-avatar" style="--player-color:${player.color}">
              ${escapeHtml(playerInitials(player.name))}
              ${player.inJail ? '<span class="jail-dot">锁</span>' : ""}
            </div>
            <div class="player-info">
              <strong>${escapeHtml(player.name)}</strong>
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

    let hint = "";
    if (!mine && online.active) {
      hint = `等待 ${player.name} 行动，轮到你时会自动解锁操作。`;
    } else if (game.phase === "roll") {
      hint = player.inJail
        ? `掷出对子即可出狱；也可以先支付 ${money(JAIL_BAIL)} 保释。`
        : game.doubles > 0 && game.lastRoll?.isDouble
          ? "对子奖励：本回合再掷一次。"
          : "掷两颗骰子，移动你的旅行标记。";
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
        spawnSparkBurst(effect.tileId, effect.color || "#d6ac57");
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

  function renderAll() {
    renderBoard();
    renderCurrentPanel();
    renderPlayers();
    renderLog();
    renderControls();
    renderTurnIndicator();
    renderSessionChip();
    renderAuction();
    refreshIcons();
    window.requestAnimationFrame(() => {
      positionTokens();
      playLatestEffect();
    });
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
    dom.sessionAvatar.style.setProperty("--session-color", COLORS[me.id] || "#8c47e0");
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
      const snapshot = {
        ...game,
        savedAt: Date.now(),
      };
      localStorage.setItem(online.active ? `${SAVE_KEY}-${online.room?.code || "room"}` : SAVE_KEY, JSON.stringify(snapshot));
      savedGame = snapshot;
      if (online.active && !online.applyingRemote && options.sync !== false) {
        window.OnlineClient.send({ type: "sync_game", game: snapshot });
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
      return parsed;
    } catch (error) {
      console.warn("Unable to load saved game", error);
      return null;
    }
  }

  function createGame(names, playerIds = null, settingsValue = DEFAULT_GAME_SETTINGS) {
    const settings = normalizeGameSettings(settingsValue);
    const players = names.slice(0, 8).map((name, index) => ({
      id: Array.isArray(playerIds) && Number.isInteger(playerIds[index]) ? playerIds[index] : index,
      name: String(name || DEFAULT_NAMES[index]).trim() || DEFAULT_NAMES[index],
      color: COLORS[(Array.isArray(playerIds) ? playerIds[index] : index) % COLORS.length],
      cash: settings.startCash,
      pos: 0,
      inJail: false,
      jailTurns: 0,
      bankrupt: false,
    }));
    const properties = {};
    BOARD.filter(ownableTile).forEach((tile) => {
      properties[tile.id] = { owner: null, houses: 0, mortgaged: false };
    });
    game = {
      version: 1,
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
      createdAt: Date.now(),
      currentPlayerIndex:
        settings.randomFirstPlayer && players.length > 1
          ? Math.floor(Math.random() * players.length)
          : 0,
    };
    pendingDebt = null;
    busy = false;
    addLog(`游戏开始：${players.map((player) => player.name).join("、")} 进入环球赛场。`);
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

  function showGeneric(html, options = {}) {
    currentModalOptions = {
      onClose: options.onClose || null,
      dismissible: options.dismissible !== false,
      cardClass: options.cardClass || "",
    };
    dom.genericModalContent.innerHTML = html;
    dom.genericModalCard.className = `modal generic-modal ${options.cardClass || ""}`.trim();
    dom.genericCloseBtn.hidden = options.dismissible === false;
    showModal(dom.genericModal, dom.genericModalCard);
    refreshIcons();
  }

  function hideGeneric() {
    currentModalOptions = null;
    dom.genericModal.dataset.mode = "";
    hideModal(dom.genericModal);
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
    setBusy(true);
    game.phase = "action";
    renderCurrentPanel();
    const d1 = randomDie();
    const d2 = randomDie();
    const total = d1 + d2;
    const isDouble = d1 === d2;
    game.lastRoll = { d1, d2, total, isDouble };
    game.doubles = isDouble ? game.doubles + 1 : 0;
    addLog(`${player.name} 掷出 ${d1} + ${d2} = ${total}${isDouble ? "，对子！" : ""}。`);
    saveGame();
    await animateDice(d1, d2);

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

    await movePlayerBy(player, total);
    const resolution = await resolveLanding(player, tileById(player.pos), total);
    if (resolution?.deferred) return;
    finishTurnAfterRoll(player, isDouble);
  }

  async function rollFromJail(player) {
    setBusy(true);
    game.phase = "action";
    renderCurrentPanel();
    const d1 = randomDie();
    const d2 = randomDie();
    const total = d1 + d2;
    const isDouble = d1 === d2;
    game.lastRoll = { d1, d2, total, isDouble };
    game.doubles = isDouble ? 1 : 0;
    addLog(`${player.name} 在监狱中掷出 ${d1} + ${d2} = ${total}${isDouble ? "，成功掷出对子！" : ""}。`);
    await animateDice(d1, d2);

    if (isDouble) {
      player.inJail = false;
      player.jailTurns = 0;
      addLog(`${player.name} 掷出对子，离开监狱。`);
      await movePlayerBy(player, total);
      const resolution = await resolveLanding(player, tileById(player.pos), total);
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
      await movePlayerBy(player, total);
      const resolution = await resolveLanding(player, tileById(player.pos), total);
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
    for (let step = 0; step < steps; step += 1) {
      player.pos = (player.pos + 1) % BOARD.length;
      if (player.pos === 0) {
        player.cash += GO_SALARY;
        addLog(`${player.name} 经过起点，领取 ${money(GO_SALARY)}。`);
      }
      renderBoard();
      positionTokens();
      refreshIcons();
      await delay(135);
    }
    setEffect("land", { tileId: player.pos, playerId: player.id });
    saveGame();
  }

  function setPlayerPosition(player, position, collectGo = false) {
    const wrapped = position < player.pos;
    player.pos = position;
    if (collectGo && (wrapped || position === 0)) {
      player.cash += GO_SALARY;
      addLog(`${player.name} 经过起点，领取 ${money(GO_SALARY)}。`);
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
      openDrawnCard("world", player, () => finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble)));
      return { deferred: true };
    }

    if (tile.type === "tax") {
      addLog(`${player.name} 到达 ${tile.name}，应缴 ${money(tile.amount)}。`);
      const paid = chargePlayer(player, tile.amount, null, tile.name);
      if (!paid) {
        pendingDebt.afterResolved = () => finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble));
        return { deferred: true };
      }
      showToast(`已缴纳 ${tile.name} ${money(tile.amount)}。`, "receipt");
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
        addLog(`${player.name} 停在自由广场，领取度假金 ${money(amount)}。`);
        showToast(`领取度假金 ${money(amount)}。`, "banknote");
        setEffect("vacation", { tileId: tile.id, playerId: player.id, amount });
        return { deferred: false };
      }
      addLog(`${player.name} 到达自由广场，免费休整。`);
      showToast("自由广场：本回合无需额外支付。", "coffee");
      return { deferred: false };
    }

    if (tile.type === "jail") {
      addLog(`${player.name} 只是路过监狱，安全探监。`);
      return { deferred: false };
    }

    if (tile.type === "start") {
      showToast(`停在起点，领取 ${money(GO_SALARY)}。`, "flag");
      return { deferred: false };
    }

    return { deferred: false };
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

  function openPurchaseModal(player, tile) {
    game.phase = "action";
    renderAll();
    const canBuy = player.cash >= tile.price;
    const color = tileColor(tile);
    const country = tile.country ? COUNTRIES[tile.country].name : tile.type === "transport" ? "环球交通" : "公共事业";
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">UNOWNED PROPERTY</span>
          <h2 class="modal-title">${escapeHtml(tile.name)}待售</h2>
          <p class="modal-subtitle">${escapeHtml(player.name)}，你可以现在买下这处产业。持有该国全部地产后，空地租金翻倍，并可开始建房。</p>
        </div>
        ${propertyPreviewHtml(tile)}
        <div class="ownership-note">
          <span class="ownership-dot" style="--owner-color:${player.color}"></span>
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
      player.cash -= tile.price;
      setPropertyOwner(tile.id, player.id);
      setEffect("purchase", {
        tileId: tile.id,
        playerId: player.id,
        amount: tile.price,
        color: tileColor(tile),
      });
      addLog(`${player.name} 以 ${money(tile.price)} 买下 ${tileLabel(tile)}。`);
      hideGeneric();
      showToast(`买下 ${tile.name}，地契已归入你的资产。`, "badge-check");
      finishTurnAfterRoll(player, Boolean(game.lastRoll?.isDouble));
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
        return `<div class="auction-player${passed ? " is-passed" : ""}${leading ? " is-leading" : ""}" style="--auction-color:${participant.color}">
          <span class="auction-avatar" style="--auction-color:${participant.color}">${escapeHtml(playerInitials(participant.name))}</span>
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
          <span><small>${escapeHtml(tile.country ? `${COUNTRIES[tile.country].name} · ${tile.name}` : tile.type === "transport" ? "环球交通" : "公共事业")}</small><strong>${escapeHtml(tile.name)}</strong></span>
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
    bind("passAuctionBtn", "click", passAuction);
  }

  function placeAuctionBid(amount) {
    const auction = game?.auction;
    if (!auction) return;
    const actor = playerById(auctionActorId());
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
    saveGame();
    renderAll();
  }

  function passAuction() {
    const auction = game?.auction;
    if (!auction) return;
    const actor = playerById(auctionActorId());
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
    game.phase = "end";
    lastAuctionSignature = null;
    saveGame();
    renderAll();
  }

  function propertyPreviewHtml(tile) {
    const color = tileColor(tile);
    const country = tile.country ? COUNTRIES[tile.country] : null;
    const subtitle = country ? `${country.name} · ${country.code}` : tile.type === "transport" ? "环球交通" : "公共事业";
    let rows = "";
    if (tile.type === "property") {
      rows = [
        ["空地租金", tile.rents[0]],
        ["国家成套", tile.rents[0] * 2],
        ["1 栋房屋", tile.rents[1]],
        ["2 栋房屋", tile.rents[2]],
        ["3 栋房屋", tile.rents[3]],
        ["4 栋房屋", tile.rents[4]],
        ["旅馆", tile.rents[5]],
      ]
        .map(
          ([label, value]) =>
            `<div class="rent-row"><span>${label}</span><strong>${money(value)}</strong></div>`,
        )
        .join("");
    } else if (tile.type === "transport") {
      rows = [1, 2, 3, 4]
        .map(
          (count) =>
            `<div class="rent-row"><span>拥有 ${count} 处交通</span><strong>${money([0, 25, 50, 100, 200][count])}</strong></div>`,
        )
        .join("");
    } else {
      rows = `
        <div class="rent-row"><span>拥有 1 处公共事业</span><strong>骰子点数 × 4</strong></div>
        <div class="rent-row"><span>拥有 2 处公共事业</span><strong>骰子点数 × 10</strong></div>`;
    }
    return `
      <div class="property-preview">
        <div class="property-preview-band" style="--property-color:${color}">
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
          <span class="ownership-dot" style="--owner-color:${owner.color}"></span>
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
    game.phase = "action";
    renderAll();
    const cards = deck === "fund" ? FUND_CARDS : WORLD_CARDS;
    const card = cards[Math.floor(Math.random() * cards.length)];
    const deckName = deck === "fund" ? "世界基金" : "世界卡";
    showGeneric(
      `
        <div class="modal-title-row">
          <span class="modal-kicker">${deck === "fund" ? "WORLD FUND" : "WORLD CARD"}</span>
          <h2 class="modal-title">${escapeHtml(deckName)}</h2>
          <p class="modal-subtitle">${escapeHtml(player.name)} 抽到了一张世界事件卡。</p>
        </div>
        <div class="card-draw">
          ${icon(card.icon || (deck === "fund" ? "landmark" : "sparkles"))}
          <h3>${escapeHtml(card.title)}</h3>
          <p>${escapeHtml(card.text)}</p>
        </div>
        <div class="modal-actions">
          <button class="modal-button dark" id="resolveCardBtn" type="button">执行卡片</button>
        </div>
      `,
      { dismissible: false },
    );
    bind("resolveCardBtn", "click", () => {
      hideGeneric();
      applyDrawnCard(card, player, onDone);
    });
  }

  function applyDrawnCard(card, player, onDone) {
    addLog(`${player.name} 抽到「${card.title}」：${card.text}`);

    if (card.action === "go") {
      player.pos = 0;
      player.cash += GO_SALARY;
      addLog(`${player.name} 领取起点收入 ${money(GO_SALARY)}。`);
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
        <div class="modal-actions">
          <button class="modal-button accent" id="payDebtBtn" type="button" ${canPay ? "" : "disabled"}>${icon("wallet")} 立即结算</button>
          <button class="modal-button dark" id="manageDebtAssetsBtn" type="button">${icon("landmark")} 管理资产</button>
          <button class="modal-button danger" id="declareBankruptBtn" type="button">宣布破产</button>
        </div>
      `,
      {
        dismissible: false,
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
          <h2 class="modal-title">确认 ${escapeHtml(payer.name)} 破产？</h2>
          <p class="modal-subtitle">破产后，现有现金和产业将转交给${pendingDebt.creditorId !== null ? "债权玩家" : "银行"}。这个操作不可撤销。</p>
        </div>
        <div class="modal-actions">
          <button class="modal-button danger" id="confirmBankruptBtn" type="button">确认破产</button>
          <button class="modal-button ghost" id="cancelBankruptBtn" type="button">返回结算</button>
        </div>
      `,
      { dismissible: false },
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

    ownedTiles(payer.id).forEach((tile) => {
      const prop = getProperty(tile.id);
      prop.houses = 0;
      prop.owner = creditor ? creditor.id : null;
      if (!creditor) prop.mortgaged = false;
    });
    if (creditor) {
      creditor.cash += payer.cash;
    }
    addLog(`${payer.name} 宣布破产，${creditor ? `全部资产转交给 ${creditor.name}` : "产业收归银行"}。`);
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
                <h4><span class="country-swatch" style="--swatch:${country.color}"></span>${escapeHtml(country.name)}</h4>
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
            <h4><span class="country-swatch" style="--swatch:#3f5d51"></span>环球网络</h4>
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
          <p class="modal-subtitle">${debtMode ? "出售房屋、抵押地产来凑齐欠款。" : "在整国成套且未抵押时，可以按顺序建房；房屋最多升到旅馆。"}</p>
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
    const canMortgageNow = gameSettings().allowMortgage && prop.houses === 0 && !prop.mortgaged;
    const unmortgageCost = Math.ceil(tile.price * 0.55);
    const canUnmortgageNow = gameSettings().allowMortgage && prop.mortgaged && player.cash >= unmortgageCost;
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

  function handleAssetAction(player, tileId, action) {
    if (online.active && (!isMyTurn() || player.id !== online.playerId || game.phase === "gameover")) return;
    const tile = tileById(tileId);
    const prop = getProperty(tileId);
    if (!tile || prop.owner !== player.id) return;

    if (action === "build") {
      if (!canBuildOnTile(player, tile)) {
        showToast("需要整国持有且按顺序建房。", "circle-alert");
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
      if (prop.houses > 0) {
        showToast("请先卖掉房屋，再抵押地产。", "house");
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

  function canBuildOnTile(player, tile) {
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
      return online.room?.players.find((roomPlayer) => roomPlayer.id === item.id)?.connected !== false;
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
                `<option value="${item.id}" ${draft?.toId === item.id ? "selected" : ""}>${escapeHtml(item.name)} · ${money(item.cash)}</option>`,
            )
            .join("")}
        </select>
      </div>
      <div id="tradeComposer"></div>
    `, { cardClass: "trade-modal-card" });
    bind("tradeRecipient", "change", renderTradeComposer);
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

    const propertyChecklist = (tiles, side) =>
      tiles.length
        ? tiles
            .map((tile) => {
              const prop = getProperty(tile.id);
              const disabled = prop.houses > 0;
              const meta = [
                tile.country ? COUNTRIES[tile.country].name : tile.type === "transport" ? "环球交通" : "公共事业",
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
        : '<p class="trade-empty">暂无可交易地产</p>';

    document.getElementById("tradeComposer").innerHTML = `
      <div class="trade-composer-note">
        ${icon("shield-check")}
        <span><strong>提案不会立即生效</strong><small>发送后仍需对方确认，双方资产才会同时变更。</small></span>
      </div>
      <div class="trade-columns">
        <div class="trade-box" style="--trade-color:${player.color}">
          <div class="trade-box-head">
            <span class="trade-avatar" style="--trade-color:${player.color}">${escapeHtml(playerInitials(player.name))}</span>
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
        <div class="trade-box" style="--trade-color:${recipient.color}">
          <div class="trade-box-head">
            <span class="trade-avatar" style="--trade-color:${recipient.color}">${escapeHtml(playerInitials(recipient.name))}</span>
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
    const composer = document.getElementById("tradeComposer");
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
      <div style="--summary-color:${player.color}"><span>你付出</span><strong>${escapeHtml(describe(giveTiles, giveCash))}</strong></div>
      <i data-lucide="arrow-left-right"></i>
      <div style="--summary-color:${recipient.color}"><span>你获得</span><strong>${escapeHtml(describe(getTiles, getCash))}</strong></div>`;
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
    showToast(`交易提案已发送给 ${recipient.name}，等待对方确认。`, "send");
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
              tile.country ? COUNTRIES[tile.country].name : tile.type === "transport" ? "环球交通" : "公共事业",
            )}${prop.mortgaged ? " · 已抵押" : ""}</small></span>
            <span class="offer-item-price">${money(tile.price)}</span>
          </div>`);
      });
      return items.length ? items.join("") : `<div class="offer-empty">${escapeHtml(fallback)}</div>`;
    };
    const assetValue = (propertyIds, cash) =>
      Math.round(Number(cash || 0) + propertyIds.reduce((sum, id) => sum + Number(tileById(id)?.price || 0), 0));
    const side = (player, title, propertyIds, cash, fallback) => `
      <div class="offer-side" style="--offer-color:${player.color}">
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

  function endTurn() {
    if (!game || busy || pendingDebt || game.phase !== "end" || game.phase === "gameover") return;
    const leavingId = currentPlayer().id;
    addLog(`${currentPlayer().name} 结束回合。`);
    game.doubles = 0;
    advanceToNextPlayer();
    saveGame();
    renderAll();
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
    saveGame();
    renderAll();
    openWinnerModal();
  }

  function openWinnerModal() {
    const winner = game?.winnerId !== null ? playerById(game.winnerId) : null;
    if (!winner) return;
    const assets = ownedTiles(winner.id);
    const canRestart = !online.active || online.playerId === online.room?.hostId;
    showGeneric(
      `
        <div class="winner-panel">
          <div class="winner-crown">${icon("crown")}</div>
          <span class="modal-kicker">WORLD CHAMPION</span>
          <h2>${escapeHtml(winner.name)} 赢下环球</h2>
          <p>其他玩家都已破产出局。你在这张世界棋盘上守住了最后的现金流。</p>
          <div class="winner-stats">
            <div class="winner-stat"><strong>${money(winner.cash)}</strong><span>剩余现金</span></div>
            <div class="winner-stat"><strong>${assets.length}</strong><span>持有产业</span></div>
            <div class="winner-stat"><strong>${money(netWorth(winner.id))}</strong><span>总净资产</span></div>
          </div>
          <div class="modal-actions" style="justify-content:center">
            ${
              canRestart
                ? '<button class="modal-button accent" id="winnerNewGameBtn" type="button">再开一局</button>'
                : ""
            }
            <button class="modal-button ghost" id="winnerViewAssetsBtn" type="button">查看资产</button>
            ${canRestart || !online.active ? "" : '<button class="modal-button ghost" id="winnerWaitRestartBtn" type="button">等待房主重开</button>'}
          </div>
        </div>
      `,
      { dismissible: false },
    );
    bind("winnerNewGameBtn", "click", () => {
      hideGeneric();
      if (online.active) {
        window.OnlineClient.send({ type: "restart_room" });
      } else {
        openSetup({ preserveNames: true });
      }
    });
    bind("winnerViewAssetsBtn", "click", () => openAssetsModal(winner.id));
    bind("winnerWaitRestartBtn", "click", () => showToast("房主可以从结算页再开一局。", "hourglass"));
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
          <h2 class="modal-title">环球大亨规则</h2>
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
          <div class="help-item">${icon("dices")}<strong>移动与奖励</strong><p>掷两颗骰子沿棋盘前进。经过或停在起点领取 $200；掷出对子可再掷一次，连续三次对子直接入狱。</p></div>
          <div class="help-item">${icon("landmark")}<strong>买地与收租</strong><p>停在无主产业上可选择购买。别人再次停到时支付租金；${settings.rentDouble ? "本局成套空地租金翻倍。" : "本局成套空地不额外翻倍。"}</p></div>
          <div class="help-item">${icon("building-2")}<strong>建房与旅馆</strong><p>整国持有且没有抵押时，${settings.evenBuild ? "同一组房屋必须按均建规则逐级建设。" : "本局关闭均建限制，可以集中发展单块地产。"}第 5 级建筑为旅馆，租金大幅提高。</p></div>
          <div class="help-item">${icon("handshake")}<strong>玩家交易</strong><p>现金和地产可以自由交换。带建筑的产业不能直接交易，需要先卖掉房屋。</p></div>
          <div class="help-item">${icon("shield")}<strong>监狱</strong><p>入狱后最多尝试三回合掷出对子，也可以立即支付 $50 保释。${
            settings.jailCollectRent
              ? "本局开启监狱收租，业主在监狱中仍可收取名下产业租金。"
              : "本局关闭监狱收租，业主在监狱期间暂停收取租金。"
          }</p></div>
          <div class="help-item">${icon("lock-keyhole")}<strong>抵押与破产</strong><p>${settings.allowMortgage ? "本局开放抵押：可按地价一半抵押，赎回需支付 55%。" : "本局关闭抵押，只能用现金、卖房或交易筹资。"}无法结清欠款时，可以宣布破产并转移资产。</p></div>
          <div class="help-item">${icon("banknote")}<strong>度假金池</strong><p>${settings.vacationCash ? "本局税款和银行费用会进入度假金池，停在自由广场可领取全部余额。" : "本局不启用度假金池，税款直接归银行，自由广场没有奖金。"}</p></div>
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

  function setConnectionStatus(state, label, mode = online.mode) {
    online.connected = state === "online";
    online.mode = mode || "idle";
    dom.connectionPill.dataset.state = state;
    dom.connectionPill.dataset.mode = online.mode;
    dom.connectionLabel.textContent = label;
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
    showFormError("");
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
        <div class="lobby-player lobby-seat ${player.id === online.playerId ? "is-you" : ""} ${player.connected ? "is-online" : "is-offline"}">
          <span class="lobby-avatar" style="--avatar-color:${COLORS[player.id] || "#61736a"}">${escapeHtml(playerInitials(player.name))}</span>
          <span class="seat-player-copy">
            <strong>${escapeHtml(player.name)}${player.id === online.playerId ? "（你）" : ""}</strong>
            <small><i class="seat-status-dot"></i>${player.connected ? "已连接" : "暂时离线"}</small>
          </span>
          ${player.id === room.hostId ? '<span class="host-badge"><i data-lucide="crown"></i>房主</span>' : `<span class="seat-number">${String(index + 1).padStart(2, "0")}</span>`}
        </div>`;
    }).join("");

    const isHost = room.hostId === online.playerId;
    dom.startGameBtn.hidden = false;
    dom.startGameBtn.disabled = !isHost || room.players.length < 2;
    dom.startGameLabel.textContent =
      !isHost
        ? "等待房主开局"
        : room.players.length < 2
          ? "等待朋友加入"
          : `开始游戏 · ${room.players.length} 人`;
    dom.leaveRoomBtn.hidden = room.started;
    renderSessionChip();
    refreshIcons();
  }

  function handleJoined(message) {
    online.active = true;
    online.token = message.token;
    online.playerId = message.playerId;
    online.room = message.room;
    const joinedPlayer = message.room.players.find((player) => player.id === message.playerId);
    saveSession(message.room.code, message.playerId, message.token, joinedPlayer?.name || "");
    setConnectionStatus("online", `房间 ${message.room.code}`, window.OnlineClient.mode);
    const url = new URL(window.location.href);
    url.searchParams.set("room", message.room.code);
    window.history.replaceState({}, "", url);
    if (message.game) {
      applyRemoteGame(message.game);
      return;
    }
    showLobbyView();
    showModal(dom.setupModal);
  }

  function createOnlineRoom() {
    const name = dom.onlineNameInput.value.trim();
    if (!name) {
      showFormError("先输入你的名字，再创建房间。");
      dom.onlineNameInput.focus();
      return;
    }
    showFormError("");
    try {
      window.OnlineClient.send({ type: "create_room", name });
    } catch {
      showFormError("服务器尚未连接，请稍后再试。");
    }
  }

  function joinOnlineRoom(explicitCode = null) {
    const code = String(explicitCode || dom.roomCodeInput.value || "")
      .toUpperCase()
      .trim();
    const name = dom.onlineNameInput.value.trim();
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
      window.OnlineClient.send({ type: "join_room", code, name });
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
    renderAll();
    refreshIcons();
    updateBodyLock();
  }

  function normalizeIncomingGame(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.players)) return null;
    const normalized = {
      ...snapshot,
      players: snapshot.players.map((player) => ({
        ...player,
        bankrupt: Boolean(player.bankrupt),
        inJail: Boolean(player.inJail),
        pos: player.inJail ? jailTileId() : player.pos,
      })),
      settings: normalizeGameSettings(snapshot.settings),
      vacationPot: Math.max(0, Number(snapshot.vacationPot) || 0),
      logs: Array.isArray(snapshot.logs) ? snapshot.logs : [],
    };
    normalized.currentPlayerIndex = Math.max(
      0,
      Math.min(normalized.currentPlayerIndex || 0, normalized.players.length - 1),
    );
    normalized.round = normalized.round || 1;
    normalized.doubles = normalized.doubles || 0;
    normalized.phase =
      normalized.phase === "gameover"
        ? "gameover"
        : ["roll", "end", "action", "auction"].includes(normalized.phase)
          ? normalized.phase
          : "roll";
    if (normalized.phase === "auction" && !normalized.auction?.propertyId) {
      normalized.phase = "end";
      normalized.auction = null;
    }
    return normalized;
  }

  function applyRemoteGame(snapshot) {
    const normalized = normalizeIncomingGame(snapshot);
    if (!normalized) return;
    const previousTurn = game?.currentPlayerIndex;
    const previousRound = game?.round;
    online.applyingRemote = true;
    game = normalized;
    if (online.lastEffectId === null) online.lastEffectId = game.effect?.id || null;
    busy = false;
    pendingDebt = null;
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
    const turnChanged =
      previousTurn !== undefined &&
      (previousTurn !== game.currentPlayerIndex || previousRound !== game.round);
    if (isMyTurn() && turnChanged && game.phase !== "gameover") {
      showToast("轮到你了。", "sparkles");
      playSound("turn");
    }
    if (game.phase === "gameover" && game.winnerId !== null) openWinnerModal();
  }

  function handleGameStart(message) {
    online.room = message.room;
    showLobbyView();
    dom.onlineStatusText.textContent =
      online.room.hostId === online.playerId ? "正在创建本局棋盘…" : "房主已开始，正在等待棋盘同步…";
    if (online.room.hostId === online.playerId) {
      const players = online.room.players
        .slice()
        .sort((a, b) => a.id - b.id);
      online.lastPositions.clear();
      online.lastEffectId = null;
      createGame(
        players.map((player) => player.name),
        players.map((player) => player.id),
        online.room.settings,
      );
      showGameScreen();
    }
  }

  function handleRoomReset(message) {
    online.room = message.room;
    game = null;
    pendingDebt = null;
    online.lastEffectId = null;
    online.lastPositions.clear();
    hideGeneric();
    showLobbyView();
    showModal(dom.setupModal);
    renderAll();
    showToast("房主已重开房间，可以再次准备。", "refresh-cw");
  }

  function leaveOnlineRoom() {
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
    game = null;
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
    dom.roomCodeInput.addEventListener("input", () => {
      dom.roomCodeInput.value = dom.roomCodeInput.value.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 6);
    });
    dom.startGameBtn.addEventListener("click", startOnlineGame);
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
    window.addEventListener("resize", positionTokens);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && dom.genericModal.classList.contains("show")) {
        dismissGeneric();
      }
    });
    document.addEventListener(
      "pointerdown",
      () => {
        if (!soundMuted) getAudioContext();
      },
      { passive: true },
    );
  }

  function handleIncomingTrade(message) {
    if (Number(message.toId) !== Number(online.playerId) || !message.offer) return;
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
      renderLobby();
    });
    window.OnlineClient.on("game_start", handleGameStart);
    window.OnlineClient.on("game_state", (message) => {
      if (message.game) applyRemoteGame(message.game);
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
    window.OnlineClient.on("session_replaced", (message) => {
      showToast(message.message, "monitor-x");
    });
    window.OnlineClient.on("error", (message) => {
      showFormError(message.message || "操作失败，请重试。");
      if (game) showToast(message.message || "操作失败，请重试。", "circle-alert");
    });
  }

  function init() {
    cacheDom();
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
    } catch {
      // A saved name is optional.
    }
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

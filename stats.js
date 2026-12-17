/*
 * 大穷B（Monopoly）在线版 · 本局统计纯函数模块
 *
 * 同时支持浏览器（window.TycoonStats）与 Node（module.exports），不依赖 DOM 或棋盘全局。
 * 数据结构（game.stats，随棋局快照同步）：
 *   {
 *     version: 1,
 *     tileArrivals: { "0": 0, ... "39": 0 },      // 每个棋盘格本局“落点”次数（经过不算）
 *     jailCounts: { "0": 0, ... },                 // 每位玩家真正被送进监狱的次数
 *     history: [{ t: 0, round: 1, values: { "0": 1500, ... } }]  // 最多 200 个采样点
 *   }
 *
 * 安全边界：
 *   - 只保存数字、玩家 id 键与棋盘格 id 键，不保存玩家输入的名字/文案，界面渲染时从当前
 *     玩家列表与当前棋盘数据读取并经 game.js 转义。
 *   - 未知字段一律丢弃；非法 tile id / player id 丢弃；计数、金额、history 长度均有上限。
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    try {
      root.TycoonStats = api;
    } catch {
      // 只读全局对象时忽略；Node 仍可通过 module.exports 使用。
    }
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var VERSION = 1;
  var BOARD_LENGTH = 40;
  var MAX_PLAYERS = 8;
  var MAX_PLAYER_ID = 63;
  var MAX_TILE_ID = BOARD_LENGTH - 1;
  var MAX_HISTORY = 200;
  var MAX_TILE_ARRIVALS = 1000000;
  var MAX_JAIL_COUNT = 100000;
  var MAX_WORTH = 1000000000000; // 1e12，避免恶意快照用超大数值撑爆图表/序列化
  var MAX_ROUND = 1000000;
  var MAX_T = 1000000000;

  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function own(container, key) {
    return Boolean(container) && Object.prototype.hasOwnProperty.call(container, key);
  }

  function clampNumber(value, fallback, min, max) {
    var number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    number = Math.trunc(number);
    if (number < min) return min;
    if (number > max) return max;
    return number;
  }

  function clampCount(value, max, fallback) {
    return clampNumber(value, fallback === undefined ? 0 : fallback, 0, max);
  }

  function clampWorth(value, fallback) {
    return clampNumber(value, fallback === undefined ? 0 : fallback, 0, MAX_WORTH);
  }

  function validPlayerId(value) {
    if (typeof value === "boolean" || value === null || value === undefined || value === "") return null;
    var number = Number(value);
    if (!Number.isInteger(number) || number < 0 || number > MAX_PLAYER_ID) return null;
    return number;
  }

  function validTileId(value) {
    if (typeof value === "boolean" || value === null || value === undefined || value === "") return null;
    var number = Number(value);
    if (!Number.isInteger(number) || number < 0 || number > MAX_TILE_ID) return null;
    return number;
  }

  // 从当前玩家列表（对象数组，或直接 id 数组）提取合法且不重复的玩家 id，最多 8 位。
  function playerIdsOf(players) {
    var ids = [];
    var seen = new Set();
    var list = Array.isArray(players) ? players : [];
    for (var index = 0; index < list.length && ids.length < MAX_PLAYERS; index += 1) {
      var entry = list[index];
      var rawId = entry && typeof entry === "object" ? entry.id : entry;
      var id = validPlayerId(rawId);
      if (id === null || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    return ids;
  }

  function emptyTileArrivals() {
    var out = {};
    for (var tileId = 0; tileId <= MAX_TILE_ID; tileId += 1) out[String(tileId)] = 0;
    return out;
  }

  function readCounter(container, key) {
    if (Array.isArray(container)) {
      var indexValue = Number(key);
      if (!Number.isInteger(indexValue) || indexValue < 0 || indexValue >= container.length) return 0;
      return container[indexValue];
    }
    if (isPlainObject(container) && own(container, key)) return container[key];
    return 0;
  }

  function cleanWorthValues(values, playerIds) {
    var out = {};
    for (var index = 0; index < playerIds.length; index += 1) {
      var id = playerIds[index];
      var raw = readCounter(values, String(id));
      out[String(id)] = clampWorth(raw, 0);
    }
    return out;
  }

  function createStats(players, options) {
    options = isPlainObject(options) ? options : {};
    var ids = playerIdsOf(players);
    var values = {};
    var list = Array.isArray(players) ? players : [];
    var byId = new Map();
    for (var index = 0; index < list.length; index += 1) {
      var entry = list[index];
      if (!entry || typeof entry !== "object") continue;
      var id = validPlayerId(entry.id);
      if (id !== null && !byId.has(id)) byId.set(id, entry);
    }
    for (var i = 0; i < ids.length; i += 1) {
      var player = byId.get(ids[i]);
      values[String(ids[i])] = clampWorth(player ? player.cash : 0, 0);
    }
    var jailCounts = {};
    for (var j = 0; j < ids.length; j += 1) jailCounts[String(ids[j])] = 0;
    return {
      version: VERSION,
      tileArrivals: emptyTileArrivals(),
      jailCounts: jailCounts,
      history: [
        {
          t: 0,
          round: clampNumber(options.round, 1, 1, MAX_ROUND),
          values: values,
        },
      ],
    };
  }

  // 白名单清洗：永远返回一个结构合法的 stats（不会因为 stats 畸形而拒绝整盘棋局）。
  // players 为当前棋局玩家（或房间成员）列表；fallback 用于旧快照/缺 history 时合成起点采样。
  function sanitizeStats(raw, players, fallback) {
    var ids = playerIdsOf(players);
    var idsSet = new Set(ids);
    var fallbackObject = isPlainObject(fallback) ? fallback : {};
    var fallbackRound = clampNumber(fallbackObject.round, 1, 1, MAX_ROUND);
    var fallbackValues = cleanWorthValues(fallbackObject.values, ids);

    if (!isPlainObject(raw)) {
      return {
        version: VERSION,
        tileArrivals: emptyTileArrivals(),
        jailCounts: ids.reduce(function (acc, id) {
          acc[String(id)] = 0;
          return acc;
        }, {}),
        history: [{ t: 0, round: fallbackRound, values: fallbackValues }],
      };
    }

    var tileArrivals = emptyTileArrivals();
    var rawTiles = raw.tileArrivals;
    if (isPlainObject(rawTiles) || Array.isArray(rawTiles)) {
      for (var tileId = 0; tileId <= MAX_TILE_ID; tileId += 1) {
        var rawCount = readCounter(rawTiles, String(tileId));
        tileArrivals[String(tileId)] = clampCount(rawCount, MAX_TILE_ARRIVALS, 0);
      }
    }

    var jailCounts = {};
    var rawJail = raw.jailCounts;
    for (var idIndex = 0; idIndex < ids.length; idIndex += 1) {
      var playerId = ids[idIndex];
      jailCounts[String(playerId)] = clampCount(readCounter(rawJail, String(playerId)), MAX_JAIL_COUNT, 0);
    }

    var history = [];
    var rawHistory = Array.isArray(raw.history) ? raw.history : [];
    // 过大的数组先取“首点 + 最近 199 点”，既保留开局基线又限制工作量。
    var candidates;
    if (rawHistory.length > 1000) {
      candidates = rawHistory.slice(0, MAX_HISTORY - 1).concat(rawHistory.slice(-1));
    } else {
      candidates = rawHistory;
    }
    var previousT = -1;
    var previousRound = fallbackRound;
    for (var h = 0; h < candidates.length; h += 1) {
      var entry = candidates[h];
      if (!isPlainObject(entry) || !isPlainObject(entry.values)) continue;
      var roundValue = clampNumber(entry.round, previousRound, 1, MAX_ROUND);
      var tNumber = Number(entry.t);
      var tValue =
        Number.isInteger(tNumber) && tNumber >= 0 && tNumber <= MAX_T && tNumber > previousT ? tNumber : previousT + 1;
      if (tValue > MAX_T) tValue = MAX_T;
      previousT = tValue;
      previousRound = roundValue;
      history.push({
        t: tValue,
        round: roundValue,
        values: cleanWorthValues(entry.values, ids),
      });
    }
    if (!history.length) {
      history.push({ t: 0, round: fallbackRound, values: fallbackValues });
    } else if (history.length > MAX_HISTORY) {
      // 保留首点（开局）和最近的点；与 appendHistory 的裁剪策略一致。
      history = [history[0]].concat(history.slice(-(MAX_HISTORY - 1)));
    }

    return {
      version: VERSION,
      tileArrivals: tileArrivals,
      jailCounts: jailCounts,
      history: history,
    };
  }

  // 落点计数：每次移动结束并落在某格时 +1（经过不算，掷骰与卡牌移动/入狱都走这里）。
  function recordTileArrival(stats, tileId, amount) {
    if (!isPlainObject(stats)) return false;
    var id = validTileId(tileId);
    if (id === null) return false;
    if (!isPlainObject(stats.tileArrivals)) stats.tileArrivals = emptyTileArrivals();
    var key = String(id);
    var current = clampCount(own(stats.tileArrivals, key) ? stats.tileArrivals[key] : 0, MAX_TILE_ARRIVALS, 0);
    var delta = clampNumber(amount === undefined ? 1 : amount, 1, 1, MAX_TILE_ARRIVALS);
    stats.tileArrivals[key] = Math.min(MAX_TILE_ARRIVALS, current + delta);
    return true;
  }

  // 入狱计数：只统计实际被 sendToJail 的玩家；必须先存在于 stats.jailCounts 白名单中。
  function recordJailEntry(stats, playerId, amount) {
    if (!isPlainObject(stats)) return false;
    var id = validPlayerId(playerId);
    if (id === null) return false;
    if (!isPlainObject(stats.jailCounts)) stats.jailCounts = {};
    var key = String(id);
    if (!own(stats.jailCounts, key)) return false;
    var current = clampCount(stats.jailCounts[key], MAX_JAIL_COUNT, 0);
    var delta = clampNumber(amount === undefined ? 1 : amount, 1, 1, MAX_JAIL_COUNT);
    stats.jailCounts[key] = Math.min(MAX_JAIL_COUNT, current + delta);
    return true;
  }

  // 追加一个采样点：t 单调递增，history 超过 200 点时丢弃第二个点（保留开局与最近的点）。
  function appendHistory(stats, entry) {
    if (!isPlainObject(stats)) return false;
    if (!isPlainObject(entry)) return false;
    if (!Array.isArray(stats.history)) stats.history = [];
    var history = stats.history;
    // 玩家 id 白名单：优先用 createStats/sanitizeStats 建立的 jailCounts 键；没有时退回 values 的合法键。
    var ids = isPlainObject(stats.jailCounts) && Object.keys(stats.jailCounts).length
      ? playerIdsOf(
          Object.keys(stats.jailCounts)
            .map(function (key) {
              return validPlayerId(key);
            })
            .filter(function (value) {
              return value !== null;
            }),
        )
      : [];
    var rawValues = isPlainObject(entry.values) ? entry.values : {};
    if (!ids.length) {
      Object.keys(rawValues).forEach(function (key) {
        var id = validPlayerId(key);
        if (id !== null && ids.length < MAX_PLAYERS && !ids.includes(id)) ids.push(id);
      });
    }
    var values = cleanWorthValues(rawValues, ids);
    var last = history.length ? history[history.length - 1] : null;
    var previousT = last && Number.isInteger(Number(last.t)) ? Number(last.t) : -1;
    var t = previousT + 1;
    if (t > MAX_T) t = MAX_T;
    var roundValue = clampNumber(entry.round, last ? clampNumber(last.round, 1, 1, MAX_ROUND) : 1, 1, MAX_ROUND);
    var point = { t: t, round: roundValue, values: values };
    if (history.length >= MAX_HISTORY) {
      if (history.length > 1) history.splice(1, 1);
      else history.shift();
    }
    history.push(point);
    return true;
  }

  // 踢人/清理时同步移除该玩家的统计键，避免残留已不在棋局中的玩家 id。
  function removePlayer(stats, playerId) {
    if (!isPlainObject(stats)) return false;
    var id = validPlayerId(playerId);
    if (id === null) return false;
    var key = String(id);
    if (isPlainObject(stats.jailCounts)) delete stats.jailCounts[key];
    if (Array.isArray(stats.history)) {
      for (var index = 0; index < stats.history.length; index += 1) {
        var point = stats.history[index];
        if (point && isPlainObject(point.values)) delete point.values[key];
      }
    }
    return true;
  }

  // 用现有 netWorth 口径（现金 + 未抵押地产地价 + 房屋/旅馆建筑价值）估算玩家净资产。
  // 供旧快照缺少 stats 时合成起点值；正常对局由 game.js 的 netWorth() 直接取值。
  function estimateNetWorthValues(players, properties, board) {
    var ids = playerIdsOf(players);
    var values = {};
    var list = Array.isArray(players) ? players : [];
    var cashById = new Map();
    for (var index = 0; index < list.length; index += 1) {
      var entry = list[index];
      if (!entry || typeof entry !== "object") continue;
      var id = validPlayerId(entry.id);
      if (id !== null) cashById.set(id, entry.cash);
    }
    for (var i = 0; i < ids.length; i += 1) values[String(ids[i])] = clampWorth(cashById.get(ids[i]), 0);
    if (!Array.isArray(board) || !isPlainObject(properties)) return values;
    for (var b = 0; b < board.length; b += 1) {
      var tile = board[b];
      if (!tile || !["property", "transport", "utility"].includes(tile.type)) continue;
      var prop = readCounter(properties, String(tile.id));
      if (!isPlainObject(prop)) continue;
      var ownerId = validPlayerId(prop.owner);
      if (ownerId === null || !own(values, String(ownerId))) continue;
      var tileValue = 0;
      if (prop.mortgaged !== true) tileValue += clampCount(tile.price, MAX_WORTH, 0);
      if (tile.type === "property") {
        tileValue += clampCount(prop.houses, 5, 0) * clampCount(tile.houseCost, MAX_WORTH, 0);
      }
      values[String(ownerId)] = clampWorth(values[String(ownerId)] + tileValue, 0);
    }
    return values;
  }

  // 地点到达次数排行：名字来自当前棋盘数据，按次数降序（同次数按棋盘顺序），包含 0 次地点。
  function rankTiles(stats, board) {
    var list = Array.isArray(board) ? board : [];
    var arrivals = isPlainObject(stats) && (isPlainObject(stats.tileArrivals) || Array.isArray(stats.tileArrivals))
      ? stats.tileArrivals
      : {};
    var rows = [];
    for (var index = 0; index < list.length; index += 1) {
      var tile = list[index];
      if (!tile || typeof tile !== "object") continue;
      var tileId = validTileId(tile.id);
      if (tileId === null) continue;
      rows.push({
        tileId: tileId,
        name: String(tile.name === undefined || tile.name === null ? "" : tile.name),
        type: String(tile.type || ""),
        count: clampCount(readCounter(arrivals, String(tileId)), MAX_TILE_ARRIVALS, 0),
      });
    }
    rows.sort(function (a, b) {
      return b.count - a.count || a.tileId - b.tileId;
    });
    return rows;
  }

  // 监狱之王：返回全员入狱次数、最高次数及并列领跑者；全员 0 时 leaders 为空。
  function jailLeaderboard(stats, players) {
    var list = Array.isArray(players) ? players : [];
    var ids = playerIdsOf(list);
    var byId = new Map();
    for (var i = 0; i < list.length; i += 1) {
      var entry = list[i];
      if (!entry || typeof entry !== "object") continue;
      var id = validPlayerId(entry.id);
      if (id !== null && !byId.has(id)) byId.set(id, entry);
    }
    var counts = isPlainObject(stats) ? stats.jailCounts : null;
    var rows = ids.map(function (id) {
      var player = byId.get(id) || {};
      return {
        id: id,
        name: String(player.name === undefined || player.name === null ? "" : player.name),
        color: String(player.color || ""),
        isBot: player.isBot === true,
        count: clampCount(readCounter(counts, String(id)), MAX_JAIL_COUNT, 0),
      };
    });
    var max = rows.reduce(function (top, row) {
      return Math.max(top, row.count);
    }, 0);
    var leaders = max > 0
      ? rows.filter(function (row) {
          return row.count === max;
        })
      : [];
    return { rows: rows, max: max, leaders: leaders, allZero: max === 0, tied: leaders.length > 1 };
  }

  return {
    VERSION: VERSION,
    BOARD_LENGTH: BOARD_LENGTH,
    MAX_PLAYERS: MAX_PLAYERS,
    MAX_PLAYER_ID: MAX_PLAYER_ID,
    MAX_TILE_ID: MAX_TILE_ID,
    MAX_HISTORY: MAX_HISTORY,
    MAX_TILE_ARRIVALS: MAX_TILE_ARRIVALS,
    MAX_JAIL_COUNT: MAX_JAIL_COUNT,
    MAX_WORTH: MAX_WORTH,
    createStats: createStats,
    sanitizeStats: sanitizeStats,
    recordTileArrival: recordTileArrival,
    recordJailEntry: recordJailEntry,
    appendHistory: appendHistory,
    removePlayer: removePlayer,
    estimateNetWorthValues: estimateNetWorthValues,
    rankTiles: rankTiles,
    jailLeaderboard: jailLeaderboard,
  };
});

/**
 * PracticeHelper — Mineflayer bot for the Practice PvP server.
 *
 * Security model:
 *  - Only OWNER_USERNAME (from .env) may issue /practicebot commands, in chat,
 *    whispers, or via the PracticeHelperPlugin bridge (token-checked).
 *  - The NVIDIA API layer only receives the owner's task text + bot telemetry.
 *
 * Run: node index.js   (or: npm start)
 * Deploy: bot-hosting.net — Node >= 18, start command `node index.js`.
 */

require('dotenv').config();
const mineflayer = require('mineflayer');

let pathfinder;
try { pathfinder = require('mineflayer-pathfinder'); } catch (e) {
  console.warn('[boot] mineflayer-pathfinder missing — goto/follow degraded to basic walk');
}
const registry = require('./commands');
const state = require('./lib/state');

const CFG = {
  host: process.env.MC_HOST || 'india3.freegamehost.xyz',
  port: parseInt(process.env.MC_PORT || '25825', 10),
  username: process.env.MC_USERNAME || 'PracticeHelper',
  version: process.env.MC_VERSION || '1.21.1',
  owner: process.env.OWNER_USERNAME || 'HidayatXDark',
  pluginToken: process.env.PLUGIN_TOKEN || ''
};

const BRIDGE = 'practicehelper:bridge';
let bot = null;
let attempts = 0;
let reconnectTimer = null;

if (!CFG.pluginToken) {
  console.warn('[boot] PLUGIN_TOKEN empty — plugin bridge messages will be rejected');
}
if (!process.env.NVIDIA_API_KEY) {
  console.warn('[boot] NVIDIA_API_KEY empty — /practicebot ai will log a warning and skip');
}

let lastDisconnectReason = '';

// FGH-style "sleeping" servers look offline until a join attempt wakes them,
// then boot for ~1 minute before accepting players. When we see that signal —
// or a plain connection failure — retry every 10s so the bot joins the moment
// the server is up. Real kicks (ban, whitelist, ...) keep the backoff.
const WAKE_PATTERNS = [
  'start command issued', 'please wait', 'server is starting', 'still starting',
  'connection refused', 'econnrefused', 'enotfound', 'econnaborted', 'econnreset',
  'etimedout', 'timeout', 'socket hang up'
];

function isWakeSignal(reason) {
  const text = String(reason || '').toLowerCase();
  return WAKE_PATTERNS.some(p => text.includes(p));
}

function scheduleReconnect(reason) {
  if (reconnectTimer) return;
  if (isWakeSignal(reason)) {
    console.log(`[bot] ${reason} — server offline/waking, retrying in 10s`);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 10000);
    return;
  }
  const delay = Math.min(60000, 5000 * Math.pow(2, attempts++)); // 5s → 10 → 20 → 40 → 60s cap
  console.log(`[bot] ${reason} — reconnecting in ${delay / 1000}s (attempt ${attempts})`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, delay);
}

function connect() {
  console.log(`[bot] connecting to ${CFG.host}:${CFG.port} as ${CFG.username}...`);
  bot = mineflayer.createBot({
    host: CFG.host,
    port: CFG.port,
    username: CFG.username,
    auth: 'offline',
    version: CFG.version // pinned: the server's reported version string is not parseable by mineflayer
  });

  if (pathfinder) bot.loadPlugin(pathfinder.pathfinder);

  bot.once('login', () => console.log('[bot] logged in as ' + bot.username));

  bot.once('spawn', () => {
    console.log(`[bot] spawned at ${fmtPos(bot)}`);
    attempts = 0;
    state.connectedAt = Date.now();

    // Paper kicks bots with "invalid_player_movement" when the physics loop
    // sends move packets before chunks are loaded client-side — the bot would
    // fall through unloaded terrain and its first position packet looks
    // illegal. Freeze physics until chunks load (max 10s), then start.
    bot.physicsEnabled = false;
    const start = () => {
      if (!bot || !bot.entity) return;
      bot.physicsEnabled = true;
      setupBridge();
      bot.chat('PracticeHelper bot is online!');
    };
    const chunks = bot.waitForChunksToLoad ? bot.waitForChunksToLoad() : Promise.resolve();
    Promise.race([chunks, new Promise(r => setTimeout(r, 10000))])
      .then(() => setTimeout(start, 1000));

    if (pathfinder) {
      const { Movements } = pathfinder;
      const mcData = require('minecraft-data')(bot.version);
      bot.pathfinder.setMovements(new Movements(bot, mcData));
      followLoop();
    }
  });

  // ---- Owner command intake -------------------------------------------
  bot.on('chat', (username, message) => handleOwnerText(username, message));
  bot.on('whisper', (username, message) => handleOwnerText(username, message));

  function handleOwnerText(username, message) {
    if (username !== CFG.owner) return; // ignore everyone else
    const text = message.trim();
    if (!text.startsWith('/practicebot')) return;
    const args = text.slice('/practicebot'.length).trim().split(/\s+/).filter(Boolean);
    console.log(`[cmd] ${username}: /practicebot ${args.join(' ')}`);
    registry.dispatch(bot, args, username);
  }

  // ---- Plugin bridge (PracticeHelperPlugin) ----------------------------
  function setupBridge() {
    try {
      bot._client.registerChannel(
        BRIDGE,
        raw => raw.toString('utf8'),            // deserialize: buffer → string
        str => Buffer.from(String(str), 'utf8') // serialize:   string → buffer
      );
      bot._client.on(BRIDGE, raw => {
        let msg;
        try { msg = JSON.parse(raw); } catch (e) { return; }
        if (!CFG.pluginToken || msg.token !== CFG.pluginToken) {
          console.warn('[bridge] rejected message (bad/missing token)');
          return;
        }
        if (msg.type === 'command' && msg.from === CFG.owner) {
          const args = (msg.args || []).map(String);
          console.log(`[bridge] ${msg.from}: /practicebot ${args.join(' ')}`);
          registry.dispatch(bot, args, msg.from);
        }
      });
      console.log('[bridge] channel registered: ' + BRIDGE);
    } catch (e) {
      console.warn('[bridge] registration failed: ' + e.message);
    }
  }

  // Send an authenticated action to the plugin (console command / chat)
  bot.sendBridge = (type, payload = {}) => {
    if (!CFG.pluginToken) return false;
    try {
      bot._client.writeChannel(BRIDGE, JSON.stringify({ token: CFG.pluginToken, type, ...payload }));
      return true;
    } catch (e) { return false; }
  };

  function followLoop() {
    const { GoalNear } = require('mineflayer-pathfinder').goals;
    setInterval(() => {
      if (!state.following || !bot.entity) return;
      const target = bot.players[state.following]?.entity?.position;
      if (!target) return;
      const dist = target.distanceTo(bot.entity.position);
      if (dist > 2.5) bot.pathfinder.setGoal(new GoalNear(target.x, target.y, target.z, 1), true);
      else if (dist < 1.5) bot.pathfinder.setGoal(null);
    }, 500);
  }

  // ---- Lifecycle --------------------------------------------------------
  bot.on('kicked', reason => {
    lastDisconnectReason = readable(reason);
    console.log('[bot] kicked:', lastDisconnectReason);
  });
  bot.on('error', err => {
    lastDisconnectReason = err.message;
    console.error('[bot] error:', err.message);
  });
  bot.on('end', () => {
    bot = null;
    scheduleReconnect(lastDisconnectReason || 'disconnected');
    lastDisconnectReason = '';
  });

  return bot;
}

function fmtPos(b) {
  const p = b.entity.position;
  return `X: ${p.x.toFixed(0)}, Y: ${p.y.toFixed(0)}, Z: ${p.z.toFixed(0)}`;
}

function readable(reason) {
  try {
    if (typeof reason === 'object' && reason !== null) {
      return reason.text || reason.translate || JSON.stringify(reason);
    }
    const j = JSON.parse(reason);
    return j.text || j.translate || JSON.stringify(j);
  } catch (e) { return String(reason); }
}

process.on('SIGTERM', () => { console.log('[bot] SIGTERM — quitting'); bot?.quit(); process.exit(0); });
process.on('SIGINT', () => { console.log('[bot] SIGINT — quitting'); bot?.quit(); process.exit(0); });

// Desktop app bridge: watch desktop/command.txt — the local config app writes
// commands there (one per write) and the bot runs them as if the owner typed
// them in chat. Security: localhost-only channel, still owner-gated.
const fs = require('fs');
const path = require('path');
const CMD_FILE = path.join(__dirname, 'desktop', 'command.txt');
let lastCmd = '';
try { if (fs.existsSync(CMD_FILE)) lastCmd = fs.readFileSync(CMD_FILE, 'utf8'); } catch (e) { /* ignore */ }

fs.watchFile(CMD_FILE, { interval: 500 }, () => {
  let text = '';
  try { text = fs.readFileSync(CMD_FILE, 'utf8').trim(); } catch (e) { return; }
  if (!text || text === lastCmd) return;
  lastCmd = text;
  console.log('[desktop-cmd] ' + text);
  if (!bot) { console.log('[desktop-cmd] bot not connected — ignored'); return; }
  const args = text.replace(/^\/practicebot\s*/i, '').trim().split(/\s+/).filter(Boolean);
  registry.dispatch(bot, args, CFG.owner);
});

connect();

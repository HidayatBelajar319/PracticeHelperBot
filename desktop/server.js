/**
 * PracticeHelper Desktop — local configuration app
 *
 * A tiny localhost web app (no Electron, no build step) that:
 *   - shows live bot status (connection, position, health, uptime)
 *   - edits config (owner, host, port, username, version, reconnect)
 *   - edits .env (OWNER_USERNAME, NVIDIA_API_KEY, PLUGIN_TOKEN, MC_*)
 *   - sends chat commands to the running bot (status, follow, stop, say...)
 *   - starts / stops the bot process itself
 *
 * Run:  node desktop/server.js      (then a browser window opens itself)
 * Stop: close the terminal or Ctrl+C
 */

const express = require('express');
const { exec, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const net = require('net');
require('dotenv').config();

const ROOT = path.join(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');
const CONFIG_PATH = path.join(ROOT, 'lib', 'state.js');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------- helpers

function readEnv() {
  const raw = fs.readFileSync(ENV_PATH, 'utf8');
  const out = {};
  raw.split(/\r?\n/).forEach(line => {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
  return out;
}

function writeEnv(env) {
  const order = ['OWNER_USERNAME', 'NVIDIA_API_KEY', 'PLUGIN_TOKEN',
                 'MC_HOST', 'MC_PORT', 'MC_USERNAME', 'MC_VERSION'];
  const seen = new Set();
  const lines = [];
  for (const key of order) {
    if (env[key] !== undefined) { lines.push(`${key}=${env[key]}`); seen.add(key); }
  }
  for (const [k, v] of Object.entries(env)) {
    if (!seen.has(k) && /^[A-Z_]+$/.test(k)) lines.push(`${k}=${v}`);
  }
  fs.writeFileSync(ENV_PATH, lines.join('\n') + '\n', 'utf8');
}

function isPortOpen(host, port, timeoutMs = 2000) {
  return new Promise(resolve => {
    const s = net.createConnection({ host, port: Number(port) });
    const done = r => { s.destroy(); resolve(r); };
    s.setTimeout(timeoutMs);
    s.once('connect', () => done(true));
    s.once('timeout', () => done(false));
    s.once('error', () => done(false));
  });
}

// ---------------------------------------------------------------- bot process

let botProc = null;
let botLog = [];

function botLogPush(line) {
  botLog.push(line);
  if (botLog.length > 400) botLog.shift();
}

function startBot() {
  if (botProc) return { ok: false, msg: 'Bot is already running' };
  botLog = [];
  botProc = spawn(process.execPath, ['index.js'], { cwd: ROOT });
  botProc.stdout.on('data', d => d.toString().split(/\r?\n/).filter(Boolean).forEach(botLogPush));
  botProc.stderr.on('data', d => d.toString().split(/\r?\n/).filter(Boolean).forEach(l => botLogPush('[err] ' + l)));
  botProc.on('exit', code => { botLogPush(`[desktop] bot exited with code ${code}`); botProc = null; });
  botLogPush('[desktop] bot started');
  return { ok: true, msg: 'Bot started' };
}

function stopBot() {
  if (!botProc) return { ok: false, msg: 'Bot is not running' };
  botProc.kill();
  botProc = null;
  botLogPush('[desktop] bot stopped by user');
  return { ok: true, msg: 'Bot stopped' };
}

// ---------------------------------------------------------------- api

app.get('/api/status', async (req, res) => {
  const env = readEnv();
  const host = env.MC_HOST || 'india3.freegamehost.xyz';
  const port = env.MC_PORT || '25825';
  const serverUp = await isPortOpen(host, port);
  res.json({
    botRunning: !!botProc,
    serverReachable: serverUp,
    host, port,
    owner: env.OWNER_USERNAME || '',
    hasNvidiaKey: !!(env.NVIDIA_API_KEY && env.NVIDIA_API_KEY.length > 0),
    hasPluginToken: !!(env.PLUGIN_TOKEN && env.PLUGIN_TOKEN.length > 0),
    username: env.MC_USERNAME || 'PracticeHelper',
    version: env.MC_VERSION || '1.21.1',
    log: botLog.slice(-120)
  });
});

app.get('/api/config', (req, res) => {
  const env = readEnv();
  // Never leak the NVIDIA key or token to the UI — only "is set" flags.
  res.json({
    OWNER_USERNAME: env.OWNER_USERNAME || '',
    NVIDIA_API_KEY_set: !!(env.NVIDIA_API_KEY && env.NVIDIA_API_KEY.length > 0),
    PLUGIN_TOKEN_set: !!(env.PLUGIN_TOKEN && env.PLUGIN_TOKEN.length > 0),
    MC_HOST: env.MC_HOST || 'india3.freegamehost.xyz',
    MC_PORT: env.MC_PORT || '25825',
    MC_USERNAME: env.MC_USERNAME || 'PracticeHelper',
    MC_VERSION: env.MC_VERSION || '1.21.1'
  });
});

app.post('/api/config', (req, res) => {
  const env = readEnv();
  const b = req.body || {};
  if (b.OWNER_USERNAME !== undefined) env.OWNER_USERNAME = b.OWNER_USERNAME.trim();
  if (b.MC_HOST !== undefined) env.MC_HOST = b.MC_HOST.trim();
  if (b.MC_PORT !== undefined) env.MC_PORT = String(b.MC_PORT).trim();
  if (b.MC_USERNAME !== undefined) env.MC_USERNAME = b.MC_USERNAME.trim();
  if (b.MC_VERSION !== undefined) env.MC_VERSION = b.MC_VERSION.trim();
  // secrets only overwritten when a non-empty value is given
  if (b.NVIDIA_API_KEY) env.NVIDIA_API_KEY = b.NVIDIA_API_KEY.trim();
  if (b.PLUGIN_TOKEN) env.PLUGIN_TOKEN = b.PLUGIN_TOKEN.trim();
  writeEnv(env);
  res.json({ ok: true, msg: 'Config saved. Restart the bot to apply.' });
});

app.post('/api/bot/start', (req, res) => res.json(startBot()));
app.post('/api/bot/stop',  (req, res) => res.json(stopBot()));

app.post('/api/bot/command', (req, res) => {
  const { text } = req.body || {};
  if (!text || !text.trim()) return res.json({ ok: false, msg: 'Empty command' });
  if (!botProc) return res.json({ ok: false, msg: 'Bot is not running' });
  // Feed the command through the bot's stdin? Mineflayer has no stdin handler,
  // so commands go via a simple IPC file the bot watches.
  const cmdFile = path.join(ROOT, 'desktop', 'command.txt');
  fs.writeFileSync(cmdFile, text.trim(), 'utf8');
  res.json({ ok: true, msg: 'Command queued: ' + text.trim() });
});

// ---------------------------------------------------------------- boot

const PORT = process.env.DESKTOP_PORT || 7788;
app.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log('[desktop] PracticeHelper config app running at ' + url);
  // Auto-open the browser (GUI feel without Electron)
  const cmd = process.platform === 'win32' ? `start "" "${url}"`
            : process.platform === 'darwin' ? `open "${url}"`
            : `xdg-open "${url}"`;
  exec(cmd, () => {});
});

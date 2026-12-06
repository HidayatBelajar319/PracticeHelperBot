#!/usr/bin/env node
/**
 * PracticeHelperBot — CLI management tool.
 *
 * Usage: node cli.js <command> [args...]
 *
 * Commands:
 *   start                    Start the bot
 *   stop                     Stop the bot (if running)
 *   restart                  Restart the bot
 *   status                   Show bot status
 *   config                   Show current configuration
 *   config set <key> <value> Set a config value
 *   send <command>           Send a command to the running bot
 *   logs                     Show recent bot logs
 *   help                     Show this help
 *
 * Config keys: OWNER_USERNAME, NVIDIA_API_KEY, PLUGIN_TOKEN, MC_HOST, MC_PORT, MC_USERNAME, MC_VERSION
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = __dirname;
const ENV_PATH = path.join(ROOT, '.env');
const PID_FILE = path.join(ROOT, 'bot.pid');
const LOG_FILE = path.join(ROOT, 'bot.log');
const CMD_FILE = path.join(ROOT, 'cli-command.txt');

function readEnv() {
  if (!fs.existsSync(ENV_PATH)) return {};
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

function isRunning() {
  if (!fs.existsSync(PID_FILE)) return false;
  const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
  if (isNaN(pid)) return false;
  try {
    process.kill(pid, 0); // signal 0 just checks existence
    return true;
  } catch (e) {
    return false;
  }
}

function getPid() {
  if (!fs.existsSync(PID_FILE)) return null;
  return parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
}

function startBot() {
  if (isRunning()) {
    console.log('Bot is already running (PID:', getPid() + ')');
    return;
  }
  const env = readEnv();
  console.log('Starting PracticeHelperBot...');
  console.log('Config:', {
    host: env.MC_HOST || 'india3.freegamehost.xyz',
    port: env.MC_PORT || '25825',
    username: env.MC_USERNAME || 'PracticeHelper',
    version: env.MC_VERSION || '1.21.1',
    owner: env.OWNER_USERNAME || 'HidayatXDark'
  });
  
  const bot = spawn(process.execPath, ['index.js'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false
  });
  
  fs.writeFileSync(PID_FILE, String(bot.pid), 'utf8');
  
  const logStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });
  bot.stdout.pipe(logStream);
  bot.stderr.pipe(logStream);
  
  bot.stdout.on('data', d => process.stdout.write(d));
  bot.stderr.on('data', d => process.stderr.write(d));
  
  bot.on('exit', (code) => {
    fs.unlinkSync(PID_FILE);
    console.log(`\nBot exited with code ${code}`);
  });
  
  console.log(`Bot started (PID: ${bot.pid}). Logs: ${LOG_FILE}`);
  console.log('Use "node cli.js stop" to stop it.');
}

function stopBot() {
  const pid = getPid();
  if (!pid || !isRunning()) {
    console.log('Bot is not running.');
    if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE);
    return;
  }
  try {
    process.kill(pid, 'SIGTERM');
    console.log('Stop signal sent to bot (PID:', pid + ')');
    // Wait for process to exit
    const start = Date.now();
    while (isRunning() && Date.now() - start < 5000) {
      // busy wait
    }
    if (isRunning()) {
      process.kill(pid, 'SIGKILL');
      console.log('Bot force-killed.');
    } else {
      console.log('Bot stopped gracefully.');
    }
  } catch (e) {
    console.error('Error stopping bot:', e.message);
  }
}

function restartBot() {
  stopBot();
  setTimeout(startBot, 1000);
}

function showStatus() {
  const env = readEnv();
  const running = isRunning();
  console.log('=== PracticeHelperBot Status ===');
  console.log('Running:', running ? 'YES (PID: ' + getPid() + ')' : 'NO');
  console.log('Server:', env.MC_HOST || 'india3.freegamehost.xyz', ':', env.MC_PORT || '25825');
  console.log('Bot username:', env.MC_USERNAME || 'PracticeHelper');
  console.log('MC version:', env.MC_VERSION || '1.21.1');
  console.log('Owner:', env.OWNER_USERNAME || 'HidayatXDark');
  console.log('NVIDIA API key:', env.NVIDIA_API_KEY ? 'SET' : 'NOT SET');
  console.log('Plugin token:', env.PLUGIN_TOKEN ? 'SET' : 'NOT SET');
  if (fs.existsSync(LOG_FILE)) {
    const stats = fs.statSync(LOG_FILE);
    console.log('Log file:', LOG_FILE, '(' + (stats.size / 1024).toFixed(1) + ' KB)');
  }
}

function showConfig() {
  const env = readEnv();
  console.log('=== Current Configuration (.env) ===');
  for (const [k, v] of Object.entries(env)) {
    if (k.includes('KEY') || k.includes('TOKEN') || k.includes('PASSWORD')) {
      console.log(`${k}=${v ? '***hidden***' : '(empty)'}`);
    } else {
      console.log(`${k}=${v || '(empty)'}`);
    }
  }
}

function setConfig(key, value) {
  const validKeys = ['OWNER_USERNAME', 'NVIDIA_API_KEY', 'PLUGIN_TOKEN', 'MC_HOST', 'MC_PORT', 'MC_USERNAME', 'MC_VERSION'];
  if (!validKeys.includes(key)) {
    console.error('Invalid config key. Valid keys:', validKeys.join(', '));
    return;
  }
  const env = readEnv();
  env[key] = value;
  writeEnv(env);
  console.log(`Set ${key} = ${key.includes('KEY') || key.includes('TOKEN') ? '***hidden***' : value}`);
  console.log('Restart the bot for changes to take effect.');
}

function sendCommand(text) {
  if (!isRunning()) {
    console.error('Bot is not running. Start it first with "node cli.js start".');
    return;
  }
  fs.writeFileSync(CMD_FILE, text.trim(), 'utf8');
  console.log('Command sent to bot:', text.trim());
}

function showLogs(lines = 50) {
  if (!fs.existsSync(LOG_FILE)) {
    console.log('No log file found.');
    return;
  }
  const content = fs.readFileSync(LOG_FILE, 'utf8');
  const allLines = content.split(/\r?\n/).filter(l => l.trim());
  const recent = allLines.slice(-lines);
  console.log(`=== Last ${recent.length} log lines ===`);
  recent.forEach(l => console.log(l));
}

function showHelp() {
  console.log(`
PracticeHelperBot CLI
=====================

Usage: node cli.js <command> [args...]

Commands:
  start                    Start the bot in the background
  stop                     Stop the bot
  restart                  Restart the bot
  status                   Show bot status and configuration
  config                   Show current configuration
  config set <key> <value> Set a configuration value
  send <command>           Send a command to the running bot
  logs [lines]             Show recent bot logs (default: 50)
  help                     Show this help

Config keys:
  OWNER_USERNAME    Minecraft username of the bot owner (default: HidayatXDark)
  NVIDIA_API_KEY    NVIDIA API key for AI features (optional)
  PLUGIN_TOKEN      Shared secret with PracticeHelperPlugin (required for bridge)
  MC_HOST           Server host (default: india3.freegamehost.xyz)
  MC_PORT           Server port (default: 25825)
  MC_USERNAME       Bot username (default: PracticeHelper)
  MC_VERSION        Minecraft protocol version (default: 1.21.1)

Examples:
  node cli.js start
  node cli.js config set NVIDIA_API_KEY nvapi-xxxxx
  node cli.js send "/practicebot help"
  node cli.js send "/practicebot goto 100 70 200"
  node cli.js logs 100
`);
}

// Main
const args = process.argv.slice(2);
const cmd = args[0] || 'help';

switch (cmd) {
  case 'start': startBot(); break;
  case 'stop': stopBot(); break;
  case 'restart': restartBot(); break;
  case 'status': showStatus(); break;
  case 'config': {
    if (args[1] === 'set') setConfig(args[2], args.slice(3).join(' '));
    else showConfig();
    break;
  }
  case 'send': sendCommand(args.slice(1).join(' ')); break;
  case 'logs': showLogs(parseInt(args[1]) || 50); break;
  case 'help':
  default: showHelp();
}
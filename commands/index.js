// Command registry — loads every module in commands/ and dispatches by name.
const state = require('../lib/state');

const modules = [
  require('./help'),
  require('./status'),
  require('./move'),
  require('./actions'),
  require('./config'),
  require('./ai')
];

const registry = {};
for (const mod of modules) {
  for (const name of mod.commands) {
    registry[name] = mod;
  }
}

function dispatch(bot, args, sender) {
  const [name, ...rest] = args;
  if (!name || !registry[name]) {
    registry.help.handler(bot, [], sender, state);
    return;
  }
  const entry = registry[name].handler
    ? registry[name]
    : registry[name][name]; // grouped module exposes per-command entries
  if (!entry || typeof entry.handler !== 'function') {
    registry.help.handler(bot, [], sender, state);
    return;
  }
  Promise.resolve(entry.handler(bot, rest, sender, state)).catch(err => {
    console.error('[command error]', name, err);
    bot.chat('§cCommand failed: ' + err.message);
  });
}

module.exports = { dispatch, registry, state };

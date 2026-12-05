const { queryNVIDIA } = require('../ai/nvidia');
const registry = require('./index');

// Map an AI action to a real subcommand dispatch
function perform(bot, state, decision, sender) {
  const a = decision.action;
  const d = decision.details || {};
  const run = (name, args) => registry.dispatch(bot, [name, ...args], sender);
  switch (a) {
    case 'goto':  return run('goto', [d.x, d.y, d.z].map(String));
    case 'look':  return run('look', [d.x, d.y, d.z].map(String));
    case 'follow':
    case 'come':  return run('follow', []);
    case 'stop':  return run('stop', []);
    case 'say':   return run('say', [String(d.message || d.text || '')]);
    case 'equip': return run('equip', [d.slot === 'armor' ? 'armor' : 'hand']);
    case 'dig':   return run('dig', []);
    case 'place': return run('place', []);
    case 'drop':  return run('drop', [String(d.item || '')]);
    default:      return false;
  }
}

module.exports = {
  commands: ['ai'],
  description: 'Let the NVIDIA AI brain decide and perform a task',
  async handler(bot, args, sender, state) {
    const task = args.join(' ');
    if (!task) { bot.chat('§cUsage: /practicebot ai <task>'); return; }

    bot.chat('§7[AI] thinking: §f' + task);
    const context = JSON.stringify({
      pos: bot.entity.position.floored(),
      health: bot.health, food: bot.food,
      allowInteract: state.allowInteract,
      following: state.following
    });

    const decision = await queryNVIDIA(context, task);
    state.lastAI = decision;
    console.log('[AI] decision:', JSON.stringify(decision));

    if (!decision || decision.action === 'none') {
      bot.chat('§c[AI] no action (' + (decision?.reason || 'unknown') + ')');
      return;
    }
    const done = perform(bot, state, decision, sender);
    bot.chat(done
      ? '§a[AI] performing: §f' + decision.action + ' §7(' + Math.round((decision.confidence || 0) * 100) + '%)'
      : '§7[AI] no executable action for §f' + decision.action);
  }
};

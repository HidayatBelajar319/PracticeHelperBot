module.exports = {
  commands: ['allow.interact'],
  description: 'Toggle build/interact/PvP permission for the bot',
  handler(bot, args, sender, state) {
    const v = (args[0] || '').toLowerCase();
    if (v !== 'true' && v !== 'false') {
      bot.chat('§cUsage: /practicebot allow.interact <true|false> §7(current: ' + state.allowInteract + ')');
      return;
    }
    state.allowInteract = v === 'true';
    bot.chat('§aallow.interact §7→ §f' + state.allowInteract +
      ' §7(dig/place/attack ' + (state.allowInteract ? 'enabled' : 'disabled') + ')');
  }
};

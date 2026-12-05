module.exports = {
  commands: ['status'],
  description: 'Bot status report',
  handler(bot, args, sender, state) {
    const p = bot.entity.position;
    const mins = state.connectedAt ? Math.floor((Date.now() - state.connectedAt) / 60000) : 0;
    bot.chat([
      '§a§lPracticeHelper status:',
      '§7pos §f' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ' ' + p.z.toFixed(1) +
        ' §7| world §f' + (bot.game?.dimension || 'unknown'),
      '§7health §f' + bot.health.toFixed(0) + '/20 §7| food §f' + bot.food.toFixed(0) + '/20' +
        ' §7| ping §f' + (bot.players[bot.username]?.ping ?? '?') + 'ms',
      '§7uptime §f' + mins + 'm §7| following §f' + (state.following || 'nobody') +
        ' §7| interact §f' + (state.allowInteract ? 'allowed' : 'blocked')
    ].join('\n'));
  }
};

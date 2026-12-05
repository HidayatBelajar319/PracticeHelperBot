module.exports = {
  commands: ['help'],
  description: 'List all PracticeHelper commands',
  handler(bot, args, sender, state) {
    const lines = [
      '§a§lPracticeHelper §7— commands (§a' + sender + '§7):',
      '§f/practicebot help §7— this list',
      '§f/practicebot status §7— position, health, food, uptime',
      '§f/practicebot come §7| §ffollow §7— follow you',
      '§f/practicebot stop §7— stop moving',
      '§f/practicebot say <msg> §7— chat a message',
      '§f/practicebot equip <hand|armor> §7— equip best item',
      '§f/practicebot look <x y z> §7— look at coords',
      '§f/practicebot goto <x y z> §7— pathfind to coords',
      '§f/practicebot dig §7— dig targeted block',
      '§f/practicebot place §7— place held block',
      '§f/practicebot drop <item> §7— drop matching items',
      '§f/practicebot allow.interact <true|false> §7— allow build/interact/PvP',
      '§f/practicebot ai <task> §7— NVIDIA AI decides + performs the task'
    ];
    lines.forEach(l => bot.chat(l));
  }
};

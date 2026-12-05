const { GoalNear } = require('mineflayer-pathfinder').goals;
const { Vec3 } = require('vec3');

function startFollow(bot, sender, state) {
  state.following = sender;
  bot.chat('§aFollowing ' + sender + '. §7/practicebot stop to halt.');
}

function stopMove(bot, state) {
  state.following = null;
  try { bot.pathfinder?.setGoal(null); } catch (e) { /* no pathfinder */ }
  ['forward', 'back', 'left', 'right', 'jump', 'sprint', 'sneak'].forEach(c => bot.setControlState(c, false));
}

function gotoTo(bot, args, state) {
  const x = Math.round(parseFloat(args[0]));
  const y = Math.round(parseFloat(args[1]));
  const z = Math.round(parseFloat(args[2]));
  if ([x, y, z].some(Number.isNaN)) {
    bot.chat('§cUsage: /practicebot goto <x y z>');
    return;
  }
  bot.chat('§7Pathfinding to §f' + x + ' ' + y + ' ' + z + '§7...');
  if (!bot.pathfinder) {
    bot.chat('§cPathfinder unavailable.');
    return;
  }
  bot.pathfinder.setGoal(new GoalNear(x, y, z, 1), true);
  const check = setInterval(() => {
    const p = bot.entity.position;
    if (Math.abs(p.x - x) < 1.5 && Math.abs(p.y - y) < 1.5 && Math.abs(p.z - z) < 1.5) {
      clearInterval(check);
      bot.chat('§aArrived at ' + x + ' ' + y + ' ' + z);
    }
  }, 500);
  setTimeout(() => clearInterval(check), 120000);
}

function lookAt(bot, args) {
  const x = parseFloat(args[0]), y = parseFloat(args[1]), z = parseFloat(args[2]);
  if ([x, y, z].some(Number.isNaN)) {
    bot.chat('§cUsage: /practicebot look <x y z>');
    return;
  }
  bot.lookAt(new Vec3(x, y, z), true).then(
    () => bot.chat('§aLooking at ' + x + ' ' + y + ' ' + z),
    () => bot.chat('§cLook failed.')
  );
}

module.exports = {
  commands: ['come', 'follow', 'stop', 'goto', 'look'],
  come: { handler: (bot, a, s, st) => startFollow(bot, s, st) },
  follow: { handler: (bot, a, s, st) => startFollow(bot, s, st) },
  stop: { handler: (bot, a, s, st) => { stopMove(bot, st); bot.chat('§aStopped.'); } },
  goto: { handler: (bot, a, s, st) => gotoTo(bot, a, st) },
  look: { handler: (bot, a, s, st) => lookAt(bot, a) }
};

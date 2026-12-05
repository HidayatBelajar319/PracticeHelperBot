const { Vec3 } = require('vec3');

const WEAPON_SCORE = {
  netherite_sword: 10, diamond_sword: 9, iron_sword: 7, golden_sword: 5, stone_sword: 4, wooden_sword: 2,
  netherite_axe: 9, diamond_axe: 8, iron_axe: 6, stone_axe: 3, wooden_axe: 1
};
const ARMOR_SLOTS = {
  helmet: 'head', chestplate: 'torso', leggings: 'legs', boots: 'feet'
};

function gate(bot, state, what) {
  if (!state.allowInteract) {
    bot.chat('§cInteraction disabled. §7/practicebot allow.interact true to enable.');
    return false;
  }
  return true;
}

async function equipHand(bot) {
  const best = bot.inventory.items()
    .filter(i => WEAPON_SCORE[i.name])
    .sort((a, b) => WEAPON_SCORE[b.name] - WEAPON_SCORE[a.name])[0];
  if (!best) { bot.chat('§cNo weapon in inventory.'); return; }
  await bot.equip(best, 'hand');
  bot.chat('§aEquipped §f' + best.name);
}

async function equipArmor(bot) {
  let n = 0;
  for (const [keyword, slot] of Object.entries(ARMOR_SLOTS)) {
    const piece = bot.inventory.items()
      .filter(i => i.name.includes(keyword))
      .sort((a, b) => (b.name.includes('netherite') - a.name.includes('netherite')) ||
        (b.name.includes('diamond') - a.name.includes('diamond')))
      .sort((a, b) => b.name.length - a.name.length)[0]; // netherite names are longer
    if (piece) { try { await bot.equip(piece, slot); n++; } catch (e) { /* slot occupied */ } }
  }
  bot.chat(n ? '§aEquipped ' + n + ' armor piece(s).' : '§cNo armor in inventory.');
}

async function digBlock(bot) {
  let target = bot.blockAtCursor(5);
  if (!target || target.name === 'air') {
    const found = bot.findBlocks({
      matching: b => b.boundingBox === 'block' && b.name !== 'air',
      maxDistance: 4, count: 1
    });
    target = found.length ? bot.blockAt(found[0]) : null;
  }
  if (!target) { bot.chat('§cNo block within reach.'); return; }
  await bot.dig(target);
  bot.chat('§aDug §f' + target.name + ' §7@ ' + target.position.floored());
}

async function placeBlock(bot) {
  const ref = bot.blockAtCursor(5);
  if (!ref) { bot.chat('§cNo reference block in reach.'); return; }
  const faces = [[0, 1, 0], [0, -1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
  for (const [dx, dy, dz] of faces) {
    const pos = ref.position.offset(dx, dy, dz);
    const spot = bot.blockAt(pos);
    if (spot && (spot.name === 'air' || spot.boundingBox === 'empty')) {
      await bot.placeBlock(ref, new Vec3(dx, dy, dz));
      bot.chat('§aPlaced block at ' + pos.floored());
      return;
    }
  }
  bot.chat('§cNo free face around the targeted block.');
}

async function dropItems(bot, name) {
  const stacks = bot.inventory.items().filter(i => i.name.includes(name)).slice(0, 5);
  if (!stacks.length) { bot.chat('§cNo items matching §f' + name); return; }
  for (const s of stacks) await bot.tossStack(s);
  bot.chat('§aDropped ' + stacks.length + ' stack(s) of §f' + name);
}

module.exports = {
  commands: ['say', 'equip', 'dig', 'place', 'drop'],
  say: {
    handler(bot, args) {
      if (!args.length) { bot.chat('§cUsage: /practicebot say <msg>'); return; }
      bot.chat(args.join(' '));
    }
  },
  equip: {
    async handler(bot, args) {
      const what = (args[0] || 'hand').toLowerCase();
      if (what === 'armor') await equipArmor(bot); else await equipHand(bot);
    }
  },
  dig: {
    async handler(bot, args, s, state) {
      if (!gate(bot, state)) return;
      await digBlock(bot);
    }
  },
  place: {
    async handler(bot, args, s, state) {
      if (!gate(bot, state)) return;
      await placeBlock(bot);
    }
  },
  drop: {
    handler(bot, args) {
      if (!args[0]) { bot.chat('§cUsage: /practicebot drop <item>'); return; }
      dropItems(bot, args[0].toLowerCase()).catch(e => bot.chat('§cDrop failed: ' + e.message));
    }
  }
};

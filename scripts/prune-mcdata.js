/**
 * postinstall: shrink minecraft-data to only what PracticeHelper needs.
 *
 * The full package ships block/item/entity data for EVERY Minecraft version
 * and platform (~400 MB extracted). We pin the bot to a single version
 * (1.21.4), so everything else is dead weight — enough to fill the small
 * disks on free bot hosts and fail with ENOSPC.
 *
 * Keeps: data/pc/1.21.4, data/common, data/dataPaths.json, module root.
 * Deletes: data/pc/<other versions>, data/bedrock, data/pe.
 *
 * Best-effort: any failure only logs, never fails the npm install.
 */
const fs = require('fs');
const path = require('path');

const KEEP_PC = new Set(['1.21.4']);

try {
  const dataDir = path.join(__dirname, '..', 'node_modules', 'minecraft-data', 'minecraft-data', 'data');
  if (!fs.existsSync(dataDir)) {
    console.log('[prune-mcdata] minecraft-data not found — skipping');
  } else {
    let freedBytes = 0;
    const rm = p => {
      try {
        freedBytes += dirSize(p);
        fs.rmSync(p, { recursive: true, force: true });
      } catch (e) { /* ignore single-entry failures */ }
    };

    const pcDir = path.join(dataDir, 'pc');
    if (fs.existsSync(pcDir)) {
      for (const v of fs.readdirSync(pcDir)) {
        if (!KEEP_PC.has(v)) rm(path.join(pcDir, v));
      }
    }
    for (const plat of ['bedrock', 'pe']) {
      const p = path.join(dataDir, plat);
      if (fs.existsSync(p)) rm(p);
    }
    console.log(`[prune-mcdata] pruned ~${(freedBytes / 1048576).toFixed(1)} MB (kept pc/${[...KEEP_PC].join(', ')} + common)`);
  }
} catch (e) {
  console.warn('[prune-mcdata] skipped:', e.message);
}

function dirSize(p) {
  let total = 0;
  try {
    for (const entry of fs.readdirSync(p, { withFileTypes: true })) {
      const full = path.join(p, entry.name);
      if (entry.isDirectory()) total += dirSize(full);
      else total += fs.statSync(full).size;
    }
  } catch (e) { /* ignore */ }
  return total;
}

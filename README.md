# PracticeHelperBot

A **Mineflayer** bot for the Practice PvP server, powered by an **NVIDIA AI** brain
and a companion **Paper plugin** bridge. Built to run 24/7 on [bot-hosting.net](https://bot-hosting.net).

- **Bot account:** `PracticeHelper`
- **Server:** `india3.freegamehost.xyz:25825` (Paper)
- **Owner:** `HidayatXDark` (only this account can command the bot)

---

## Features

| Area | Details |
|------|---------|
| Connection | Auto-reconnect with exponential backoff (5s → 60s cap), survives kicks & restarts |
| Security | Only the owner (from `.env`) may issue commands; bridge messages are token-checked |
| Commands | `help, status, come, follow, stop, say, equip, look, goto, dig, place, drop, allow.interact, ai` |
| AI brain | NVIDIA NIM (OpenAI-compatible) translates free-form tasks into bot actions |
| Plugin bridge | `/practicebot <args>` in game → forwarded to the bot; bot can run console commands back |
| Interact gate | `/practicebot allow.interact true\|false` toggles build/interact/attack ability |

## Project layout

```
index.js              Bot entry: connection, security, command routing, plugin bridge
commands/             One module per command group (help, status, move, actions, config, ai)
ai/nvidia.js          NVIDIA NIM client — free-form task → JSON action decision
lib/state.js          Shared runtime state (following, allowInteract, uptime)
plugin/               Companion Paper plugin (PracticeHelperPlugin) + build instructions
.env                  Secrets — NEVER commit (see .gitignore)
package.json          Dependencies + `npm start`, engines: node >= 18
```

## Desktop config app (localhost)

A built-in control panel for configuring the AI/bot without touching files:

```
Start.bat    → terminal visible, panel opens at http://127.0.0.1:7788
Start.vbs    → double-click, no terminal window (GUI only)
```

Features:
- **Status** — bot running / server reachable / NVIDIA key set / plugin token set (live)
- **Start / Stop the bot process** from the panel
- **Send commands as the owner** — `help`, `status`, `stop`, `allow.interact`, or anything else
- **Edit config** — owner name, bot username, server host/port, MC version, NVIDIA key, plugin token (written to `.env`; secrets never displayed, only replaced)

Runs on `127.0.0.1` only — nothing is exposed to the network. Port can be
changed with a `DESKTOP_PORT` env var.

## Setup (local)

```bash
npm install
```

Edit `.env`:

```env
OWNER_USERNAME=HidayatXDark
NVIDIA_API_KEY=          # leave empty to run without AI; fill for /practicebot ai
PLUGIN_TOKEN=            # secret shared with the Paper plugin (any random string)
# Optional overrides:
# MC_HOST=india3.freegamehost.xyz
# MC_PORT=25825
# MC_USERNAME=PracticeHelper
# MC_VERSION=1.21.1
```

Run:

```bash
npm start
```

If `NVIDIA_API_KEY` is empty the bot still runs all basic commands and logs a warning.

## Deploy to bot-hosting.net

1. Push this repo to GitHub: `https://github.com/HidayatBelajar319/PracticeHelperBot`
2. On bot-hosting.net create a **Node.js bot** server (Node **18+**; 20/22 recommended).
3. Connect the GitHub repo (or upload the project zip).
4. Set the **start command** to: `node index.js` (same as `npm start`).
5. In the panel's **environment variables** section add the same values as `.env`:
   `OWNER_USERNAME`, `NVIDIA_API_KEY`, `PLUGIN_TOKEN` (and optionally `MC_*`).
6. Start the bot. Logs show `[bot] logged in as PracticeHelper` on success.
7. The bot auto-reconnects with exponential backoff if the server restarts.

> Do **not** commit `.env` — it is already in `.gitignore`. Set secrets in the panel.

### Troubleshooting: `ENOSPC: no space left on device` during install

`minecraft-data` (a Mineflayer dependency) is ~400 MB because it bundles data for
every Minecraft version. This repo installs a **postinstall prune**
(`scripts/prune-mcdata.js`) that deletes everything except the pinned version
(1.21.4) — final footprint ~30 MB.

If the install still ran out of disk **during** extraction (the prune only runs
after), clean the container once, then reinstall:

1. In the panel file manager, delete the `node_modules` folder.
2. In the panel console, run: `npm cache clean --force`
   (or delete the `.npm` folder in the container home).
3. Start the server again — the panel reruns `npm install`, which now ends
   with the prune and needs far less space.

## Install the Paper plugin (server side)

Full instructions in [`plugin/BUILD.md`](plugin/BUILD.md). Short version:

```bash
cd plugin && gradle build
```

1. Copy `plugin/build/libs/PracticeHelperPlugin-1.0.0.jar` to the server's `plugins/`.
2. Start the server, then set `bridge-token` in
   `plugins/PracticeHelperPlugin/config.yml` to the same value as `PLUGIN_TOKEN` in the bot's `.env`.
3. Restart the server.

Now, in game as the owner:

```
/practicebot help
/practicebot status
/practicebot goto 100 70 200
```

The plugin forwards these to the bot over the `practicehelper:bridge` channel.
The bot can also run console commands through the bridge (token-checked).

## Command reference

| Command | Effect |
|---------|--------|
| `/practicebot help` | List all commands |
| `/practicebot status` | Position, health, food, ping, uptime |
| `/practicebot come` / `follow` | Follow the owner |
| `/practicebot stop` | Stop moving |
| `/practicebot say <msg>` | Chat a message |
| `/practicebot equip <hand\|armor>` | Equip best weapon / armor pieces |
| `/practicebot look <x y z>` | Look at coordinates |
| `/practicebot goto <x y z>` | Pathfind to coordinates |
| `/practicebot dig` | Dig the targeted/nearest block |
| `/practicebot place` | Place held block against target face |
| `/practicebot drop <item>` | Drop matching stacks |
| `/practicebot allow.interact <true\|false>` | Allow/deny the bot's block interaction & PvP |
| `/practicebot ai <task>` | NVIDIA AI decides and performs the task |

## Security model

- Chat/whisper commands are accepted **only** from `OWNER_USERNAME`.
- Plugin bridge commands are accepted only if `from` equals the owner.
- Bot→server actions (`console`, `chat`) require the exact `PLUGIN_TOKEN`
  and must arrive over the bot's own connection — anything else is logged and dropped.
- `.env` is git-ignored; never log its values.

## Interacting / PvP on the server

The bot can build, interact and fight. Gate its ability with:

```
/practicebot allow.interact true|false
```

For PracticePlugin-protected areas, also add the bot to the area allow list by
name (stable across respawns):

```
/area allow <areaname> PracticeHelper
```

## License

MIT — see repository.

# Building PracticeHelperPlugin

## Requirements
- JDK 21 or newer
- Gradle 8.x/9.x (or use the wrapper copied from PracticePlugin, see below)

## Build
```bash
cd plugin
gradle build        # or: gradlew.bat build on Windows with a wrapper
```
Output: `plugin/build/libs/PracticeHelperPlugin-1.0.0.jar`

## Install on the Paper server
1. Copy the jar into the server's `plugins/` folder.
2. Start the server once — `plugins/PracticeHelperPlugin/config.yml` is created.
3. Edit `config.yml`:
   - `bot-name`: the bot's Minecraft account (`PracticeHelper`)
   - `bridge-token`: a secret string. Set the **same** value as `PLUGIN_TOKEN`
     in the bot's `.env`. If empty, all bot→server actions are rejected.
4. Restart or `/reload confirm` the server.

## How the bridge works
- `/practicebot <args>` (in game, owner only) → forwarded over the
  `practicehelper:bridge` plugin message channel to the bot client.
- The bot can send back authenticated actions:
  - `{"token":"...","type":"console","command":"<cmd>"}` → runs as console
  - `{"token":"...","type":"chat","message":"<text>"}` → bot chats
- Messages without the correct token, or from any player other than the
  bot account, are dropped and logged.

## Granting the bot interact/PvP rights in protected areas
The PracticePlugin area system matches allow-lists by stable name, so add the
bot by name once (repeat per area as needed):
```
/area allow <areaname> PracticeHelper
```
Or toggle the bot's own interaction behaviour with the command the bot
understands:
```
/practicebot allow.interact true|false
```

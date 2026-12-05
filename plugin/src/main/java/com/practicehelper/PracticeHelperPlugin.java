package com.practicehelper;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.plugin.messaging.PluginMessageListener;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * PracticeHelperPlugin — lightweight bridge between the PracticeHelper
 * Mineflayer bot and the Paper server.
 *
 * Game → Bot:
 *   /practicebot <args> (owner only) is forwarded to the bot over the
 *   "practicehelper:bridge" plugin messaging channel.
 *
 * Bot → Server (bot has full control of its own body natively via Mineflayer;
 * this bridge adds server-side powers):
 *   {"token":"...","type":"console","command":"..."}  → run as console
 *   {"token":"...","type":"chat","message":"..."}     → bot chats
 *
 * Every bot message must carry a token matching config.yml's bridge-token,
 * and must come from the bot's own connection, otherwise it is dropped.
 */
public final class PracticeHelperPlugin extends JavaPlugin
        implements PluginMessageListener, CommandExecutor, TabCompleter {

    public static final String CHANNEL = "practicehelper:bridge";
    private static final List<String> SUBCOMMANDS = List.of(
            "help", "status", "come", "follow", "stop", "say", "equip",
            "look", "goto", "dig", "place", "drop", "allow.interact", "ai");

    private final Gson gson = new Gson();
    private String botName;
    private String token;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        botName = getConfig().getString("bot-name", "PracticeHelper");
        token = getConfig().getString("bridge-token", "");

        getServer().getMessenger().registerOutgoingPluginChannel(this, CHANNEL);
        getServer().getMessenger().registerIncomingPluginChannel(this, CHANNEL, this);

        var cmd = getCommand("practicebot");
        if (cmd != null) {
            cmd.setExecutor(this);
            cmd.setTabCompleter(this);
        }
        getLogger().info("Bridge ready. Bot: " + botName + ", token "
                + (token.isEmpty() ? "EMPTY (bot->server actions disabled)" : "set"));
    }

    // ---- Game → Bot -------------------------------------------------------

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        // Ownership model: only the configured owner may use the bridge command.
        String owner = System.getenv("OWNER_USERNAME");
        if (owner != null && !owner.isEmpty()
                && sender instanceof Player p
                && !p.getName().equalsIgnoreCase(owner)) {
            p.sendMessage("§cPracticeHelper only obeys " + owner + ".");
            return true;
        }

        Player bot = Bukkit.getPlayerExact(botName);
        if (bot == null || !bot.isOnline()) {
            sender.sendMessage("§c" + botName + " is not online.");
            return true;
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "command");
        payload.put("from", sender instanceof Player p ? p.getName() : "Console");
        payload.put("args", args);
        byte[] data = gson.toJson(payload).getBytes(StandardCharsets.UTF_8);
        bot.sendPluginMessage(this, CHANNEL, data);
        sender.sendMessage("§a→ " + botName + ": /practicebot " + String.join(" ", args));
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (args.length == 1) {
            return SUBCOMMANDS.stream()
                    .filter(s -> s.startsWith(args[0].toLowerCase()))
                    .toList();
        }
        return List.of();
    }

    // ---- Bot → Server -------------------------------------------------------

    @Override
    public void onPluginMessageReceived(String channel, Player player, byte[] message) {
        if (!CHANNEL.equals(channel) || !player.getName().equals(botName)) return;

        JsonObject json;
        try {
            json = JsonParser.parseString(new String(message, StandardCharsets.UTF_8)).getAsJsonObject();
        } catch (Exception e) {
            getLogger().warning("Bridge: malformed JSON from " + player.getName());
            return;
        }

        if (token.isEmpty() || !token.equals(json.get("token") == null ? "" : json.get("token").getAsString())) {
            getLogger().warning("Bridge: rejected message from " + player.getName() + " (bad token)");
            return;
        }

        String type = json.has("type") ? json.get("type").getAsString() : "";
        switch (type) {
            case "console" -> {
                String command = json.has("command") ? json.get("command").getAsString() : "";
                if (command.isBlank()) return;
                getLogger().info("Bot console: /" + command);
                Bukkit.dispatchCommand(Bukkit.getConsoleSender(), command);
            }
            case "chat" -> {
                String text = json.has("message") ? json.get("message").getAsString() : "";
                if (text.isBlank()) return;
                player.chat(text);
            }
            default -> getLogger().warning("Bridge: unknown type '" + type + "'");
        }
    }
}

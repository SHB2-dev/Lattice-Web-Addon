package dev.latticeweb;

import java.nio.file.Files;
import java.nio.file.Path;

import com.electronwill.nightconfig.core.file.CommentedFileConfig;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraftforge.event.entity.player.PlayerEvent;
import net.minecraftforge.fml.loading.FMLPaths;

/**
 * Tells a player who joins where the AE2 Web Integration panel is, as a clickable chat link.
 * <p>
 * The address comes from AE2 Web Integration's own config: {@code notifications.full_domain} when it is set,
 * otherwise {@code http://localhost:<port>/} in singleplayer. A dedicated server without {@code full_domain} has no
 * address it could know, so the player is told the port only. Nothing secret (the password) is ever shown.
 */
final class WebLink {
    private WebLink() {
    }

    static void onLogin(PlayerEvent.PlayerLoggedInEvent event) {
        if (!(event.getEntity() instanceof ServerPlayer player)) return;
        MinecraftServer server = player.getServer();
        if (server == null) return;
        try {
            Settings settings = Settings.read();
            String url = settings.url(!server.isDedicatedServer());
            MutableComponent prefix = Component.literal("[Lattice Web] ").withStyle(ChatFormatting.GOLD);
            if (url != null) {
                MutableComponent link = Component.literal(url).withStyle(style -> style
                        .withColor(ChatFormatting.AQUA)
                        .withUnderlined(true)
                        .withClickEvent(new ClickEvent(ClickEvent.Action.OPEN_URL, url))
                        .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT,
                                Component.translatableWithFallback("latticeweb.chat.open", "Open in your browser"))));
                player.sendSystemMessage(prefix.append(Component.translatableWithFallback("latticeweb.chat.link",
                        "AE2 Web Integration panel: %s", link)));
            } else {
                player.sendSystemMessage(prefix.append(Component.translatableWithFallback("latticeweb.chat.port",
                        "AE2 Web Integration panel: port %s of this server", String.valueOf(settings.port))));
            }
        } catch (Exception e) {
            LatticeWebMod.LOG.debug("Lattice Web: could not read AE2 Web Integration's config for the join link", e);
        }
    }

    private record Settings(int port, String fullDomain) {
        static Settings read() {
            Path file = FMLPaths.CONFIGDIR.get().resolve("ae2webintegration").resolve("config.toml");
            int port = 2324;
            String domain = "";
            if (Files.isRegularFile(file)) {
                try (CommentedFileConfig config = CommentedFileConfig.builder(file).sync().build()) {
                    config.load();
                    Object p = config.get("general.port");
                    if (p instanceof Number n) port = n.intValue();
                    Object d = config.get("notifications.full_domain");
                    if (d instanceof String s) domain = s.trim();
                }
            }
            return new Settings(port, domain);
        }

        String url(boolean singleplayer) {
            if (!fullDomain.isEmpty()) {
                String url = fullDomain.contains("://") ? fullDomain : "https://" + fullDomain;
                return url.endsWith("/") ? url : url + "/";
            }
            return singleplayer ? "http://localhost:" + port + "/" : null;
        }
    }
}

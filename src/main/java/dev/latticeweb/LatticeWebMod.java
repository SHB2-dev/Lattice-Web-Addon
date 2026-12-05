package dev.latticeweb;

import org.slf4j.Logger;

import com.mojang.logging.LogUtils;

import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.server.ServerStoppedEvent;
import net.minecraftforge.fml.common.Mod;

/**
 * Unofficial bridge between Lattice (live AE2 crafting tree) and AE2 Web Integration (browser UI).
 * <p>
 * It adds one read-only HTTP route to AE2 Web Integration's own web server and ships a web theme that shows the
 * tree and translates the UI into Japanese.
 */
@Mod(LatticeWebMod.MOD_ID)
public final class LatticeWebMod {

    public static final String MOD_ID = "latticeweb";
    public static final Logger LOG = LogUtils.getLogger();

    private int ticks;

    public LatticeWebMod() {
        ThemeInstaller.install();
        MinecraftForge.EVENT_BUS.addListener(this::onServerTick);
        MinecraftForge.EVENT_BUS.addListener(this::onServerStopped);
        MinecraftForge.EVENT_BUS.addListener(WebLink::onLogin);
    }

    private void onServerTick(TickEvent.ServerTickEvent event) {
        if (event.phase != TickEvent.Phase.END) return;
        // AE2 Web Integration may start, stop or restart its server (config reload), so check now and then.
        if (++ticks % 40 == 0) WebRoute.ensureRegistered();
    }

    private void onServerStopped(ServerStoppedEvent event) {
        WebRoute.forget();
    }
}

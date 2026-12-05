package dev.latticeweb;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;

import net.minecraftforge.fml.loading.FMLPaths;

/** Copies the bundled web theme into AE2 Web Integration's theme folder, replacing an older copy. */
final class ThemeInstaller {

    static final String THEME_FILE = "lattice-web.zip";

    static void install() {
        Path target = FMLPaths.CONFIGDIR.get().resolve("ae2webintegration").resolve("themes").resolve(THEME_FILE);
        try (InputStream in = ThemeInstaller.class.getResourceAsStream("/latticeweb/" + THEME_FILE)) {
            if (in == null) {
                LatticeWebMod.LOG.error("Lattice Web: bundled theme is missing from the jar");
                return;
            }
            byte[] bundled = in.readAllBytes();
            if (Files.isRegularFile(target) && Arrays.equals(Files.readAllBytes(target), bundled)) return;
            Files.createDirectories(target.getParent());
            Path temp = Files.createTempFile(target.getParent(), "lattice-web", ".tmp");
            Files.write(temp, bundled);
            Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            LatticeWebMod.LOG.info("Lattice Web: installed web theme to {}", target);
        } catch (IOException e) {
            LatticeWebMod.LOG.error("Lattice Web: could not install the web theme to {}", target, e);
        }
    }

    private ThemeInstaller() {}
}

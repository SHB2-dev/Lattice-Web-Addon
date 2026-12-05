package dev.latticeweb.mixin;

import java.lang.reflect.Field;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.objectweb.asm.tree.ClassNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.spongepowered.asm.mixin.extensibility.IMixinConfig;
import org.spongepowered.asm.mixin.extensibility.IMixinConfigPlugin;
import org.spongepowered.asm.mixin.extensibility.IMixinInfo;
import org.spongepowered.asm.mixin.transformer.Config;

/**
 * Lattice and AE2 Web Integration both {@code @Redirect} the same {@code pushPattern} call in AE2's
 * {@code CraftingCpuLogic}. Only one redirect can apply to a call, so the game crashes when both are installed.
 *
 * <p>This plugin takes Lattice's {@code CraftingCpuLogicMixin} out of Lattice's mixin config before it is prepared,
 * and {@link CraftingCpuLogicCompatMixin} does the same work with {@code @WrapOperation}, which can run on top of
 * AE2 Web Integration's redirect. Lattice's accessor mixins are left alone.
 */
public final class LatticeWebMixinPlugin implements IMixinConfigPlugin {
    private static final Logger LOG = LoggerFactory.getLogger("latticeweb");
    private static final String LATTICE_CONFIG = "ae2lattice.mixins.json";
    private static final String LATTICE_MIXIN = "CraftingCpuLogicMixin";
    private static final String COMPAT_MIXIN = "dev.latticeweb.mixin.CraftingCpuLogicCompatMixin";

    /** True once Lattice's mixin is removed: only then may the replacement apply, so nothing is hooked twice. */
    private static boolean replaced;

    @Override
    public void onLoad(String mixinPackage) {
        try {
            // Mixins.getConfigs() only holds configs not yet selected, so read Mixin's registry of every config.
            // Our config has a lower priority number, so it is prepared (and this runs) before Lattice's.
            Field all = findField(Config.class, "allConfigs");
            @SuppressWarnings("unchecked")
            Map<String, Config> configs = (Map<String, Config>) all.get(null);
            Config handle = configs.get(LATTICE_CONFIG);
            if (handle != null) {
                IMixinConfig config = handle.getConfig();
                if (findField(config.getClass(), "prepared").getBoolean(config)) {
                    throw new IllegalStateException("Lattice's mixin config was already prepared");
                }
                Field field = findField(config.getClass(), "mixinClasses");
                @SuppressWarnings("unchecked")
                List<String> mixins = (List<String>) field.get(config);
                if (mixins != null && mixins.remove(LATTICE_MIXIN)) {
                    replaced = true;
                    LOG.info("Replaced Lattice's CraftingCpuLogicMixin so it works next to AE2 Web Integration");
                }
            }
            if (!replaced) LOG.warn("Lattice's CraftingCpuLogicMixin was not found; compatibility mixin disabled");
        } catch (Throwable t) {
            LOG.error("Could not replace Lattice's CraftingCpuLogicMixin; compatibility mixin disabled", t);
            replaced = false;
        }
    }

    private static Field findField(Class<?> type, String name) throws NoSuchFieldException {
        for (Class<?> c = type; c != null; c = c.getSuperclass()) {
            try {
                Field f = c.getDeclaredField(name);
                f.setAccessible(true);
                return f;
            } catch (NoSuchFieldException ignored) {
            }
        }
        throw new NoSuchFieldException(name);
    }

    @Override
    public boolean shouldApplyMixin(String targetClassName, String mixinClassName) {
        return !COMPAT_MIXIN.equals(mixinClassName) || replaced;
    }

    @Override
    public String getRefMapperConfig() {
        return null;
    }

    @Override
    public void acceptTargets(Set<String> myTargets, Set<String> otherTargets) {
    }

    @Override
    public List<String> getMixins() {
        return null;
    }

    @Override
    public void preApply(String targetClassName, ClassNode targetClass, String mixinClassName, IMixinInfo mixinInfo) {
    }

    @Override
    public void postApply(String targetClassName, ClassNode targetClass, String mixinClassName, IMixinInfo mixinInfo) {
    }
}

package dev.latticeweb;

import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.jetbrains.annotations.Nullable;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;

import appeng.api.stacks.AEFluidKey;
import appeng.api.stacks.AEKey;
import appeng.api.stacks.GenericStack;
import appeng.me.cluster.implementations.CraftingCPUCluster;
import dev.ae2lattice.net.SnapshotData;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.registries.ForgeRegistries;

/**
 * Asks Lattice for the same snapshot its in-game tree screen receives and turns it into JSON for the web theme.
 * <p>
 * Lattice keeps this API package-private, so it is reached by reflection; a fresh subscription per request makes
 * Lattice send the full structure every time, which is what a stateless HTTP request needs.
 */
final class TreeJson {

    private static Method build;
    private static Constructor<?> subscription;

    static JsonObject build(CraftingCPUCluster cpu) {
        SnapshotData d = snapshot(cpu);
        JsonObject out = new JsonObject();
        if (d == null || !d.hasJob) {
            out.addProperty("hasJob", false);
            if (d != null && d.finished != null) out.add("finished", finished(d.finished, new Keys()));
            return out;
        }
        Keys keys = new Keys();
        out.addProperty("hasJob", true);
        out.addProperty("jobUid", Long.toString(d.jobUid));
        out.add("finalOutput", stack(d.finalOutput, keys));
        out.addProperty("remainingAmount", d.remainingAmount);
        out.addProperty("elapsedMs", d.elapsedNanos / 1_000_000L);
        out.addProperty("startItems", d.startItems);
        out.addProperty("remainingItems", d.remainingItems);
        out.addProperty("suspended", d.suspended);

        JsonArray patterns = new JsonArray();
        if (d.structure != null) {
            for (var p : d.structure) {
                JsonObject o = new JsonObject();
                o.addProperty("id", p.id());
                o.add("primary", stack(p.primaryOutput(), keys));
                o.add("outputs", stacks(p.outputs(), keys));
                o.add("inputs", stacks(p.inputs(), keys));
                patterns.add(o);
            }
        }
        out.add("patterns", patterns);

        JsonArray states = new JsonArray();
        for (var s : d.states) {
            JsonObject o = new JsonObject();
            o.addProperty("id", s.id());
            o.addProperty("remainingRuns", s.remainingRuns());
            o.addProperty("inMachines", s.inMachines());
            o.addProperty("sinceOutputTicks", s.sinceOutputTicks());
            if (s.servedBy() != null) o.addProperty("servedBy", text(s.servedBy()));
            o.addProperty("problem", s.problem() != null);
            JsonArray machines = new JsonArray();
            for (var m : s.machines()) machines.add(machine(m));
            o.add("machines", machines);
            states.add(o);
        }
        out.add("states", states);

        // Amounts per key: stored in the CPU, out in machines, still to come back.
        JsonArray amounts = new JsonArray();
        for (var k : d.keys) {
            JsonObject o = new JsonObject();
            o.addProperty("k", keys.index(k.key()));
            o.addProperty("stored", k.stored());
            o.addProperty("active", k.active());
            o.addProperty("pending", k.pending());
            amounts.add(o);
        }
        out.add("amounts", amounts);
        out.add("keys", keys.json());
        return out;
    }

    @Nullable
    private static SnapshotData snapshot(CraftingCPUCluster cpu) {
        try {
            if (build == null) {
                Class<?> builder = Class.forName("dev.ae2lattice.server.SnapshotBuilder");
                Class<?> sub = Class.forName("dev.ae2lattice.server.ServerHooks$Subscription");
                Method m = builder.getDeclaredMethod("build", CraftingCPUCluster.class, sub);
                m.setAccessible(true);
                Constructor<?> c = sub.getDeclaredConstructor(String.class);
                c.setAccessible(true);
                subscription = c;
                build = m;
            }
            return (SnapshotData) build.invoke(null, cpu, subscription.newInstance("web"));
        } catch (InvocationTargetException e) {
            throw new IllegalStateException("Lattice failed to build the tree", e.getCause());
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("This Lattice version is not supported", e);
        }
    }

    private static JsonObject machine(SnapshotData.MachineInfo m) {
        JsonObject o = new JsonObject();
        o.addProperty("name", text(m.name()));
        o.addProperty("icon", itemId(m.icon()));
        o.addProperty("state", m.state().name());
        o.addProperty("problem", m.state().problem);
        o.addProperty("progress", m.progress());
        o.addProperty("maxProgress", m.maxProgress());
        o.addProperty("percent", m.isPercent());
        if (m.reason() != null) o.addProperty("reason", text(m.reason()));
        o.addProperty("target", m.target().name());
        if (!m.busyWith().isEmpty()) o.addProperty("busyWith", m.busyWith().getHoverName().getString());
        o.addProperty("pos", m.pos().getX() + " " + m.pos().getY() + " " + m.pos().getZ());
        o.addProperty("dimension", m.dimension().toString());
        return o;
    }

    private static JsonObject finished(SnapshotData.Finished f, Keys keys) {
        JsonObject o = new JsonObject();
        o.addProperty("success", f.success());
        o.add("output", stack(f.output(), keys));
        o.addProperty("remaining", f.remaining());
        o.addProperty("elapsedMs", f.elapsedNanos() / 1_000_000L);
        o.addProperty("ageSeconds", f.ageTicks() / 20);
        o.addProperty("steps", f.steps());
        o.add("keys", keys.json());
        return o;
    }

    private static JsonArray stacks(List<GenericStack> list, Keys keys) {
        JsonArray a = new JsonArray();
        for (var s : list) if (s != null) a.add(stack(s, keys));
        return a;
    }

    @Nullable
    private static JsonObject stack(@Nullable GenericStack s, Keys keys) {
        if (s == null) return null;
        JsonObject o = new JsonObject();
        o.addProperty("k", keys.index(s.what()));
        o.addProperty("n", s.amount());
        return o;
    }

    private static String text(Component c) {
        return c.getString();
    }

    private static String itemId(ItemStack stack) {
        if (stack.isEmpty()) return "";
        var id = ForgeRegistries.ITEMS.getKey(stack.getItem());
        return id == null ? "" : id.toString();
    }

    /** Each distinct key once, referenced by index; equal ids with different NBT stay separate. */
    private static final class Keys {
        private final Map<AEKey, Integer> index = new LinkedHashMap<>();

        int index(AEKey key) {
            return index.computeIfAbsent(key, k -> index.size());
        }

        JsonArray json() {
            JsonArray a = new JsonArray();
            for (var key : index.keySet()) {
                JsonObject o = new JsonObject();
                o.addProperty("id", key.getId().toString());
                o.addProperty("name", key.getDisplayName().getString());
                o.addProperty("fluid", key instanceof AEFluidKey);
                o.addProperty("unit", key.getAmountPerUnit());
                a.add(o);
            }
            return a;
        }
    }

    private TreeJson() {}
}

package dev.latticeweb;

import com.google.gson.JsonObject;

import appeng.me.cluster.implementations.CraftingCPUCluster;
import pl.kuba6000.ae2webintegration.core.AE2Controller.RequestContext;
import pl.kuba6000.ae2webintegration.core.ae2request.sync.ISyncedRequest;
import pl.kuba6000.ae2webintegration.core.cpu.CpuReader;
import pl.kuba6000.ae2webintegration.core.http.ApiStatus;
import pl.kuba6000.ae2webintegration.core.identity.StableKey;
import pl.kuba6000.ae2webintegration.core.interfaces.ICraftingCPUCluster;
import pl.kuba6000.ae2webintegration.core.interfaces.IAEGrid;

/**
 * Runs on the server thread through AE2 Web Integration's request queue. The superclass resolves the grid and
 * refuses it with NO_PERMISSIONS when the signed-in user may not open that network.
 */
final class TreeRequest extends ISyncedRequest {

    private final StableKey cpuKey;

    TreeRequest(RequestContext context, StableKey gridKey, StableKey cpuKey) {
        this.context = context;
        this.gridKey = gridKey;
        this.cpuKey = cpuKey;
    }

    @Override
    protected void handle(IAEGrid grid) {
        if (grid == null) {
            deny(ApiStatus.GRID_NOT_FOUND);
            return;
        }
        ICraftingCPUCluster cpu = CpuReader.list(grid.web$getCraftingGrid()).get(cpuKey);
        if (cpu == null) {
            deny(ApiStatus.CPU_NOT_FOUND);
            return;
        }
        JsonObject tree;
        // AE2 Web Integration adds its interface to AE2's CPU by mixin, so javac cannot see the relation.
        if ((Object) cpu instanceof CraftingCPUCluster cluster) {
            tree = TreeJson.build(cluster);
        } else {
            // e.g. Advanced AE's quantum computer: Lattice only follows AE2's own crafting CPUs.
            tree = new JsonObject();
            tree.addProperty("hasJob", false);
            tree.addProperty("unsupported", true);
        }
        succeed(tree);
    }
}

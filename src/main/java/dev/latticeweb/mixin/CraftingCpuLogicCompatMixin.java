package dev.latticeweb.mixin;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;

import appeng.api.config.Actionable;
import appeng.api.crafting.IPatternDetails;
import appeng.api.networking.crafting.ICraftingProvider;
import appeng.api.stacks.AEKey;
import appeng.api.stacks.KeyCounter;
import appeng.crafting.execution.CraftingCpuLogic;
import appeng.me.cluster.implementations.CraftingCPUCluster;
import dev.ae2lattice.mixin.ExecutingCraftingJobAccessor;
import dev.ae2lattice.server.LatticeTracker;

/**
 * Does what Lattice's {@code CraftingCpuLogicMixin} does (MIT, (c) aaronmahlke), but hooks {@code pushPattern} with
 * {@code @WrapOperation} so AE2 Web Integration's {@code @Redirect} of the same call can apply too.
 * Applied only when {@link LatticeWebMixinPlugin} removed Lattice's own mixin.
 */
@Mixin(value = CraftingCpuLogic.class, remap = false)
public abstract class CraftingCpuLogicCompatMixin {
    private static final Logger LATTICEWEB_LOG = LoggerFactory.getLogger("latticeweb");

    @Shadow
    @Final
    CraftingCPUCluster cluster;

    @Shadow
    private appeng.crafting.execution.ExecutingCraftingJob job;

    @WrapOperation(method = "executeCrafting", at = @At(value = "INVOKE",
            target = "Lappeng/api/networking/crafting/ICraftingProvider;pushPattern(Lappeng/api/crafting/IPatternDetails;[Lappeng/api/stacks/KeyCounter;)Z"))
    private boolean latticeweb$observePush(ICraftingProvider provider, IPatternDetails details, KeyCounter[] inputs,
            Operation<Boolean> original) {
        boolean pushed = original.call(provider, details, inputs);
        if (pushed) {
            try {
                LatticeTracker.onPush(cluster, details, provider);
            } catch (Throwable t) {
                LATTICEWEB_LOG.debug("Lattice: failed to record push", t);
            }
        }
        return pushed;
    }

    @Inject(method = "finishJob", at = @At("HEAD"))
    private void latticeweb$observeFinish(boolean success, CallbackInfo ci) {
        if (job == null) return;
        try {
            ExecutingCraftingJobAccessor ja = (ExecutingCraftingJobAccessor) (Object) job;
            long elapsed = ((CraftingCpuLogic) (Object) this).getElapsedTimeTracker().getElapsedTime();
            LatticeTracker.onFinish(cluster, success, ja.ae2lattice$getFinalOutput(), ja.ae2lattice$getRemainingAmount(),
                    elapsed);
        } catch (Throwable t) {
            LATTICEWEB_LOG.debug("Lattice: failed to record job finish", t);
        }
    }

    @Inject(method = "insert", at = @At("HEAD"))
    private void latticeweb$observeReturn(AEKey what, long amount, Actionable mode, CallbackInfoReturnable<Long> cir) {
        if (mode != Actionable.MODULATE || what == null || job == null || amount <= 0) return;
        try {
            long waiting = ((ExecutingCraftingJobAccessor) (Object) job).ae2lattice$getWaitingFor()
                    .extract(what, amount, Actionable.SIMULATE);
            if (waiting > 0) LatticeTracker.onReturn(cluster, what, Math.min(waiting, amount));
        } catch (Throwable t) {
            LATTICEWEB_LOG.debug("Lattice: failed to record return", t);
        }
    }
}

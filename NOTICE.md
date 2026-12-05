# Notices

Lattice Web Addon is an unofficial add-on. It is not made, endorsed or supported by the authors of the mods it
connects. Please report its problems here, not to them.

- **Lattice** by aaronmahlke, MIT License — https://github.com/aaronmahlke/ae2-lattice
  The crafting-tree graph and layout in `theme/tree.js` are a JavaScript port of Lattice's `TreeModel`
  (Copyright (c) 2026 aaronmahlke, MIT License).
  `CraftingCpuLogicCompatMixin` redoes Lattice's `CraftingCpuLogicMixin` (same license) with `@WrapOperation`, so
  it can run next to AE2 Web Integration; Lattice's own copy of that one mixin is switched off at load.
- **AE2 Web Integration** by kuba6000, LGPL-3.0 — https://github.com/kuba6000/AE2-Web-Integration
  This mod calls its public classes at run time and its web theme loads the built-in theme it ships. No AE2 Web
  Integration code is copied into this jar. The Japanese messages are new translations of its English UI texts.
- **Applied Energistics 2**, LGPL-3.0 — https://github.com/AppliedEnergistics/Applied-Energistics-2

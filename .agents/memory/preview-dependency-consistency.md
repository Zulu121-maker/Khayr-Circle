---
name: Preview dependency consistency
description: Distinguishing installed dependency incompatibility from stale preview prebundles.
---

After dependency changes, compare actual package resolution with Vite's optimized dependency metadata before treating a browser version-mismatch error as an installation failure.

**Why:** In this workspace, optimized React dependency files survived a workflow restart and mixed an old renderer with the newly installed, correctly matched React pair. Changing package versions again would have addressed the wrong cause.

**How to apply:** When the installed pair is compatible but preview reports different versions, regenerate stale optimized dependencies before making further dependency or routing changes.

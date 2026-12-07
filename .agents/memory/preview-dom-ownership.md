---
name: Preview DOM ownership
description: An external native-select wrapper observed during browser verification, and its implications for React ownership.
---

Browser verification in this environment can add a `bb-custom-select-container bb-customSelect` wrapper around a native select. The wrapper is not application source, and its exact injecting script was not identified.

**Why:** This re-parenting caused React's conditional-fragment removal to fail with `removeChild` because the select was no longer under the parent React owned. It was not a metadata cleanup or React package-version error.

**How to apply:** Inspect the actual DOM parent and deletion stack before changing dependencies or patching global DOM methods. Give conditionally removed native-widget groups a real React-owned host container so outside wrappers remain contained during group removal.

---
name: utekos-blender-delivery
description: Builds and verifies native Blender, GLB and offline previews for TechDown product delivery. Use for export, web review, texture validation, release packaging or delivery QA.
disable-model-invocation: true
---

# Verified Blender and GLB delivery

Read `../../../docs/workflow.md` and `../../../docs/product-contract.md`. The local source is the authority for a build; user visual approval is a separate gate.

1. Run `.venv/bin/python scripts/project.py build` from the project root. This exports evaluated product geometry in a temporary scene, preserving native editability in the .blend delivery.
2. Require glTF validator zero errors/warnings, encoded color checks, native delivery reopen, source protection comparison, matching geometry counts and bounds tolerance. Inspect the generated JSON reports in `build/`.
3. Confirm studio lights/cameras and unrelated objects are absent from the GLB, embedded textures load, alpha is retained and triangles stay within the configured budget.
4. Start `npm run preview` and open `http://127.0.0.1:8766/preview.html` in a real browser. Direct file opening produced a blank page in Safari; use the local server as the supported path. Verify loaded status, visible whole product, front/back/shoulder/pocket buttons, panning/zoom and narrow viewport layout. Do not infer rendering from HTML generation.
5. Render native review images with `.venv/bin/python scripts/project.py render`. Review the affected details against actual product references.
6. Keep the original source and previous verified delivery recoverable. Failed candidate builds must not replace the previous delivery. Record delivery checksums and known limits.

Example: “Eksporter til nettbutikken” authorizes making reviewable local files. Use the user's actual deployment authority before uploading or changing a storefront. Local validation is not proof of production integration.

Success: .blend, .glb, preview and evidence exist; all applicable checks pass; remaining visual approval or physical measurements are clearly separated.

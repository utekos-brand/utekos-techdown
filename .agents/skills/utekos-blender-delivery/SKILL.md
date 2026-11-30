---
name: utekos-blender-delivery
description: Builds and verifies native Blender, GLB and offline previews for TechDown product delivery. Use for export, web review, texture validation, release packaging or delivery QA.
disable-model-invocation: true
---

# Verified Blender and GLB delivery

Read `../../../docs/development-plan.md` before work. Follow and maintain its phase/status, scope, evidence and next action at task start, material changes and handoff. A new user priority takes precedence and must be recorded; future phases do not authorize automatic execution.

Read `../../../docs/workflow.md` and `../../../docs/product-contract.md`. The local source is the authority for a build; user visual approval is a separate gate.

1. Run `.venv/bin/python scripts/project.py build` from the project root. This exports evaluated product geometry in a temporary scene, preserving native editability in the .blend delivery.
2. Require glTF validator zero errors/warnings, encoded color checks, native delivery reopen, source protection comparison, matching geometry counts and bounds tolerance. Inspect the generated JSON reports in `build/`.
3. Confirm studio lights/cameras and unrelated objects are absent from the GLB, embedded textures load, alpha is retained and triangles stay within the configured budget.
4. Start `npm run preview` and open `http://127.0.0.1:8766/preview.html` in a real browser. Direct file opening produced a blank page in Safari; use the local server as the supported path. Verify loaded status, visible whole product, front/back/shoulder/pocket buttons, panning/zoom and narrow viewport layout. Do not infer rendering from HTML generation.
5. Render native review images with `.venv/bin/python scripts/project.py render`. Review the affected details against actual product references. Color/identity review requires the shared neutral fidelity profile, a high resolution whole view and the original-arm-artwork macro; record projected artwork size. Inspect both native and actual GLB. A low resolution motion clip, an exact RGB test or an identity hash alone does not establish acceptable visual appearance. Do not redraw, enlarge or simplify the logo to compensate for insufficient render resolution.
6. Keep the original source and previous verified delivery recoverable. Failed candidate builds must not replace the previous delivery. Record delivery checksums and known limits.

Example: “Eksporter til nettbutikken” authorizes making reviewable local files. Use the user's actual deployment authority before uploading or changing a storefront. Local validation is not proof of production integration.

Success: .blend, .glb, preview and evidence exist; all applicable checks pass; remaining visual approval or physical measurements are clearly separated.

## P3c local animation profile

Use `scripts/project.py build-animation` for the explicitly ordered controlled P3c study. It reads `product.json.animation_review.source`, builds in a separate candidate, checks native/GLB geometry and actual Three.js transport, then atomically switches `animation/`. The static `build/` remains separate. `scripts/project.py serve --animated` serves the reviewed folder on localhost port 8769.

Animation supports morph weights and rigid transforms, including exact sparse float32 morph data. No skins or geometry/texture quantization. The original artwork/color and triangle gates still apply; review limits are explicit in product.json and do not weaken static tolerances. Animated HTML loads its GLB from the same local folder; static HTML still embeds its model. Record browser loading, actual playback, navigation, scrubbing, repeated/reverse use and mobile layout separately. Do not mark full UI/mobile acceptance from the mathematical framing or Three.js geometry tests alone.

Record the actual browser engine/version and whether touch/mobile use is emulated or on a physical device. Chromium emulation does not establish Safari/iOS, device thermals or mobile-network performance. Verify short portrait and landscape layouts as well as ordinary phone width; whole-product reset and controls must remain usable without covering each other. Local transfer time and JS heap are limited observations, not production or total GPU-memory approval.

The preview bundle uses a hash-bound adapter for the pinned Three.js morph renderer: CPU attributes share its existing float32 texture buffer without precision changes. A dependency/source mismatch must fail the build. Keep the component-equality, actual-render and WebGL-context-restoration checks when changing this adapter. Record CDP backing-storage measurements separately from GPU/process/peak memory. HTTP gzip sidecars must decode to the exact source hashes; preserve negotiation, Vary, HEAD and refusal/error tests. The raw GLB and its decoded transport identity remain the same artifact.

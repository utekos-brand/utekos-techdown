---
name: utekos-material-color
description: Checks and edits TechDown Maritime Blue cloth and original orange logo colors with correct color-space handling. Use for color, material, lighting or render differences between Blender, photographs and GLB.
disable-model-invocation: true
---

# TechDown color and material

Read `../../../docs/development-plan.md` before work. Follow and maintain its phase/status, scope, evidence and next action at task start, material changes and handoff. A new user priority takes precedence and must be recorded; future phases do not authorize automatic execution.

Read `../../../product.json`, `../../../docs/product-contract.md` and `../../../docs/learning.md`.

- Outer cloth target: sRGB `#27293D`. Original logo artwork: sRGB `#b94700`. Preserve the original artwork and alpha silhouette.
- Photographic pixel samples include illumination, reflections and exposure; do not average them into a new authoritative base color.
- Convert sRGB channel c to linear using c/12.92 below 0.04045, otherwise ((c+0.055)/1.055)^2.4. Use linear values for shader factors; tag color textures sRGB and data maps Non-Color.
- Preserve original normal/roughness detail. For textured cloth, any reanchoring must retain fabric variation; one median pixel test does not establish perceptual agreement.
- Keep presentation exposure separate from encoded albedo. Blender AgX and the web viewer's ACES can differ. Evaluate under the recorded neutral lighting and inspect both sources and rendered results.
- `product.json` declares targets and validation limits. Editing it alone does not recolor an existing .blend. Make the intentional material edit, save the source, then build.

Run `.venv/bin/python scripts/verify_colors.py build/techdown.glb` after a build. It checks embedded albedo medians, flat factors, exact opaque logo RGB, alpha mode, original 1800 x 2000 resolution and every decoded RGBA pixel against the pinned original. Native inspection also checks `references/identity-lock.json`: artwork mesh, UV, transform, badge and material snapshots must match the legacy identity baseline. A legitimate identity change requires the owner's concrete instruction and a new explicit baseline review; never regenerate the lock just to pass.

Use `scripts/project.py render` for visible evidence. Its shared `scripts/fidelity_render.py` profile uses recorded neutral lights, Standard view transform, 0 EV, 96 adaptive samples and no denoising. It changes only the temporary render scene. Source material colors remain separate. Whole front is 3200 x 4000; a 1200 x 1400 original-artwork detail must also pass the projected-size gate and be visually inspected. These are review choices, not measured photographic calibration. Compare native and actual GLB under the same profile. Older 640 x 800 clips establish motion only; do not use them as logo/color approval. Delivery resolution and compression need their own review.

Example: “Oransje #b94700” requires exact encoded artwork RGB, retaining alpha and the original wordmark. Do not make the badge emissive merely to match every lit screen pixel.

Success: independent color validation passes, original artwork remains intact, and lighting/presentation limits are reported honestly.

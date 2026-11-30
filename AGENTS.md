# Utekos TechDown

Standalone local Blender authoring project. Reply in Norwegian Bokmal unless requested otherwise.

- Read README.md, docs/product-contract.md and product.json before changing the product.
- Read docs/development-plan.md before any project work. It is the official roadmap and shared status authority. Follow its priority and scope unless the user's latest instruction overrides them; record that override.
- Maintain docs/development-plan.md at task start, material findings/scope changes, and before handoff/completion. Record phase/status, date, actor, evidence, remaining limits and next action. Do not mark planned phases started by documentation alone, or visual approval obtained from build/test success. Future phases do not authorize automatic execution.
- The current v6 working model is source/techdown.blend. A build does not establish the user's visual approval.
- Keep previous sibling version folders and the separate utekos-v2 storefront out of scope.
- Use Blender MCP for live inspection and changes; inspect filepath and dirty state before switching or saving files. Preserve unexpected edits.
- Blender Python runs inside Blender. Host tools use .venv. Resolve paths relative to this project; no dependencies on /tmp or sibling repositories.
- Use product collection `TechDown | product geometry`; exclude studio and review cameras from GLB.
- For view requests, change RegionView3D, not garment transforms. Use the installed Utekos sidebar.
- Match original photographs and artwork. Do not replace the wordmark or claim exact physical dimensions from photographs.
- Record protected geometry/material snapshots before scoped edits and compare after.
- Validation: `.venv/bin/ruff check scripts addon tests`, `npm test`, `npm run build`. Render and visually inspect affected details.
- Colors in product.json are validation targets, not an automatic recoloring command. Keep source albedo separate from lit appearance.
- Delivery requires native reopen, GLB validator, color checks, reimport bounds/counts and browser review. Generated build output is ignored by Git; retain evidence before cleaning it.
- Local project setup does not authorize remote publishing, paid memory provisioning or customer-data upload.

Four project skills are available under `.agents/skills/`:

| Skill | Use |
| --- | --- |
| utekos-blender-project | Environment, resume, saved source, centering and VS Code |
| utekos-product-geometry | Reference-led garment edits and protected geometry |
| utekos-material-color | Exact colors, textures, lighting and color spaces |
| utekos-blender-delivery | Native/GLB/preview build and delivery evidence |

Load the matching SKILL.md when the user invokes it. Keep external plugin skills installed separately.

---
name: utekos-blender-project
description: Operates the local TechDown Blender project, dependencies, saved checkpoints and VS Code tasks. Use when setting up or resuming TechDown authoring, centering the product or running the local workflow.
disable-model-invocation: true
---

# TechDown project workflow

Read `../../../docs/development-plan.md` before work. Follow and maintain its phase/status, scope, evidence and next action at task start, material changes and handoff. A new user priority takes precedence and must be recorded; future phases do not authorize automatic execution.

Read `../../../docs/workflow.md` and `../../../product.json` first. Resolve paths from this skill directory, not from the caller's current directory.

1. Inspect the project Git status and the live Blender filepath/dirty state. Keep external version folders and the storefront outside the mutation scope.
2. Run `.venv/bin/python scripts/project.py doctor` from the project root. For a fresh clone: `uv sync --locked`, then `npm ci`.
3. Native work runs in Blender's Python; host automation runs in `.venv`. Do not install a separate PyPI bpy runtime or assume Context7 examples match the installed version.
4. Use the Utekos sidebar's **Sentrer hele modellen** to frame the product. It changes the view, independent of selection. Keep garment transforms unchanged when the user asks to move the view.
5. Save intentional model changes in `source/techdown.blend` before running build. If the user selects another saved source, pass `--source /absolute/file.blend`.
6. Capture the command/result and relevant hashes in project evidence. Existing external skills remain authoritative for their own workflows.

Example: “Åpne prosjektet og finn modellen” means inspect the live state, open the workspace/source when safe, invoke the centering operator, and verify the visible result. It does not authorize changing garment position.

Success: doctor passes, intended source is loaded, model is framed, no unrequested product changes. See `../../../README.md` for the user's quick start.

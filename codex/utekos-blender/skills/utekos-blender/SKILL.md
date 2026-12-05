---
name: utekos-blender
description: Live Blender work through the Blender Lab MCP server (server name `blender-lab`) in the Utekos TechDown project. Use when inspecting or changing an open Blender file, searching the Blender Python API or manual, rendering a viewport check, or continuing TechDown Blender work from docs/overlevering.
---

# Utekos Blender (Codex)

Answer the owner in Norwegian (bokmål). Read the project's `AGENTS.md` and `docs/development-plan.md` first, and the newest file in `docs/overlevering/` when continuing earlier work.

## Two ways to run Blender, and when to use which

1. **Headless scripts (the build chain).** Every product, motion and export step in TechDown is a script run with
   `/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup <file.blend> --python <script> -- <args>`.
   This is reproducible and is what the reports, the identity lock and the delivery checks expect. Use it for all changes that end up in `source/`, `motions/`, `animation/` or `site/`.
2. **The `blender-lab` MCP server (this plugin).** It talks to a Blender instance that the owner has open, through the Blender Lab add-on (socket `localhost:9876`; override with `BLENDER_MCP_HOST` / `BLENDER_MCP_PORT`). Use it for live inspection, quick measurements, viewport renders and API look-ups. Do not save over files in `source/` from the live session unless the owner asked for exactly that.

If a `blender-lab` tool reports that it cannot connect, Blender is not running or the add-on's server is not started. Say so and continue with headless scripts. Do not start or install anything else. The separate `blender` entry in `~/.codex/config.toml` (`uvx mcp-for-blender`) is another, disabled server; do not use it.

## Tools of the `blender-lab` server

- Scene and data: `get_objects_summary`, `get_object_detail_summary`, `get_blendfile_summary_datablocks`, `get_blendfile_summary_path_info`, `get_blendfile_summary_missing_files`, `get_blendfile_summary_of_linked_libraries`, `get_blendfile_summary_usage_guess`.
- Python in Blender: `execute_blender_code`. This is the last resort, when no other tool fits. Each tool also has a `*_for_cli` variant.
- Documentation (bundled RST, matches the server's Blender version): `search_api_docs`, `search_manual_docs`, `get_python_api_docs`.
- Views and images: `render_viewport_to_path`, `render_thumbnail_to_path`, `get_screenshot_of_window_as_image`, `get_screenshot_of_area_as_image`, `get_screenshot_of_window_as_json`, `jump_to_tab_by_name`, `jump_to_tab_by_space_type`, `jump_to_view3d_object_by_name`, `jump_to_view3d_object_data_by_name`.

## Rules from the Blender MCP server

- Inspect before you change anything. Never assume missing values. Respect existing names and structure. Do not modify destructively without the owner's confirmation.
- Prefer operators (`bpy.ops`) for standard actions, and the data API for precise control. Many operators depend on mode, active object and selection, so set them explicitly before each call.
- Update the dependency graph before reading evaluated data, such as world matrices or modifier results. Use `obj.evaluated_get(depsgraph)`.
- In Edit Mode use `bmesh` and write the changes back. Otherwise they are lost.
- Return structured data (dicts, lists) from executed code, not printed text.
- Objects and data are separate. Check the user count before you edit shared data.

## TechDown rules that apply to every Blender change

- **Identity lock.** The sleeve badge and logo must not change. `references/identity-lock.json` and `scripts/garment_state.py` check this at export. The wordmark is never redrawn or replaced.
- **Product collection.** It is `TechDown | product geometry`. Studio and review cameras stay out of the GLB.
- **Source files.** Do not change a source file in place. Build new studies with the chain scripts in `docs/reviews/<date>-<topic>/` and record the SHA-256 in the report.
- **Checks before delivery.**
  - `.venv/bin/ruff check scripts addon tests`
  - `npm test`
  - `.venv/bin/python scripts/project.py build-animation --source <blend>`, which runs the glTF validator, native reopen, re-import (≤0.25 mm) and Three.js transport
  - `scripts/figure_visibility.py`, which must give 0 forbidden pixels
  - a browser check
  - A build is not visual approval. Only the owner gives that.
- **Publishing** (blender.utekos.no) only with the owner's go-ahead.
  - Steps: `scripts/build_visitor.py site --standalone [--motion motions/<name>]`, then commit `site/` with the git identity `utekos-brand`, then push `main`, then check that the domain matches byte for byte.
- **Records.** Write the status in `docs/development-plan.md` at the start, at findings and at handoff.

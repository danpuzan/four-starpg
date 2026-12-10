# Four-StaRPG - Handoff (how to pick this project up on a new machine)

Written 12/08 when Dan planned to move development from the work VM to his own PC. A new Claude Code session should
read this, then `GAME-PLAN.md` (what we're building), `DESIGN.md` (decision log, newest at the bottom) and
`DESIGN-PRINCIPLES.md` (design rules), before doing anything.

## Working with Dan
- Replies: bullets only, short, no walls of text. Re-answer every message Dan sent mid-turn in the final reply.
- Always say whether an idea is **Dan's or Claude's** (Dan caught mixed-up credit twice). Nothing is locked unless Dan says so.
- Dan's priorities: snappy feel, skill expression, mature (not toy/cartoon) look, crisp high-contrast ink linework,
  Breath of the Wild-like loose character motion, Path of Exile-level ambition with Claude as the programming team.
- Log every decision at the bottom of `DESIGN.md`. Commit and push to `main` (GitHub Pages serves the live build).
- Dan's personal project: keep it separate from any work/company systems and accounts.

## Repo and hosting
- github.com/danpuzan/four-starpg (public), live at https://danpuzan.github.io/four-starpg/proto3d-real/
- Commits use the GitHub noreply email (repo-local git config): `296296377+danpuzan@users.noreply.github.com`.
- The main game is `proto3d-real/` (Three.js r149 ES modules from `/lib3d`, no build step). The old 2D Phaser game and first 3D test were removed 12/09 (in git history); the site root redirects here.
- `proto3d-real/art/warden-sketch.jpg` (Dan's drawing) is deliberately NOT committed until Dan OKs publishing it.

## Main files (proto3d-real/)
| File | What |
|---|---|
| `main.js` | world, hero, enemies, Warden boss, camera, render pipeline (bloom + grade), quest, panel buttons, `window.proto` test hooks |
| `spells.js` | class spells (Elementalist / Fortune / Mirror), particle pools, ribbons, lights |
| `stormfx.js` | Stormbrand look test: Pro (PoE/Hades-style) and Ink (graphic) versions |
| `loot.js` | rarities, luck, items |
| `inkstyle.js` | two-tone ink shading + contour outlines (Graphic ink Warden) |
| `inkwarden.js` | Dan's drawing cleaned into ink + fills as a camera-facing cut-out (needs the unpublished drawing) |
| `mocaphero.js` | skinned mocap hero tests (dressed mannequin, real sample character), loaded from three.js's GitHub at runtime |

Panel toggles: class, Stormbrand look (Current/Pro/Ink), Hero (Code-built / Mocap wanderer / Bare mocap / Real model),
Warden (3D / Graphic ink 3D), quality, look, camera. URL params: `?class= URL params: `?class= &fx= &hero= &warden= &q= &look=`.fx=ink URL params: `?class= &fx= &hero= &warden= &q= &look=`.hero=hooded|original|code|mocap URL params: `?class= &fx= &hero= &warden= &q= &look=`.warden=3d|graphic|ink URL params: `?class= &fx= &hero= &warden= &q= &look=`.mobs=classic URL params: `?class= &fx= &hero= &warden= &q= &look=`.cam=auto URL params: `?class= &fx= &hero= &warden= &q= &look=`.q= URL params: `?class= &fx= &hero= &warden= &q= &look=`.look=hd2d|hybrid|pixel|pixel3d URL params: `?class= &fx= &hero= &warden= &q= &look=`.sprite=smooth|stepped|chunky URL params: `?class= &fx= &hero= &warden= &q= &look=`.dim`. Keys 1-4 pick the look; Shift = roll. New 12/10: proto2d/, proto3d-real/pixelhero.js, proto3d-real/sfx.js.

## Gotchas learned the hard way
- **Bloom is very sensitive.** Spell lights are scaled by `LIGHT = 0.4`; keep particle/shader brightness low or the
  screen blows out white. HDR colors above ~0.55 linear bloom.
- **Color space:** the grade pass converts linear to sRGB at the end, so custom shader colors must be linear
  (`new THREE.Color(hex).convertSRGBToLinear()`), or "black" shows up grey.
- The night fog greys out flat ink art; ink materials use `fog: false`.
- First use of a new shader stalls a frame (compile). Headless tests need a warm-up before screenshots.

## Headless testing (tools/test/)
- `serve.ps1 -Root <repo> -Port 8766` = tiny local static server; any path containing `__test` is served from the test folder.
- Make the test page: copy `proto3d-real/index.html` to the test folder as `__test.html`, adding
  `<script src="__test.js"></script>` after the `main.js` script tag.
- `run2.sh <folder> <name> "<query>" [ms]` (env `W=width,height`) runs headless Chrome and saves `<name>.png`.
  Query `part=` picks a scenario in `__test.js`: `h` hero locomotion, `m` Stormbrand (`fx=`), `d`/`e` Warden,
  `s` class spells, `k` cleaned ink drawing, `f` loot/inventory.
- On the work VM (no GPU) each run took ~3 minutes; a real GPU PC is much faster.
- Always clean up after: stop the server, kill the test Chrome, delete its profile folder.

## Next steps that were on the table (12/08)
- Move to Dan's PC: Blender (free) for scripted modeling, auto-rigging to Mixamo skeletons and baked lighting;
  local image-to-3D (Hunyuan3D / TRELLIS) from Dan's drawings if the GPU allows.
- Lighting + post-processing pass (baked light, contact shadows, light shafts, color grading, anti-aliasing) with a before/after toggle.
- Real hero model (VRoid or Blender + Mixamo), with the procedural lean/bank/look layers already written.
- Open design questions: see the bottom of `DESIGN.md` and section 0 of `GAME-PLAN.md`.

## Dan's PC setup (12/09)
- Installed: Git for Windows, Claude Code (`irm https://claude.ai/install.ps1 | iex`, normal PowerShell, not admin). Repo cloned to `C:\Projects\four-starpg`.
- `start-claude.bat`: `cd /d C:\Projects\four-starpg`, `claude`, `pause`. If `claude` is not recognized, sign out/in or use `%USERPROFILE%\.local\bin\claude.exe`.
- To see PC sessions in the Desktop app's Recents, add `"remoteControlAtStartup": true` to `%USERPROFILE%\.claude\settings.json`.
- Model sources (Dan's art, private) live on the VM at `C:\Projects\models\`; copy them over. Blender scripts: tools/blender/ (smokeboss.py, retarget_wraith.py, slime.py).
- Testing: the VM has no GPU, so slime/wraith skinned physical materials can't be checked headless there. After a push, Ctrl+Shift+R (Pages caches 10 min).

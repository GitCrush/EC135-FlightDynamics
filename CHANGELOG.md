# Changelog

## 2.56.1 — 2026-12-28 · One line again, documents brought up to date

- The page keeps its title, description and link-preview tags, in both builds.
- The controller mapping and the CSV log are saved as plain downloads by the browser.
- `docs/MODEL.md`: the vortex-ring figures as measured since 2.41, and the pull-up and roll figures as measured since 2.32.
- The README covers the forward-flight and cue lessons, the landing aid and the high-quality build. `NOTICE` names the source of its textures.

No change to the flight model or the graphics.

Tests: handling "(2.56.1) The page's head, the export, the briefs" (4 checks).

## 2.56.0 — 2026-12-28 · Flat-roofed blocks: the town and the hospital

The last of the buildings that were boxes with painted rectangles: the town's blocks and the hospital had one row
of dark rectangles a floor round them, the same from the ground to the roof.

- Their size is the physics' (roofs can be landed on) and is not touched. What changes is the wall, in the
  building shader, both builds:
  - **blocks (material 9):** a ground floor of 3.8 m with wide panes between piers under a lighter band, floors of
    3 m over it, a window a bay with frame and sill, a blind drawn part of the way down in two windows of three,
    a line a floor, bay by bay a shade of the wall's colour; lit windows at night;
  - **the hospital (material 10):** bands of glass with mullions between white panels, floor by floor.
- **Built on them** (`blockParts`, placed on the shader's bays): balconies in stacks on the long sides of the
  housing blocks, an entrance with a canopy on every block; at the hospital the emergency entrance to the car
  park's side, a canopy on two posts under a red band.
- The glass towers are as they were.

Tests: handling "(2.56.0) Flat-roofed blocks" (14 checks: the shader's measures are the builder's, balconies in the
middle of the shader's bays and at its floors, the physics' sizes untouched). In the browser: the hospital from
the car park, the town from the air and from between its blocks; no page or GL errors.

## 2.55.0 — 2026-12-25 · High-quality build: what buildings are made of

The next step after the shadows: roofs, boards and plaster were patterns the shader computes (2.51.0).

- **Photographed materials** (`assets/build`, 0.8 MB: roof tiles, weathered boards, trowelled plaster; ambientCG,
  CC0): read along the surface as the patterns were, the boards upright, and divided by their mean colour, so
  every house keeps its own colour and gets the material's detail. From medium up; low keeps the patterns.
- **Texture units.** Some adapters give a fragment shader 16 and no more (Chrome on Windows among them), and the
  ground, the trees and the shadow texture have 15. The three maps share units 8 to 10 with the ground's normal
  maps, each bound while its own part of the frame is drawn. So the build stays within 16 at every level.
- One building program for what a level has on: the materials, the shadows, both, or the classic one.
- **Fixed, from 2.54.0:** choosing a level without shadows (classic, low, medium) by hand ran into the shadow
  set-up with nothing to set up, logged an error and marked shadows as unavailable for the rest of the session;
  the check that should have left first had ended up behind a comment on its line. A test now reads the code
  without its comments.

Tests: handling "(2.55.0) What buildings are made of" (15 checks). In the browser: a farm's barn and a village
house at low, medium and high in one paused frame; stepping through all levels by hand leaves no error.

## 2.54.0 — 2026-12-25 · High-quality build: shadows that fall on things

The landscape's next step. A building's and a tree's shadow was its outline laid on the ground, and fell on
nothing else: a wall behind a tree, the trunks under a forest's canopy, a house beside a taller one, the aircraft
in a hangar's shade were lit as if they stood alone.

- **A shadow texture** (`src/hq/30_shadow.js`): before each frame the buildings and the trees are drawn once more
  from the sun, depth only: a square of 400 m (high, 2048 texels, 0.2 m each) or 520 m (ultra, 4096) laid ahead
  of the eye and moved in whole texels, so that the shadows' edges do not crawl.
- **Who asks it:** the shaders for objects, for buildings and for trees, patched at the line that takes the sun's
  light: four samples, a bias that grows as the surface turns from the sun, fading out at the square's edge.
  Trunks under a canopy are in its shade, a crown shades its own far side and the trees behind it, walls and
  roofs take the shade of trees, chimneys and neighbours, the aircraft darkens when it flies into shade. Leaves
  in shade keep a little light.
- **The ground keeps its drawn shadows:** they are exact outlines and reach further. The aircraft receives shade
  and does not cast into the texture; its own shadow on the ground is the classic one.
- **Levels:** high and ultra only. It is one more pass over the near scenery, the most expensive thing the build
  does, and so the first thing auto gives up when frames are late. Needs depth textures (the panel lists it);
  without them the level is drawn without shadows.
- The classic renderer's third hook (`hqPre`, before anything is lit); the single file has none of the code.

Not measured on a graphics card. Under a software renderer the extra pass makes a frame at
a forest's edge a quarter to two fifths longer (measured with other work running beside it). What it costs on a
card has to be read off the chip there; auto drops it when frames are late.

Tests: handling "(2.54.0) Shadows that fall on things" (15 checks: the patch on three shaders and its refusal,
the square's place, depth and edge, that it moves in whole texels over forty steps of the eye, the levels). In the
browser, with the shadows switched off and on in one paused frame: the forest's edge (trunks and inner crowns go
dark) and the village (walls behind trees, the church); no page or GL errors; far objects unchanged.

## 2.53.0 — 2026-12-25 · Haze with depth: it lies low

The next of the landscape's steps. The haze was one density everywhere: a hill 3 km off was as veiled from
3000 ft as from the ground, and a valley no hazier than the ridge above it.

- The haze's density falls with height (to 37 % at 1200 m). What veils a thing is the density's mean along the
  line from the eye to it (`hazeG`): 1 along the ground, so the visibility set in the weather is still the
  visibility there; 0.78 level at 1000 ft; 0.63 looking down from 4000 ft; 0.70 from the ground to a peak of
  900 m. So the land below is clearer than the distance, the valleys lie in it and the peaks stand out of it.
- In the four shaders that veil with distance (objects and trees, buildings, ground, water), both builds; the sky
  as it was. A subtle change near the ground, where most of the flying is; it shows from 1500 ft up.
- Computed as a series where eye and object are at nearly one height (the difference of two exponentials has no
  digits left there in a shader's arithmetic).

Tests: handling "(2.53.0) Haze with depth" (8 checks: against the summed integral over ten lines, no step where
the series hands over, the ground's visibility unchanged). In the browser: from 3000 ft toward the mountains,
and the approach to the field; both builds compile their shaders with it (the high-quality build patches two).

## 2.52.0 — 2026-12-25 · The hangars and the churches built as buildings

Carrying on from the houses (2.51.0 left the churches and the hangars as boxes with a wedge).

- **The four hangars at the airfield:** 40 by 32 m, panelled walls on a base, a low sheet roof over the walls, the
  gate to the apron (24 by 7.5 m), a band of windows under the eaves. They are what a flight starts beside.
- **The village church and the hamlet's chapel:** a plastered nave under a steep tiled roof with tall windows and
  a door; the tower plastered as the nave, belfry openings on its four sides, the spire square on it (it sat
  turned by 45 degrees, and until 2.51 in the tower).
- `gBuilding` takes a gate (`o.gate`), windows given one by one (`o.wins`), a roof that is not tiles
  (`o.roofMat`) and `o.plain` for no dwelling's windows and door.
- Still boxes: the hospital and the town's blocks (flat-roofed blocks with rows of windows, which is what such
  buildings are; their turn comes with the facades).

Tests: handling "(2.52.0) The hangars and the churches" (8 checks). In the browser: the hangars from the apron,
the church among the village's houses.

## 2.51.0 — 2026-12-25 · Trunks stand up; houses built as houses

Reported after 2.50.0: the trunks are still missing, the crowns still hang in the air. And: the houses need
rebuilding from the ground up.

**The trunks pointed down.** Every tree's trunk was built with its length given negative and so stood 2.6 m down
into the ground, inside out, under a crown that began 2.9 m above the foot: the crowns did hang in the air, since
the trees exist. 2.50.0 closed the gap between the foot and the drawn ground and took the stems seen hanging
under floating trees for trunks out of place; they were these, pointing down. The same sign was on nine more
pieces: the control tower's shaft (its cab stood on nothing), both church spires, the silos' caps, the cones at
the pad and at the camp, the tops of the town's towers.
- All of them the right way up. Trunks 3.6 m, into the crown, a little thicker; the far tree shapes (beyond
  750 m), which had none, get one of three sides.
- Poplars: a slender tree's trunk is no longer drawn out with its crown (it would have been 9 m of bare stem):
  leaf from 1.3 m up.

**Houses.** They were a box with a wedge on it, 11 to 16 m long, 9 to 13 m wide and 3 to 4.3 m to the eaves:
wider than tall, the roof flush with the walls, windows a pattern painted round the ground floor, no door, no
base, one flat colour a surface. `gBuilding` makes a house of its parts:
- 9 to 13 m by 7.5 to 9 m, one storey or two (2.75 m each), a roof of 38 to 46 degrees: as tall as wide;
- a stone base that goes 2.5 m down from the floor line, the floor line on the highest ground under the house:
  on a slope the base shows on the low side, and nothing hangs in the air;
- the roof a slab of its own, 0.5 m over the eaves and 0.35 m over the gables, dark underneath, with a ridge;
- windows in bays on every storey and in the gables: frame, glass that catches the sun and is lit at night,
  sill, on many houses shutters; a front door to the road with frame, steps and canopy; a chimney;
- seven wall colours, five roofs, four shutter colours; some gables boarded.
- Barns and sheds: boards on a stone base, a wide door, a low roof far over the walls.
- What they are made of, in the building shader: tiles in courses, each under the one above; upright boards with
  joints; plaster, mottled and weathered at the foot; glass. In both builds.
- The hamlet (12 houses and the barn), the village (15) and the eight farms. Not yet: the churches, the hospital,
  the hangars and the town's blocks, which are still boxes.

Tests: handling "(2.51.0) Trunks stand up, and houses are built as houses" (32 checks: the old trunk reproduced
going down and the crown's gap over it, no cone of negative length left, every triangle of a house facing the
way its surface does, its proportions over sixty houses, overhangs, base, windows, door, chimney). In the browser:
the forest's edge with trunks, the tower on its shaft, the chapel with its spire, hamlet, village and a farm.

## 2.50.0 — 2026-12-25 · The ground as it is drawn: nothing hangs in the air. HQ: contents in the repository, trees with foliage

Reported: whatever the detail, the landscape has errors of substance: crowns hang in the air, houses hover;
things must stand in the right relation to each other. And for the high-quality build: no server to start for
every flight; the contents in the repository, file by file; no single file with everything inside (load time,
versioning).

**Both builds: what stands on the ground meets it.**
- Found: the ground was drawn on a grid whose cells grew with the distance from the pad (30 m at 500 m, 65 m at
  2.4 km), straight between its corners, while every tree and building stood at the terrain function's exact
  height. Where the land curves the two part: 1.5 to 2.2 km out one tree in eight stood more than 0.5 m above
  the drawn ground (the worst 3.4 m), in the hills beyond up to 10 m; as many were sunk. Flat round the pad, so
  it never showed there.
- The grid: cells of 14 m at most out to 3.2 km (4 m at the pad as before). The drawn ground is now within
  0.2 m of the terrain function under 95 % of all trees and 0.4 m under 99 %.
- `drawnH`: trees, bushes, rocks, reeds, the scenery, its shadows and the cars stand on the drawn ground itself,
  the same triangles. So they meet it by construction, on any grid.
- A flat base on a slope (houses, sheds) is set on the lowest ground under it: let into the slope uphill,
  in the air nowhere.
- The aircraft and its physics stay on the terrain function; nothing in the flight model changes.
- Drawn in blocks, each as fine as its distance asks (every line to 700 m, every other to 1.6 km, every fourth
  beyond): 30 000 to 60 000 triangles a frame against 20 000 to 45 000 before. Start-up as before.

**High-quality build.**
- **Contents in the repository, fetched by the page itself.** `assets/` holds one script a picture; the page adds
  them to itself, which a page opened from the disk is allowed to do. `index-hq.html` is opened with a double
  click: no start script (removed), no folder to pick (removed), nothing to build after cloning. 7 MB at 1K. A
  level's contents are fetched when it is first wanted; the page starts with the classic graphics at once.
- **Trees with foliage (step 2).** A foliage map read in the tree's own frame: depth in the crown, an outline of
  leaves and gaps where it was an arc, the sun wrapping round and shining through the rim. Near by (to 160 m)
  finer shapes: a broadleaf of a crown and six lobes, a conifer of six drooping tiers. Low: classic trees; medium:
  foliage on the classic shapes; high and ultra: two scales, the finer shapes, leaves moving in the wind.
- Not yet: the houses, which need rebuilding from the ground up (next), then haze with depth and shadows that
  fall on things other than the ground.

Tests: handling "(2.50.0) The ground as it is drawn" (22 checks, among them the old grid's error reproduced and
the new one's bounded over every tree) and "(2.50.0) High-quality build: the contents in the repository ...; the
trees" (21 checks). In the browser (software rendering): the place 2.4 km out where trunks hung over the ground,
before and after; the page opened from the disk fetches its contents by itself and steps through every level;
without the folder it stays classic and says why; no page errors.

## 2.49.0 — 2026-12-25 · High-quality build: quality levels, chosen by what the machine does

Asked: work in quality levels here too. The same machine is not always in the same state, and the work will move
between workstations and environments, so assume nothing about the machine; and WebGPU is missing: is that so on
Linux in general, and can everything be prepared so that the most is got out of whatever it runs on?

- **Five levels:** classic / low / medium / high / ultra (`HQ_TIERS`). A level says what each feature of the build
  does: for the ground two of the three tile scales (low), all three (medium), with the relief (high), with the
  sharpest filtering the adapter has (ultra). Shadows, trees, buildings and haze will put their settings into the
  same table, and what a level needs decides whether a machine can have it.
- **Auto, the default.** It starts by what the adapter calls itself (software: classic; a card of its own: high;
  anything else: medium) and then goes by the frame time alone, in windows of 30 frames against 60 a second: a late
  window (over 20 ms) steps one level down; if the next window is not faster, the level was not what the frame
  waited for, so the step is undone and held for two minutes. Five windows with room (under 17.7 ms) and the
  resolution back at full try one level up; a level that has to be taken back is not tried again for a minute, then
  two, four, up to sixteen. Levels go before pixels: the dynamic resolution starts a fresh window whenever a level
  changes.
- **By hand:** the chip opens a panel with the levels; the choice is kept (`localStorage`), and
  `?hq=auto|classic|low|medium|high|ultra` overrides it.
- **What the machine offers** (`hqProbe`): the adapter and its kind, WebGL 2, WebGPU and its adapter, largest
  texture, texture units, anisotropy, what shadows need (depth texture, half-float target), instancing, compressed
  texture formats, screen and pixel scale. The panel lists it; **Copy report** copies it with level and frame times,
  to describe a machine from where it stands.
- **WebGPU:** not missing on Linux in general, but by browser and adapter: Chrome has it on by default there for
  Intel (12th generation on) since 144 and for NVIDIA under Wayland since 147, other adapters behind flags; Firefox
  on Linux in Nightly only. It is looked for and reported, not used: everything planned (shadows, haze, instanced
  trees) is within WebGL 2, which every browser on every system has. A WebGPU path is a second renderer in another
  shading language and becomes worth writing when a feature needs what only WebGPU has; the levels are where it
  plugs in.
- `src/hq/` is now two modules: `05_core.js` (levels, governor, probe, loading, chip and panel) and `10_ground.js`.

Tests: handling "(2.49.0) Quality levels" (16 checks: the table, the adapter by its name, where auto starts, and the
governor on seven simulated machines: fast, heavy on levels, late for other reasons, weak, resolution not at full,
one level too much with its back-off). In the browser (software rendering): auto chooses classic there, every level
by hand compiles its ground shader, the panel lists the machine, no page errors.

## 2.48.0 — 2026-12-25 · A second build for better graphics: index-hq.html, step 1 the ground's materials

Asked: better graphics as a second version beside the single file. The single file stays on its technology and stays
alone; the second may need contents delivered with it; everything that is not graphics follows by itself. The same
invented landscape, dressed better ("World A"). For integrated graphics as
well as for a current graphics card.

- **One source tree, two builds.** `build.py` writes `index.html` as ever and `index-hq.html` from the same modules
  with `src/hq/*.js` after them. Without those and its title the second file is the first, byte for byte (tested), so
  flight model, displays, tutor and controls are the same by construction. The single file has none of the new code,
  only the one hook the renderer calls it by.
- **Not a rewrite on a library** (three.js was considered): the classic renderer has too much the rest hangs on
  (cockpit, panel, landing point, wash, the HUD's projection). The high-quality build adds to it, step by step.
- **The contents** are `assets/` beside the page, built by `tools/hq_assets.py` from `hq/assets.json` (ambientCG,
  CC0): 4 MB at 1K, some 25 MB at 2K. Not in the repository. `start-hq.sh` serves the folder to this computer and
  opens the page; opened as a file the page asks for the folder once (a page from the disk may not read beside it).
- **Step 1, the ground's materials:** four photographed materials (grass, forest floor, rock, asphalt) worked into
  the classic ground shader at three scales (2.6, 11 and 47 m tiles, turned against each other), each colour map
  divided by its mean so the landscape keeps its colours, and their normal maps tilting the ground before the sun is
  applied. Where it shows: in the hover and over the last metres of a landing the ground has blades, litter and grit
  to judge height and drift by, where it was a flat tint. From 400 ft it is a finer mottle and little more.
- **The chip at the upper left** shows the frame time (mean over a second; the worst frame in its tooltip); a click
  steps through classic / colour / full to compare on the machine. `?hq=classic|colour|full` starts in one.
- Not yet, and what the landscape needs most: shadows of terrain, trees and buildings; trees and buildings that are
  more than shapes; haze with depth. These are the next steps.

Tests: handling "(2.48.0) The high-quality build" (13 checks: the single file free of the new code, the second file
the first plus its modules, every place in the classic ground shader the materials are worked in at, the texture
reads, a changed shader refused and left alone, the contents' list and the contents themselves where built).

## 2.47.1 — 2026-12-25 · The lever's scale: where the collective stands

Asked: the rate that keeps changing is there, but there is still no visual feedback of the collective's position.
2.47.0 had only a small figure in the landing aid's foot, and nothing above 500 ft.

- **The lever's scale** at the right edge, at every height and in every level: a knob on a scale that moves with the
  presses and with nothing else, one step a press (8.5 px). The scale is a window of 10 % of the lever with a mark every
  step, a longer one every 1 %, a figure every 5 %; past its middle 6 % it slides under the knob. Bars at the stops,
  the lever in per cent under it.
- **The cyan bracket** on it is the lever position that holds the height as things are now; with the knob in it the
  bracket is green. Three marks between them are three presses. It moves by itself (ground effect, speed), the knob
  does not; none on the ground.
- The altitude box, the vertical speed scale and the landing aid stand 56 px further left; the landing aid's foot with
  the figure is gone. Training displays switch the scale off.

Tests: handling "(2.47.1) The lever's scale" (14 checks: a step's size, the window and its stops, the knob still by
itself, the bracket on the knob in the hover, three steps apart after three presses at once and after the rate has
arrived, together again after three back, none on the ground).

## 2.47.0 — 2026-12-24 · The collective in steps; the pointer shows where the lever's position leads

Asked: with a button the collective does nothing for a long time and then shoots off. In the aircraft the lever is set
to a position, that sets a value, and the aircraft follows it with a lag; here the length of a press does not say
where the lever ends, and then comes the lag. Is that realistic? Measured: the lag is (a step of 1 % ends at 135 fpm
in the hover with a lag of 3.5 s, the same up and down), the key was not: it moved the lever slowly for 0.6 s and then
ever faster (0.5 s 1.3 %, 1 s 3.2 %, 1.5 s 10 %, 2 s 18 %; down 1.4 times that), and at the release the vertical
speed showed an eighth of what the lever had been given.

- **The lever moves in steps.** A press on `W` / `S` or a trigger is one step of 0.5 % (about 70 fpm in the end),
  whatever its length up to 0.3 s. Held, the lever runs on at 2.5 %/s and does not get faster; let go, it finishes its
  step: 1 s is 2.5 %, 2 s are 5 %. The same up and down.
- **Coarse** for the large movements: `Shift` with `W` / `S`, or an analog trigger pressed home: a press 2 %, held
  10 %/s. On the ground a hold runs coarse by itself while the skids carry the weight.
- **The landing aid's pointer is the lever's set value:** the rate at which the aircraft settles with the lever where
  it is (until now the rate 2.5 s ahead, three quarters of the way). It jumps with every step. Short marks on its line
  are one to four steps away from holding the height: three marks under the middle are three presses of `W`.
- **The lever's place** in per cent in the landing aid's foot.
- A wheel notch is one step (0.5 %, was 0.4). Unchanged: the metering at the first limit, the throw-down with the
  engines out, a joystick's lever.

Tests: handling "(2.47.0) The lever in steps" (24 checks: a press of any length one step, holds of 0.5 to 3 s to the
thousandth, whole steps at any release, up against down, Shift, six presses, the rate a step ends at, the coarse run on
the ground) and "(2.47.0) The pointer is where the lever's position leads" (10 checks: the lag and a step's worth by
speed and mass, against the model at 0 and 41 kt); realism: the triggers in steps, pressed home coarse; scenarios C3
and C4 use Shift for their large lever movements.

## 2.46.1 — 2026-12-24 · The landing aid fine again

Asked: the landing aid is too bulky; make it more delicate, as it was at the very beginning.

- **Drawn as the first one was (2.39),** in the HUD's own hand: the translucent panel of the other boxes instead of a dense
  box with an edge, 100 px wide instead of 126; the bar a ladder of 25 thin steps (11 px wide, was a solid 18), lit from the
  ground up to the skids; a small pointer (12 by 12 px, was a block of 26 by 16) on a hairline with a short middle mark; the
  height in the other boxes' 22 px (was 30), the rate in 16 px (was 22), with a smaller size for four figures and a sign.
- What each part means is as since 2.44.0: the bar the height from the ground up, the pointer where the vertical speed is
  heading, the colour on the pointer and the rate's figure only. Nothing else changed.

## 2.46.0 — 2026-12-24 · The panel and the hood as wide as the aircraft's, the displays in full view

Asked (the second of the two steps; 2.45.0 is the one to fall back on): narrow the panel and the glareshield to the original's width.

- **The panel 0.81 m wide** (was 1.17 m, the round-instrument fit's plate): each wing now holds one pilot's PFD and ND and
  their lamps and little else, as in the photographs; 0.2 m of bare plate beside each pair is gone. The centre column is
  unchanged. The registration sits under the pilot's lamps.
- **The vents under the NDs beside the column,** where the aircraft has them; the wings are 6 cm deeper there and their
  lower edge slopes up outwards (`panelOutlineT`).
- **The hood 0.96 m wide** (was 1.28 m), its cheeks with it.
- **The displays in full view.** The hood's lip was 6 cm thick, and from the pilot's eye its underside hid the panel's top
  3.7 cm: the upper 38 % of the PFD (its roll scale and the AFCS's modes) and the EMER OFF switches on the column's top.
  That is what looked squashed. The lip is 3.2 cm thick now with its top where it was, so the line over the nose
  that you fly by has not moved; the underside rises from the panel's top edge to the lip, and all of the PFD is in view.
- **What changes in the view:** the displays' middle is 12 cm inboard of the pilot's eye instead of straight ahead (as in
  the aircraft, where the seat is further out than the displays), and to the right of the hood the view now runs down to
  the door's sill: the ground beside the nose, which the wide plate hid. The hood's lip still crosses the view straight
  ahead; it ends 6 cm outboard of the eye.
- **Beginner and Intermediate:** the two trainer screens (navigation, rotor state) stand one over the other in the left
  wing, drawn at 0.79 and 0.72 of their size, with a placard saying that they are not part of the aircraft.
- The flat 2D panel (key 5) is unchanged.

Tests: handling "(2.46.0) The panel as wide as the aircraft's" (14 checks: width, wings, outline, each fit's units inside
it, the trainer's pictures fitting their glass, the vents clear of the bezels and inside the plate, the lip's top unmoved
and what it hides from the eye: 3 px of the plate, 49 until now); the 2.44 and 2.45
checks follow the new measures (the displays' middle 0.12 m inboard of the eye).

## 2.45.0 — 2026-12-24 · The panel matte black, its displays and instruments in frames that stand proud

Asked (the first of two steps agreed on; the second, the narrower panel, follows as 2.46.0 so that this one stays to fall back on):
the plate matte black as in the photographs, frames with depth round the displays and the round instruments, the view outside unchanged.

- **The plate matte black.** It was a dark grey (#1d1f22 to #2c2e33), lighter than the aircraft's and close to the bezels' own
  shade, so the displays did not stand out from it. Now #0b0c0e to #15161a; the T's body and the fillers beside it follow.
- **Frames that stand proud** (geometry, lit by the cockpit's light, not paint): a bezel 5.8 mm high round each display (both
  PFDs and NDs, the CAD, the VEMD's two screens; in Beginner and Intermediate the trainer's two screens), a lower frame round
  the warning unit and the switch unit, a ring round each of the five standby instruments, the red guards of the EMER OFF
  switches as blocks, the copilot's brightness knobs. A bezel is its outline swept with a profile: up the outer wall, across
  the top, down a chamfer to the face; its upper edge catches the light, its lower one lies in shade.
- Nothing moved: the panel's outline, the hood and the view past them are as in 2.44. One layout serves the picture and its
  relief (`panelReliefT`).

Tests: handling "(2.45.0) The panel's relief" (11 checks: what gets a frame in each fit, every frame on the T and none over
another, the rings clear of the dials' ticks, a bezel's mesh facing outward, on the plate and 5.8 mm proud).

## 2.44.1 — 2026-12-24 · The landing aid flat and strong

Asked: the glass look does not work; make it clearer and more salient, back in plain 2D.

- **The landing aid drawn flat:** a dense dark box with a light edge (88 % opaque; the glass pane was about half), the bar
  solid white and wider (18 px) in a clear frame, the skids' line across its top, a bold ground line with its hatching; the
  pointer a larger solid shape with a dark outline on a bold middle mark; the figures larger (30 and 22 px) in pure white
  and in the traffic light's colour. No gradients, no glow.
- What each element means is as in 2.44.0: the bar the height from the ground up, the pointer where the vertical speed is
  heading, the colour on the pointer and the sink rate's figure only.

## 2.44.0 — 2026-12-24 · The panel with flight displays (PFD and ND); the landing aid redrawn

Two things asked for. The panel: the photographs' P2+ has screens ahead of the pilot, the model had round instruments;
rebuild it (confirmed). The landing aid: it was still not clear what the colours, the column's level and the triangle
meant, and the pointer that moved with the collective was missed; a proposal was agreed, with a finer look.

- **PFD over ND ahead of each pilot,** as in the P2+ with the FCDS. PFD: attitude with roll scale and slip indicator,
  airspeed tape (boxed figure, red from the VNE), altitude tape, vertical speed scale with its pointer (in the trainer's
  profiles the cyan mark for the rate in 6 s), the AFCS's modes along the top, radar height, heading and vertical speed in
  figures along the foot. ND: compass rose, heading bug, ground speed, wind, a pointer to the pad with bearing and distance.
  Everything shown is the model's state.
- **Five standby instruments in a row** above the centre: clock, airspeed, horizon, altimeter, triple tachometer. Under them
  the CAD with the **switch unit** below it (engine main switches, FADEC training selector, GEN I, BAT MSTR, GEN II) and
  the VEMD's two screens (the lower one: OAT, pressure and density altitude, gross mass). The fuel pumps' switches are on
  the overhead panel, where the aircraft has them.
- The displays are as small as the aircraft's; the HUD's figures stay. The flat 2D panel keeps the round instruments.
- Not changed: the plate's width. The round-instrument fit's T is 1.17 m wide; the FCDS panel in the photographs about
  0.82 m. Narrowing it changes the cockpit's frame and the view past it, a decision of its own.
- **The landing aid redrawn,** each element with one meaning: the **bar** is the skids' height, standing on a ground line
  and reaching up to the skids, always white (until now a column that filled from the top down and carried the colour);
  the **pointer** beside it shows where the vertical speed is heading, on the middle mark when the height is held, and
  follows the collective at once (the rate in 2.5 s; it was removed in 2.42); the **colour** sits on the pointer and the
  sink rate's figure only. The ▼ is gone; the figure has a sign. Drawn as glass: a translucent pane with a sheen, the bar
  in a tube, the pointer and the skids' line with a soft glow.
- The tutor's texts follow. Tests: `test/handling.js` *The landing aid redrawn*, *The panel with flight displays*.

## 2.43.0 — 2026-12-24 · The cockpit closer to the aircraft: pedals on their carrier, pedestal and overhead in relief

Asked: in the approach view the pedals hang oddly in the air, and the cockpit still does not have the real EC135's complex
look next to photographs. What can be changed without giving up function? Compared with nine photographs (P2+ with FCDS,
H135 Helionix, the older analog fit, an overhead panel). This release does what is the same in every variant.

- **The pedals as in the aircraft:** upright levers with a ball knob on top and a ribbed tread bar to the outboard side, on a
  carrier beam across each footwell from the pedestal to the door's sill, on two screwed feet. They turn about the carrier
  with the pedal input (24° at full travel). Until now each was a plate on a 10 cm stalk that ended over the chin window.
- **The pedestal, densely fitted:** two GPS/COM/NAV units side by side, two audio panels with their rows of volume knobs, the
  autopilot's mode panel (lamps as before), COM and VOR/ILS control heads with amber figures, ADF, DME, the transponder with
  its keys, the intercom, the ELT under its red guard, blanking plates, the stowage with the checklist and a chart. Drawn at
  twice the resolution (2.4 px a mm). A typical fit, not one aircraft's: every operator's pedestal differs.
- **The overhead panel after the photograph:** 120 circuit breakers in long slots running fore and aft, the buses named (ESS,
  SHED, AVIONIC ESS, BATT, AC), each breaker labelled, system I left and II right; the switch panel towards the windshield
  (tests, fuel pumps, avionics masters and inverter, lights and pitot heating, the dimmers).
- **Relief:** 47 knobs, 20 toggle switches and the 120 breakers stand proud of the pedestal and the overhead (painted flat
  until now), placed by the pictures' own layout. The cyclic's head with the trim switch, the red cut-out, its buttons and
  the guarded switch; the collective with its two twist grips and the head's switches. Grey floor plates with their screws.
- Frame rate unchanged (measured before and after); the instruments and every function as before.
- Not yet: the instrument panel itself. The photographs' P2+ has screens ahead of the pilot (PFD over ND) and five round
  standby instruments above the centre; the model has the round-instrument fit. That is a decision of its own.
- Tests: `test/handling.js` *The cockpit: what stands proud*.

## 2.42.0 — 2026-12-24 · The landing aid made simple, in the altimeter's place; the landing point with the tilt in every level

Asked: the landing display is overloaded; nobody reads seven values and two scales in a few seconds, and the height stood
there twice. Height and sink rate make sense, with a colour for too fast. And: the landing point of the assisted levels in
Realistic too, together with the tilt, projected on the ground. Discussed first, then built.

- **The landing aid: two figures and one colour,** below 500 ft in the place of the altitude box and the vertical speed
  scale, which come back above 550 ft. The skids' height, white; the sink rate; a column without labels. Column and sink
  rate in the traffic light's colour, white while not sinking. Gone: the ±1000 fpm scale, the 2.5 s diamond and its figure,
  *stops in x s*, the caret, all labels. Nothing stands in the middle of the view any more.
- **The light also knows the vortex ring:** below 30 kt amber from 700 fpm and red from 1000 at any height. Until now it was
  green to 1090 fpm at 100 ft, although the ring's onset is at about 750.
- **The landing point** in every level, also in Realistic without the predicted path: a ring with the two skids where they
  will touch with the controls held, in the landing aid's colour. It takes the place of the footprint, its label with time
  and rate, and its own colour rule, which could contradict the display (red through most of a good approach).
- **The tilt as a dot in the ring,** once slow and low. The middle is the attitude in which the aircraft stands still (about
  3° left and 3° nose up, not level), learned in flight, so it follows wind and loading. The dot shows where the aircraft
  will go.
- **In front when the floor hides it:** in a vertical descent and in the last metres the touchdown is under the nose and out
  of sight from the seat, in the approach view too. The mark then stays on the first ground over the glareshield with a
  broken ring: how you stand now, not where you will touch.
- The red cross no longer appears at the far end of a normal approach (a touchdown at approach speed 12 s ahead), only for
  trees, wires and buildings, or within 5 s.
- Fixed: with the head tracked, a glance (Q, E) left the 2D panel in the view; the statement had stood inside a comment since
  2.18.6.
- The tutor's texts follow. Tests: `test/handling.js` *The landing aid*, *The landing point*.

## 2.41.0 — 2026-12-21 · A vertical descent stays steady below the ring; the height display from 500 ft

Asked: every time the aircraft stays at one spot for a while or sinks under control, it ends in the vortex ring, even with
the power reduced; videos show helicopters standing and sinking at one spot all the time. Right: the ring's effects in
the model began far too early. The thrust feedback that takes the heave damping, the power settling, the roughness and the
lamp all hung on the blend weight that carries the inflow from momentum theory to Leishman's empirical curve, and that
weight rises from the hover on. A vertical descent with the collective held 4 % below the hover's (about 650 fpm) ran away
by itself to 1450 fpm and took 10 s and 480 ft to stop; the lamp came on at 500 fpm. No test had looked at a held
collective below the ring or at where the lamp comes on: the checks flew the descents with the autopilot, which makes up
for the missing damping, and measured the developed ring.

- **The ring where it is measured.** The steady inflow still follows Leishman's curve, so the power for a given descent is
  unchanged. The ring's own terms now start where the ring does: roughness from 0.3 vh, the loss of heave damping from
  0.4–0.45 vh, full by 0.6 vh (Johnson, NASA TP-2005-213477: momentum theory left at 0.2 vh, the heave damping lost at
  0.45 vh; Taghizad's flight tests on a Dauphin: the ring's upper boundary at about 4 m/s, a third of vh). With vh about
  2200 fpm: up to about 700 fpm a vertical descent is steady and the collective stops it as in the hover; from about
  750 fpm the lamp; from about 900–1000 fpm the aircraft settles by itself and the collective loses most of its effect.
- **Near the ground the ring cannot roll up:** its terms fade with the rotor between three radii and one above the ground
  (skids at about 40 ft to 7 ft). A descent at 0.6 vh straight down to the ground shows at most 0.05 below 12 ft.
- **Lamp, VRS % and the incident:** the lamp at the ring's onset (about 0.34 vh), *VRS %* from about 0.31 vh. The incident
  and the coach's *fly out* call only for the developed ring (about 0.4 vh); before it the coach says *VRS onset: slow the
  sink a little or move forward*.
- **The VRS exercise:** sink past about 1000 fpm; its Vuichard hint had the clockwise rotor's directions left over from
  before 1.8 (left cyclic, right pedal); now right cyclic and left pedal, as the incident text already said.
- **The height display from 500 ft** (was 100 ft), asked again: it still came too late. 25 segments (500, 400, 300, 200,
  150, 100 … 0.5 ft), the vertical speed scale ±1000 fpm (was ±500), so the whole final approach and every vertical
  descent are on it. The segments shrink on small screens to keep the column in view.
- Tests: `test/qualities.js` *Where the ring begins*: the collective held 3 and 4 % below the hover gives steady descents
  with the lamp dark; held at 0.3 vh the indication stays below 0.2, at 0.6 vh the developed ring; straight down to the
  ground no ring below 12 ft.

## 2.40.0 — 2026-12-19 · The height display from 100 ft, with the vertical speed and where it is going

Asked: the display has to start much earlier, not in the last metres; and it has to show how fast and which way, since
it is often not clear whether the aircraft is going slowly up or down, or where it turns. The right collective for an
even sink is nearly impossible to find: always a little too much or a little too little. That is the heave's lag: 1 % of
collective gives about 100 fpm, but only a quarter of it after 1 s and two thirds after 2.5 s; flown by the rate itself,
every correction is too big by the time it shows. Near the ground the ground effect pushes back as well (at 5 ft the hover
takes about 3 % less collective than at 60 ft, and a step down there stops sinking by itself after a few seconds).

- **From 100 ft:** 20 segments on a radar altimeter's kind of scale, finer near the ground (100, 80, 60, 50, 40, 30, 25,
  20, 15, 12, 10, 8, 6, 5, 4, 3, 2, 1.5, 1, 0.5 ft). A white caret where the skids will be in 3 s.
- **The vertical speed beside it:** ±500 fpm, square-root spaced so tens of fpm read clearly; its sink side coloured in the
  traffic light for this height (the green part shrinks towards 60 fpm as the ground comes); the bar the rate now (white
  when climbing).
- **The cyan diamond: the rate in 2.5 s,** from the vertical acceleration. It shows a collective change's end within a
  second: after a 1 % step it is at 90 % of the settled rate when the rate itself is at a quarter. Put the diamond where
  the rate should be, then leave the collective.
- **The turn in words:** where the diamond and the bar lie on opposite sides of zero, *stops in 0.8 s* or *tops out in
  1.2 s*; otherwise the diamond's rate.
- `test/handling.js`: the settled rate of 1 % of collective, the diamond after 1 s against the rate itself.

## 2.39.0 — 2026-12-19 · Judging the height near the ground

Asked: in the hover and on the way down it is very hard to judge how far the skids are from the ground for a soft landing;
a better shadow, and something like a car's parking sensor, a bar or a traffic light that fills as the ground comes closer.
On a screen the cues a pilot uses near the ground are mostly missing: two eyes (strong within ten metres), the head's
movement, the look out of the door and the chin window at the ground beside the skids, the body's sense of sinking. The
forward view does not show the ground under the aircraft at all.

- **The height bar near the ground,** left of the centre (left of the cues' ring when they are on). Below 15 ft the lowest
  point of the gear (the four skid contact points and the tail bumper: a bank or a raised nose counts) fills a column of
  13 segments from the top down, finer near the ground. Its colour is the sink rate's traffic light for that height:
  green while a gentle deceleration (0.5 m/s²) would still set down at 60 fpm, amber while a firm one (1.5 m/s²) would
  still make 240 fpm, red beyond. Beside it the height to a tenth of a foot and the sink rate; after the touchdown, 4 s of
  its rate: soft (to 100 fpm), firm (to 240), hard. In every level; *Training displays* switches it off.
- **A contact shadow** under the aircraft, whatever the sun does: the sky's light it takes from the ground right below. A
  soft dark patch under the cabin and the boom, small and dark at the touchdown, wider and fainter higher up, gone by about
  25 ft; in the sun's shadow darker still, as under a real aircraft on the ground.
- **The sun's shadow darker near the ground:** out of the direct sun only the sky lights the ground (0.58 below 2 m, the
  scenery's 0.42 by 30 m; it was 0.42 at most).
- `test/handling.js`: the bar's height is the gear's lowest point; its traffic light and the touchdown's rating.

## 2.38.0 — 2026-12-17 · Approach with the phantom, from 2 nm and in every level

Asked: in Realistic no phantom to be seen, and the approach far too short; the phantom also in Realistic, the approach and
landing over a longer way.

- **Why no phantom in Realistic:** it started 1100 m from the pad, the pilot 900 m out and then 8 s of trimming in fast
  time on, at 600 m: the phantom 500 m *behind* the pilot. From the cockpit never in sight, and Realistic has only the
  cockpit view (in the others it was seen from outside, looking back).
- **The phantom now starts 60 m ahead and 35 m to the right** of the pilot, a copy of the pilot's trimmed aircraft, its
  autopilot taking the controls over without a jolt. Its point is the same 60 m ahead and 35 m right of the H: flown in
  formation, the pilot ends over the H.
- **A longer approach:** from 3.4 km (almost 2 nm), 1000 ft above the field, 80 kt. The phantom flies it as a pilot does:
  level until the 6° glide path comes down to it, down the path at 70 kt, the course by its track over the ground (the crab
  angle into a crosswind found by itself), from about 900 m out a steady deceleration of 0.75 m/s² of ground speed (later
  into a headwind, the airspeed kept until then) to a hover at 10 ft, 8 s of hover, the landing, the collective down. Until
  now it slowed to 25 kt far out, never held a course and passed over the pad at 300 ft. About two minutes in all.
- **A marker for the phantom** in every level: a bracket round it with its distance (no name in the view), an arrow at the
  edge of the view when it is out of the windscreen.
- **Starts of their own trimmed until steady:** the exercises' and the lessons' own starts at speed were handed over after
  2 s of trimming, still swinging (at 80 kt the nose 11° left, 10° of bank, the ball out). Now the trim runs until the
  aircraft is steady (up to 25 s more) and puts it back where the start is.
- `test/handling.js`: the start, the phantom's place, its glide path and course, its landing, in calm air and in 14 kt
  across.

## 2.37.0 — 2026-12-15 · Any controller in the recommended layout

Asked: can other controllers be recognised and given the same layout. Every controller the browser reports in the standard
layout already got it (in Chrome and Edge practically every common gamepad). The others, which Firefox on Linux or macOS,
DirectInput pads and cheap ones report with their own numbering, got the gamepad template's numbers, which on them are other
controls. Guessing their numbering from memory would swap axes: they are now set up by the pilot, in the same layout.

- **A controller no template knows** (no standard layout, not the GameSir, not a joystick by its name) gets nothing
  assigned, also as the first controller of a fresh browser, and the mapping screen opens with the setup already asking
  for the recommended layout, control after control.
- **The setup asks for all of it:** to the right stick, the left stick across, the triggers, the stick presses and LB / RB
  it adds the D-pad, Start, Back, Y, B and X, 18 controls; *Skip* (`Space`) passes one the controller has not.
- **A D-pad reported as axes** (Linux without the standard layout) is learned too: an axis jumping past 0.6 is a button on
  its side.
- **The GameSir without the standard layout** is recognised by its name and given Linux's form of its template, even before
  its triggers are first touched (until then they read 0, which the guess by the axes needed at -1).
- `test/handling.js`: an unknown controller plugged into a fresh browser, set up by moving each control (four skipped),
  and flying. Two of its older test pads had no `mapping` field, which every browser gives: now unknown controllers, they are
  given the standard layout they stand for.

## 2.36.0 — 2026-12-15 · The controller mapping as a file

Asked: does someone who downloads the file see the mapping, change it, export it and load it again; and keep it
in the browser once loaded. Seen, changed and kept it already was: the mapping screen shows every function and what it is
on, every change is kept in the browser's storage per controller. Missing was the file, and it matters most where the
storage does not last: a private window forgets everything when it closes and always starts with the gamepad
template.

- **Export…** on the mapping screen saves every mapping and the controller settings as `ec135-controller-mapping.json`.
- **Import…** loads such a file, and so does **dropping it anywhere on the page**: kept in this browser at once, in use at
  once for the controller it names. The same controller under another browser's name (Chrome and Firefox name it in two
  ways) that has only its template here is given the file's mapping; one with a mapping of its own keeps it.
- **Give to this controller** copies the chosen mapping to the controller connected now, its bindings of the old name moved
  to it (a stick, throttle or pedals it also names keep theirs).
- An import is checked field by field: numbers, flags and short names only, the settings only with their own values; a file
  that is not a mapping of this simulator is refused with a message.
- **The GameSir G7 Pro is the recommended controller.** Its layout was already the one that comes up by itself for any
  gamepad; now it says so: the templates are named after it (*GameSir G7 Pro · recommended*, and the Firefox and Linux
  forms), plugged in it is recognised by name or by its maker's number (3537) (*GameSir recognised, the recommended
  layout*), and the welcome card, the mapping screen, the README and the manual name it.
- `test/handling.js`: export, import into an empty browser, under another name, over a mapping of its own, refused and
  doubtful files; the GameSir recognised in Chrome's and Firefox's names.

## 2.35.0 — 2026-12-15 · The cues, without a view

Asked for: a training of its own for the cues, with nothing but the controls and the symbols, where the arrows and circles
have to be brought to a given place; above all for the Apache-style cues, which were hard to understand. A third chapter of
the tutor, *The cues, without a view*, five lessons, also started with the coach's new *Learn the cues…* button.

- **No view.** In these lessons the world, the aircraft and the cockpit are not drawn: a dark screen with the heading tape,
  airspeed, height and vertical speed, the attitude indicator, the control positions and the cues (or the arrows), in every
  view. No plan view, profile or rotor state, which would give away what the symbols must tell. That is how the symbology
  is flown for real: in a brownout, when the dust hides the ground. The flight model runs underneath as always, so the
  circle means here what it means in the air; a toy model would have taught it wrong.
- **A mark for the circle:** a gold dashed ring in the cues' own scale where the circle, or the line, should go.
- **Cues: the circle** on the tutor's pole. On the pole the cues leave its push out (`S.ftet`): the circle shows what the
  rotor would do to a free aircraft, and so moves with the stick at once.
- **Cues: the line and the circle:** drifts stopped with the circle on the cross, a drift made by putting the circle on
  the mark.
- **Cues: the box, the height and the heading:** the box set with `M`, back over the point after a gust, 30 ft and 10 ft by
  the tape and the bar, a turn with the box swinging round the cross.
- **Cues: a landing without a view:** the approach guidance alone from 1.1 km to the touchdown.
- **Cues: the arrows:** the coach's other mode, followed in the dark.
- **What the circle says, corrected.** The manual and the cues' legend said that a circle held on the cross keeps the
  drift as it is. The circle is drawn from the line's end, so on the cross it means the opposite: in a second the drift
  is gone. The manual now lists the four places (at the end, between, on the cross, past it); the legend says *on the
  cross, you stop*. Only past the hover ring, where the circle starts from the cross, was the old sentence right.
- The welcome card counts the lessons instead of saying 13.
- `test/tutor.js`: the robot student flies the five lessons, the circle by the attitude that puts it on its mark.

## 2.34.0 — 2026-12-15 · Forward flight in the tutor

Asked for: the tutor taught the hover and one approach, but not what is flown between them: slowing down, turns, a
quick stop, flying along a track, a landing guided to a point of one's own. A second chapter, *Forward flight*, with six
lessons; the menu's list groups the lessons by chapter.

- **Speed: faster and slower.** 90, 60, 40, 80 kt at 500 ft: the stick for the speed, the collective for the height, and
  why the collective comes in again below about 60 kt.
- **Turns in forward flight.** 15 to 25° of bank each way, roll out on a heading. The turn is in the bank.
- **The quick stop.** From 70 kt at 150 ft to a hover, the height within 60 ft; the tutor says how far it went.
- **A circuit.** Seven gold rings in the air round a left-hand circuit (climb-out, crosswind, downwind, base, final, short
  final), then the hover over the pad and the landing. The ring to fly through is drawn bright, the next two fainter; a
  marker gives its number, distance and height, an arrow at the edge of the view the side to turn to. A ring missed by
  less than 150 m counts, with the miss named.
- **Guided approach to a point of your choice.** `M` + click picks the point, the cues come on and the steps follow their
  approach guidance: the LP arrow, the half-circle's speed, the vertical speed triangle, the box, the hover at 10 ft, the
  landing. Click to fly works inside this lesson; in the others it still waits for the lesson to end.
- **Without the attitude hold.** Only the rate damper, as in Realistic: what a short pedal does at 70 kt (the nose swings,
  the aircraft banks by itself into the swing and turns), a turn stopped with the stick, a 20° turn with the ball in the
  middle, a hover reached by hand.
- **The slip ball** under the heading tape in forward flight (above 30 kt, in the air), in Realistic too: the lateral
  specific force, lubber lines 0.06 g apart, amber when off the middle. The tutor's panel moves under it.
- With the cues on, the tutor's panel stands left of their ring where the view is wide enough, and its header shortens to
  fit.
- `test/tutor.js`: its robot student flies all six lessons, through every ring, down the cues' guidance; at speed its feet
  keep the ball in the middle where a lesson asks for it.

## 2.33.1 — 2026-12-15 · The trim is the cyclic's, the pedals have their own

Reported with a flight log: Realistic, gamepad, the aircraft swinging all the time. The log showed the pedals' datum at 96 %
right. For 20 s the left thumb never let the pedal go to the right of it, a third of the time it held it on the left stop; each
time the thumb eased off, the Fenestron went to 80 % right, and back to 85-100 % left as it pushed again, every 1.5 s. The yaw rate
followed with 0.4 s of lag (−111 to +54 °/s), and at 20-70 kt every swing a sideslip, a bank (−54 to +28°), a pitch (−27 to +39°),
speed from 0 to 71 kt and back.

How the datum got there: in Realistic the trim (R3, `T`, a left click) took the pedal too, with the cyclic, while the pilot
expected it to trim the cyclic only and L3 the pedals. A thumb holding the yaw through a trim of the cyclic moved the pedals'
datum with it, trim by trim.

- **The trim is the cyclic's alone.** R3, `T` and the left click leave the pedals' datum where it is; a pedal held through it keeps
  flying from that datum.
- **The pedals have their own:** the left stick's press (L3), both pedal buttons or `A` + `D` together. L3 now takes a pedal that
  stays (analog triggers) into the datum too.
- Texts: the HUD says *Trimmed – let the stick come back*; the gamepad's button list *Trim the cyclic*; the manual's table and
  trim section.

## 2.33.0 — 2026-12-09 · More to see at the same cost

Asked for: better graphics, more elements and variety, without a loss of performance. Measured in twelve views with the
browser's software renderer (best of 13 frames each, summed): frame time 2694 → 2560 ms (−5 %), draw calls 1916 → 1815
(−5 %), triangles 2.980 → 2.964 million (−0.5 %); no view slower. On a graphics card the numbers differ, the direction
should not: fewer calls, no more triangles, one texture fetch less on the ground.

- **Buildings have windows.** Drawn in the shader by floor and bay instead of a box per floor: panes of their own shade,
  a glint of the sun, eight wall colours in the town; the houses of the village, the hamlet and the farms too.
- **Dusk and dawn.** As the sun goes under 13° the windows light up and the lights come on: runway, taxiway, pads, 462
  street lamps, houses, cars, the red obstacle lights on turbines, pylons, crane and stack. The aircraft's beacon,
  position lights and landing light are on whenever it runs.
- **Sky.** The clouds are lit from where the sun stands (a bright and a shaded flank), their rims light up against the
  sun; the cirrus overhead no longer shows its lattice.
- **Land and water.** The mountains' hollows shaded and their rock in beds; the lake with shallows at the shore and a
  glittering sun path; a sports field south of the village.
- **Trees.** Poplars in an avenue along the east-west road and as windbreaks at the farms, orchards, parks and street
  trees in the town, one broadleaf in twenty a yellow-green, a wider range of greens.
- **New in the landscape.** Two parked aircraft and a glider at the hangars, a tanker; a jetty with a boathouse and four
  boats, a second sailing boat, racing marks, a camp site on the lake; bales on the stubble, a tractor ploughing with its
  dust, herds, greenhouses, a solar field; a hot-air balloon. All drawn only, as the village and the farms.
- **Where the cost went.** All that moves (cars, windsocks, turbine rotors, boats) is one draw call instead of up to
  forty; the lake's noise is fetched only at the lake; the scenery's shadows fade out beyond 2 km; the sky dome has a
  quarter of its triangles.
- Fixed: the old jetty lay on the lake's bed, 40 m from the shore.

Also in this release:

- The page's title, description and link-preview tags are back; 2.21.0 had lost them.
- The vortex-ring exercise brief gives the Vuichard technique for this counterclockwise rotor again (right cyclic, left pedal); 2.21.0 had brought back the clockwise directions from before 1.8.
- The camera's message in an embedded page says to open the page directly, as the published page has no downloaded file.
- `test/uishot.py` renders the started page: since 2.30.1 the welcome state hid the HUD, the side panel and the coach in every shot. The README's two coach pictures are new, `hover-cues` among the shots.
- The README, the TODO and `test/README.md` caught up with 2.28 to 2.33 (pitch bandwidth, dusk, the 3D cockpit, the realism suite); a release carries `index.html` as a download.

## 2.32.0 — 2026-12-09 · The hand on the cyclic; the stabiliser in the rotor's wake; a horizon outside

Reported: the roll and the other rotations far too quick, as if the aircraft weighed nothing. Measured first: the roll is the
EC135's. 1 cm of cyclic gives about 10 °/s of roll in the hover, 63 % of it after 0.21 s, and with the stick back the rate falls to
a third in 0.18 s (a frictionless body would roll on). At 75 kt the roll bandwidth is 3.6 rad/s against the published 3.7 (Kampa
et al., ERF 1997), and the roll inertia is 1.6 times the Bo-105's. The bearingless rotor answers at once, without the wind-up of
an articulated or a teetering rotor; the roll was left as it is. Two things were changed:

- **The hand's pace for the thumb stick and the mouse** (*Controls › Mouse*, on by default). A thumb stick springs back from the
  stop in a few hundredths of a second and a mouse flicks across the whole travel; a hand on a cyclic cannot. A large quick move
  is now carried out at a hand's pace (about 25 cm/s at the cyclic, gathered and stopped at 3 m/s²): a thumb let go at the stop
  brings the cyclic back in 0.21 s instead of 0.11 s. The small corrections of the hover are slower than that and pass with no
  added lag (more lag would make over-controlling worse, not better).
- **The thumb stick's curve gentler around the centre** (mild: a third of the travel 8 % of the command instead of 11 %, half
  20 % instead of 25 %; strong likewise), the stop as before.
- **The pitch axis was too quick, and a part of that is now physics.** The stabiliser takes 85 % of the free stream's dynamic
  pressure (it sits in the wake of the cabin, the cowlings and the hub) and, in forward flight, the rotor wake's downwash at it
  follows the thrust: a pull or a gust adds downwash there and takes part of the stabiliser's restoring lift away (a downwash
  gradient of about 0.25, the stabiliser lying at the wake's lower edge in cruise). Both are textbook effects the model lacked;
  neither was fitted. The pitch bandwidth at 75 kt goes from 2.85 to 2.55 rad/s (published 1.84) and M_w at 100 kt from -0.090
  to -0.050, towards DLR's identified slightly positive M_w (Seher-Weiss, JAHS 2019, Fig. 13). The trims move by less than 0.3°
  and 2 % of stick. The rest of the gap stays an open deviation: the lead-lag dynamics the model leaves out are already stood in
  for by the 25 ms delay in pitch and only shape the phase delay; closing the bandwidth would need a stabiliser that hardly
  works, which the type's designers write the opposite of.
- **An attitude indicator in the outside views** (requested): in the chase and the tower view under the IAS box, as the
  panel's (ball and pitch ladder, bank scale and pointer, fixed aircraft); its size follows the room down to the hints' line.
- In an abrupt pull-up from 140 kt the aircraft now pitches further (2.27 g against 1.87 g); the peak blade loading stays within
  10 % of the published limit at its advance ratio (1.07).

## 2.31.2 — 2026-12-09 · A fixed chase camera

- **The chase view (`2`) no longer moves by itself (reported: camera moves and jumps, unforeseeable).** Until now it swung
  from the heading to the flight path above 12 m/s (about 23 kt), followed both with a lag of a second and its position with
  a quarter of one, and a look around sprang back when let go. Now the camera stands still relative to the aircraft: 25 m
  behind it and 18° above, turning with its heading only, not with its pitch, its roll or the flight path.
- **Look around moves it round the aircraft and it stays there.** `C` held, the right mouse button or the controller's
  look carries it all the way round and up and down; let go and it keeps the place, also through a restart. `2` again
  puts it back behind. The glances (`Q`, `E`) are the cockpit's and leave it alone.

## 2.31.1 — 2026-12-09 · Speed and altitude in Realistic; the debrief; the sound

- **Realistic shows the airspeed, the altitude and the vertical speed (asked for: no altitude or speed display in the
  expert level).** The HUD's IAS box, the ALT box (RAD ALT below 250 ft) and the vertical speed scale stay in the cockpit
  view; only the horizon lines and the heading tape stay out. The panel's instruments alone were too small to read on a
  screen.
- **The debrief no longer stays up after a restart (reported).** It is shown for 14 s; after a restart the simulation's
  clock starts again at 0, so the difference to the old debrief's time stayed negative and it stayed up for minutes. A
  restart now takes it away.
- **The sound (asked for: no puff at the start, more variation):**
  - it fades in over two seconds; until now everything came in within 0.3 s, the whole rush at once;
  - every source is panned by where it lies from your head or the camera: look left in the cockpit and the Fenestron and
    the engines behind you are on the left; outside each source has its own distance, and the Fenestron is loudest across
    its duct;
  - the turbines spool up audibly with the collective (the whine follows N1's rate);
  - a rattle of the cabin pulsing with the blade passage through translational lift (15-30 kt), at high speed, under load
    factor and in vortex ring;
  - the slap as irregular as the wake it hits, the rotor speed wandering by tenths of a percent, the wind in gusts.

## 2.31.0 — 2026-12-08 · One target point; the brownout approach guidance

- **The hover point and the click-to-fly target are one point (asked for: hold a position or fly to one, simply).** A tap
  on `M` sets the hover point where you are, the AH-64's bob-up selection (until now it set itself only, after 1.5 s of
  standing still, which it still does); holding `M` and clicking sets a target elsewhere, as before. Keyboard only.
- **With the cues on, a target is led to by the approach guidance of the US Army's Brownout Symbology System**, as the 3D-LZ
  program flew it on the H-60, instead of the gold arrows (asked for: the military aids joined with the simulator, without
  overloading it):
  - the landing point: an arrow on the ring with its distance, within about 15 m in the hover the octagon;
  - the target speed as a half-circle in the velocity vector's scale: from 0.8 NM an even deceleration from 60 kt to 20 kt
    at 1000 ft, then linear in the distance, off below 5 kt; hold the acceleration cue on it, then on the box;
  - the target height (6° down to 40 ft at 1000 ft, then twice the ground speed in knots, in feet, down to the 10 ft hover)
    and the vertical speed to it, as two triangles at the radar altitude.
  Reached, the target becomes the hover point.

## 2.30.1 — 2026-12-08 · A quiet start; the cues on request

- **The start is quiet (asked for: less text, a clearer start page).** The welcome card says what the simulator is in
  one line, offers the two ways in (the first lesson, free flight), the level with a line on each, and the controls as
  keys along its foot. Until the start nothing else is on the screen: no figures over the view, no cards in the side
  panel, no tabs.
- **The hover cues only when you switch them on (asked for):** no level has them by default; the coach's *Cues*
  button (or `K`) brings them in any level. Realistic is without a coach again.

## 2.30.0 — 2026-12-08 · Hover cues after the AH-64; the spoken coach is gone

- **The coach has a third mode, the cues, and they are Realistic's coach (asked for: a display of what the helicopter is
  starting to do, in place of the motions a pilot feels and a screen cannot give, after the real system).** The AH-64's hover
  symbology from its helmet display, around a fixed reticle in the middle of the view, in plan view:
  - **the velocity vector**, the drift over the ground: 6 kt to the ring in the hover mode, 60 kt in the transition mode
    (above 10 kt, back below 6; gone above 65 kt);
  - **the acceleration cue**, a circle at the vector's tip: where the vector will be in one second, from the acceleration
    over the ground and a lead from the roll and pitch rates (Hess and Gorder's predictor, NASA 1988; the production cue is
    driven the same way). It moves at once with the cyclic, so the drift can be caught before it shows: hold the circle on
    the reticle and the drift stays, put it opposite the vector and the drift dies away;
  - **the hover position box**, set where the hover began, moving against the drift;
  - **the radar altitude** with its 0-200 ft tape and the rate of climb beside it, and **the skid/slip ball**.
  K now cycles off, arrows (Beginner: what to do) and cues (Realistic: what the helicopter does; Intermediate stays without a
  coach). In Realistic they also bring the radar altitude into view, which the panel alone made hard to read.
- **The spoken coach is gone** (too slow and too vague to fly by). Saved settings that had it get the arrows; a saved Realistic gets the cues.

## 2.29.0 — 2026-12-06 · The whole cockpit in 3D

- **The 3D cockpit is the whole cabin now, not a strip of instruments (asked for: the entire cockpit, all around, with its
  instruments, as realistic as possible).** Built from photographs of EC135 P2/T2 cockpits (Christoph 2 and 23, OK-NIK, a
  door view):
  - **the instrument panel as a T at real size** (1.17 m across, 0.75 mm a texel, 0.75-0.8 m from the eye) under a deep hood
    with a rounded lip and side cheeks: the pilot's 3" flight instruments straight ahead with the master warning and caution,
    the 2" triple tachometer and the clock beside them; the copilot's own set on the left wing (in Beginner and Intermediate
    the navigation display and the rotor state sit there); the centre column with the EMER OFF switches, the warning unit,
    the CAD (in the trainer's profiles the control positions) over the VEMD, the standby horizon, the engines' main switches
    (their levers show OFF, IDLE or FLIGHT as the engines stand), the FADEC's training selector, GEN I, BAT MSTR, GEN II, the
    fuel pumps and the light switches; two eyeball vents;
  - **the centre pedestal** from the column back between the seats to the floor: the GPS with COM/NAV, the autopilot's mode
    panel (its lamps lit with the modes), the audio panel, the second COM/NAV, the transponder, the fire extinguishing panel,
    the ADF and the ELT;
  - **the overhead console** with the circuit breakers in their groups, the light dimmers and switches and the rotor brake's
    yellow handle (pulled down when the brake is on); the green roof windows in their frames; the standby compass at the top
    of the windshield's centre post;
  - **the frame and the doors:** the A-pillars, the windshield's top bow, the roof rails 0.45 m above the eye, the B-pillars;
    the doors with the sliding window's frame, the sill and armrest, the lower panel with a map pocket and the handle;
  - **both seats** on their rails with cushion, back, side wings and harness; **the cyclics** between the knees and **the
    collectives** beside the seats move with the controls (11.5° of stick at full travel, ±8.6° of lever); the pedals as
    before;
  - **the cabin behind:** the walls with the sliding doors' windows, the clamshell doors' windows, the bench, a fire
    extinguisher by the pilot's door post.
  The instruments stay live: the pilot's wing and the centre column are drawn 30 times a second, the copilot's side 10
  times, into one texture laid over the static panel (about 2 ms a frame at the usual resolution). The flat panel's
  cockpit frame (attitude reference lines) follows the new frame. The panel lies in one plane, which keeps the way open for
  switches that work by clicking them (the next step).

## 2.28.0 — 2026-12-06 · Realistic: the EC135's cockpit; gentler pedals on the stick, a quieter whine

- **Realistic flies with the cockpit the EC135 has (asked for: real cockpit views with their instruments).** The type's
  baseline panel (Airbus Helicopters, baseline aircraft definition): the CPDS in the middle, made of the CAD (cautions and
  the fuel quantity) and the VEMD (the FLI, torque, N1 and TOT of each engine); a 2" triple tachometer (rotor and both
  engines) and a 2" clock; the warning unit; the 3" flight instruments ahead of the pilot; no HUD and no trainer screens.
  Realistic now has: in the cockpit no figures over the view (no horizon and ladder, heading tape, speed and height boxes,
  vertical speed scale; the side panel's figures go too), the messages, hints and the autopilot's modes stay; the panel as
  in the EC135: the CAD where the trainer's control display was, the VEMD with torque per engine instead of the rotor speed,
  the warning unit with its own captions (FIRE 1 / 2, ROTOR RPM, ENG 1 / 2 OUT, LOW FUEL) instead of the trainer's lamps
  (VRS, STALL, FEN, GE, Mdd), the triple tachometer and the clock on the pilot-side extension, a blanking plate on the
  copilot's side. Two settings under Display (*Cockpit: the instruments only*, *The panel as in the EC135*); Beginner and
  Intermediate keep the HUD and the trainer's screens. A saved Realistic takes both once. The power turbines are not
  modelled apart: on the tachometer a driving one runs with the rotor, an idling one below it, a stopped one runs down.

- **Pedals on the thumb stick (reported: the turns too aggressive):** in Realistic the stick's deflection now follows a
  cubic blend, as the cyclic's but stronger (e 0.85 'mild', 0.92 'strong'): half the travel is 0.18 of the pedal (17 °/s of
  yaw in the hover; was 0.42, 45 °/s), a fifth 0.04 (4 °/s), the stop still the stop. The aircraft's own yaw response is
  unchanged: 0.1 of pedal gives 9 °/s in the hover, less than a typical helicopter per centimetre of pedal; the thumb's
  centimetre against the feet's ten made it aggressive. R30.
- **Sound (reported: nagging):** the turbines' whine sat at the gas generator's shaft frequency, 790 Hz in the hover, an
  almost pure tone with its octave, 20 dB above everything around it and in the ear's most sensitive range. It is now
  where a turboshaft's whine comes from, the compressor's blades passing (about 5 kHz at 100 % N1), a narrow band of noise
  with a faint tone, the shaft only a trace; the start still sweeps it up. In the cockpit the headset takes the highs off
  from 2.8 kHz (was 3.4); the gearbox's meshes are broader and 2 dB quieter; the noise no longer repeats every four
  seconds (three buffers of 9.7 to 13.1 s instead of one of 4 s). Measured on recordings of the page: no tonal line left
  more than 13 dB above its surroundings in the hover (was 19 to 22 dB).

## 2.27.0 — 2026-12-03 · The gamepad: the pedals on the left stick, the collective on the triggers

- **A new gamepad layout (the pilot's proposal):** with digital triggers (all or nothing) the pedals could be pushed but not
  graded, and the aircraft could not be held. Now the **left stick across is the pedals**: its deflection is the pedal's
  push from the datum, analog, fully left the left pedal on its stop, and the stick springs back to the datum. **Pressing
  the left stick (L3) trims the pedals**: the datum takes the pedal where it is, the stick is ignored until it is back at the
  centre, the cyclic's datum untouched (the HUD says *Pedals trimmed*). **The triggers are the collective**: right up, left
  down; digital ones as the `W` / `S` keys (a tap a quarter of a percent, held 0.6 s finely, then faster, metered at the
  power limit), analog ones by the squeeze (squared, 10 %/s full). The left stick up and down does nothing (a thumb pushing
  the pedals across does not move the collective). R3 still trims everything. Look around has no button by default (`LB` /
  `RB` glance; assign one on the mapping screen).
- A gamepad mapping as its template made it takes the new layout once; one changed on the mapping screen keeps its own
  (*Load template* gives the new one). The mapping screen and the step-by-step setup know the collective triggers and the
  pedal trim; pedal triggers can still be assigned.
- In the assisted levels the left stick is a yaw-rate demand, as the triggers were. R30.

## 2.26.3 — 2026-12-03 · Both triggers trim the pedals, the pedals level

- **Realistic, pedals by buttons:** hold the pedal the aircraft needs until the yaw stops, add the other trigger (or the
  other key): held together for a fifth of a second, the datum takes the pedal where it is, and only the pedal (the
  thumb stays on the cyclic, whose datum is not touched); both are ignored until let go, the HUD says *Pedals trimmed*.
  Rolling quickly from one to the other is not a trim: meanwhile the pedal stays where it is. The trim button still trims
  the pedal with the cyclic. (Suggested by the pilot; with buttons the triggers together had nothing to do, the pedal
  coming back by itself.) R29.
- **3D cockpit: the pedals level (reported).** In the hover the torque's left pedal stood forward and the right one back
  towards the pilot, lower in the picture and cut more by the bottom of the view. The pedals now show the push from the
  datum: trimmed, both stand level at the bottom edge, and a press moves them as before. (The true pedal position, with
  the datum's mark: the HUD's pedal bar.)

## 2.26.2 — 2026-12-03 · Buttons are not pedals

- **Realistic, pedals by buttons (reported):** with digital triggers (all or nothing, as the Switch Pro controller's ZL and
  ZR) the pedals that stay (2.25.0) moved at the full rate, the whole travel in half a second, and every correction went
  over to the other side: the yaw answered the integral of the button and could not be flown. A button now pushes the
  pedal over from the datum while it is pressed and lets it come back when released, as a foot: a tap about a tenth of the
  travel (in the hover 2 to 6 °/s of yaw, which dies away by itself), a second 0.6, two seconds to the stop. The trim takes
  the pedal where it is, the held button ignored until it is let go. Analog triggers and a thumb stick's axis keep the
  pedal that stays. *Pedals in Realistic* has a new default, *auto* (by the device; an analog trigger shows itself by
  passing through the middle of its travel); a setting saved as *stay*, the old default, becomes *auto* once. *Stay* by
  choice moves the pedal slowly with buttons (0.15 of the travel a second, 0.6 when held). R29.

## 2.26.1 — 2026-12-02 · The test pilot repaired, and what he found then

- **The campaign's own checks, repaired.** (And G3 now leaves out the buffet of a section separating inboard too, which
  the stall fraction did not count.) The check for a step in the angular acceleration (G3) had not run since 2.24.0:
  a comment had swallowed the line that measured it. And the robot pilot clamped with a helper that takes one limit, given
  two: his rule for low and sinking held 4° nose up and 7° of bank whatever he wanted, his low hover always climbed, and
  with the joystick he never moved the collective at all. All three fixed; the flights that found something before fly
  again with the pilot as he was then, so they still test what they found.
- **The robot pilot flies more like a pilot:** the collective towards a position (where it sat plus a share for the climb
  he wants) instead of pushed until the climb shows, which wound up from a hover to 7 m/s up and then to the bottom; he
  climbs to 40 m before a slam, an upset or letting go; he recovers from an upset (wings level, then the nose); he keeps
  small attitudes low down away from the pad, hovers low only over the clearing, and backs off his gains when he finds
  himself pumping the stick. Flights ending in the ground: about 3 to 12 in 100 (was 25 to 40).
- **Found, fixed — the droop stop (physics, every level):** a blade flapping down to −6° stopped dead at any rotor speed,
  its flap rate gone in one frame; in rolls and pitches of 60 to 80 °/s the thrust stepped by 5 to 7 kN in a frame. The
  EC135's rotor is bearingless: the flexbeam carries the blade, and no stop acts in flight. The stop now holds the blades
  of the stopped and the slow rotor only, fading out between 40 and 60 % NR, and as an elastic contact (its moment on the
  hub) instead of a rigid catch. In flight a blade flaps freely below −6° in the hardest manoeuvres (to −8° in a roll of
  80 °/s at 95 kt). At rest the blades droop 6.0° (was 5.7°). A stiffening from −4.3° was tried first and dropped: it
  reached into hard manoeuvring and was felt there.
- **Found, fixed — V/S or ALT handing the collective back with HDG on:** the pedal's torque anticipation, which acts only
  while the pilot has the lever, came in at once (0.042 of pedal at 100 kt). It comes in from where it was now.
- Published data for the speed curves: none for the type (see docs/MODEL.md); the sweeps check the curves for smoothness.

## 2.26.0 — 2026-12-01 · A firmer attitude hold, and sweeps over speed

- **The assisted levels' attitude hold is firmer:** its integrators run twice as fast (1.0 per radian-second). In a steep
  descent at 85 kt with the lever at 30 % the hold let the pitch sit 6° below its command for seconds (the open point of
  2.25.2); now within a degree. The price, measured: a 3 s stick step swings back 0.6° instead of 0.3° in cruise, 1.1°
  instead of 0.8° in the hover. All handling, tutor and scenario suites pass unchanged.
- **Sweeps over speed** (`node test/realism.js --sweep`, and in CI): trimmed at 0 and 30 to 140 kt, Realistic, the trim
  (cyclic, pedal, collective, pitch) and the response to a small step of each control, each against its neighbours. A
  value that jumps against both is a regime switching without a blend. All eight curves are smooth; the response is taken
  against the same flight without the step, as the autopilot's trim is not quite steady at low speed.

## 2.25.2 — 2026-12-01 · Low flight and landings in the campaign

- The robot pilot lands as one lands: only near the start (the pad, where there is room, not in the trees), slowing to a
  walk before the last 15 m, then down at a third of a metre a second; it also hovers low (2 to 8 m) for a while, and pulls
  harder when low and sinking. Low flight, touchdowns and lift-offs get their share of the random flights.
- The open point of 2.25.1 looked at: the attitude hold lagging its command by up to 11° came with the collective dumped
  in a steep descent, where the cyclic has little control power; the aircraft's doing, not the law's. The hands-off guard
  judges the hold with the collective above 40 %. Still open: in a steep descent with the lever low at speed the hold's
  integrator is slow to take the nose-down moment (6° below the command for seconds, seed 247); a tuning of the assisted
  levels for the next iteration.

## 2.25.1 — 2026-12-01 · The test series carried on

A pass on the hover assist alone and more random samples over every level (each 56 flights of a minute) found, fixed:
- **HDG giving the bank back below 35 kt** took that frame's augmentation value instead of its own last output: 0.62 of
  cyclic in one frame. Modes now hand a channel back from what they put out, and a channel they keep across their own
  law change at 35 / 45 kt (HDG's pedal) starts the new law from the old output.
- **Skids bouncing at a touchdown** reset the integrators to the datum every other frame: the pedal chattered 0.5 a frame.
  They ease to the datum now.
- The hover assist is not entered in a roll or pitch faster than 30 °/s (with the stick at the stop: 0.06); a collective
  handed back far from its datum no longer steps the pedal (0.07).
- The guards learned two more things that are not faults: a control at its stop breaks its slope by itself, and near the
  ground a tail strike is an impact. Hands off at speed a held bank is a turn.
- Open: the attitude hold at speed let the pitch lag its command by up to 7° for over a second in a deceleration (one
  flight); a holding quality, to be looked at.

## 2.25.0 — 2026-12-01 · Pedals that stay, the trim on the right stick

- **Realistic: the pedals stay where you leave them** (setup *Pedals in Realistic*, `stay` by default). A real pedal has no
  spring, the foot leaves it where the torque wants it; the triggers spring back, so until now the torque's pedal had to
  be held all the time. Now a trigger, a pedal thumb axis or `A`/`D` moves the pedal while pressed (a touch 0.1 of the
  travel a second, fully the whole travel in a second) and leaves it there. **Both triggers together** (or `A` and `D`)
  bring it back to the datum, now marked on the HUD's pedal bar. *Spring* keeps the old behaviour; a joystick's twist stays
  a pedal position.
- **The trim on the right stick's press (R3).** The thumb stays on the stick that holds the attitude, presses, and lets the
  stick come back; with `A` it had to leave the stick first, the stick sprang to the centre and the trim took the wrong
  attitude, then the thumb's return overcorrected. Saved gamepad mappings that still trimmed with `A` move to R3.
- The random flights found two more steps, fixed: the hover assist entered at 52° of bank (pulled to 17° with the whole
  cyclic in one frame: now entered only within its command range), and HDG handing the pedal back at speed (0.16: now
  whichever yaw law takes it starts from it). And two small ones from the daily-sample run: a trim in a fast roll left an
  integrator past its stop (0.04), a mode let go under the rate command with the stick held added its rate (0.044).

## 2.24.0 — 2026-11-30 · Random flights in every level, and what they found

- **The campaign flies every level with every device** (`test/lib/campaign.js`): Realistic, the assisted levels with each
  cyclic law and without the heading hold, the hover assist, no SAS; gamepad, joystick with twist and throttle, mouse with
  keys, keys alone; from the ground or in the air, in calm air or wind, gusts and turbulence, with mass and temperature
  drawn. The robot pilot has reactions of his own and strings intentions together at random: attitudes, speeds, turns,
  hovering, sideways and backwards, pedal turns, climbs, hands off, pulses and doublets, controls slammed to the stop,
  a pedal held through everything, trim with the stick held, beep trim, the collective dumped and pulled, landings and
  lift-offs, autopilot modes engaged and flown against. Guards every frame (new: no control steps in one frame beyond
  what the pilot's input explains, and hands off in calm air the attitude hold holds), and every flight's log is read
  through `test/loganalyze.js` as a pilot's log is. A finding keeps the flight's log as CSV; the seed flies it again.
- **CI:** the regressions and a fixed campaign over every level and device on every push; **a fresh random sample every
  day** (56 flights of 90 s, the seed in the log, the logs of flights with findings kept as an artifact).

What it found in the assisted levels and the engine, fixed (`docs/REALISM_AUDIT.md`, 15 to 24):

- Lift-off with the stick held: a step of 0.24 of cyclic as the attitude law took over; the integrator light on the
  skids clamped in one frame (0.19); at touchdown a jump back to the datum.
- On the skids the assisted levels flew 2.23.0's direct pedals and changed yaw law at the lift-off (0.17 of pedal): the
  level decides the yaw law now, not the cyclic's law of the moment.
- The forward heading hold let go in one frame (0.19 of cyclic) when the stick moved; the hover heading hold dropped its
  command at a touch of the pedal (0.18) and took a heading with a step.
- The 2.23.0 yaw transfer carried the pilot's own pedal over: a pedal let go at the stop held for a frame, then jumped.
- V/S handing the collective back, or a trim, moved the collective datum, and the roll mix and the pedal anticipation
  referred to it jumped.
- Leaving the rate command at 35 kt with the stick held, the commanded rates' share of the cyclic fell away (0.12);
  the forward yaw law fed the raw lateral acceleration to the pedal (0.06 a frame in a fast roll), now filtered.
- An autopilot mode let go in a pitch or roll took the rate terms into the integrator twice (0.15 of cyclic), and with
  the stick held its offset came on top (0.17).
- The hover assist changed law at exactly 40 kt, every few frames near it, and clamped its integrators in one frame
  (0.45 of cyclic): a band of 35 to 40 kt now.
- The governor's integrator ran down at idle (collective down, rotor fast): pulling again left the rotor 3 % low for
  seconds with 560 kW in hand. Anti-windup at idle now, as at the top.

## 2.23.0 — 2026-11-30 · Hunting the unrealistic edge cases

The scripted tests check what someone thought of, mostly with the attitude hold on and ideal inputs, and judge end
values; the faults pilots met sat elsewhere. Now there is a hunt for them (`docs/REALISM_AUDIT.md`):

- **`test/realism.js`** (a CI job): random flights in Realistic flown like a person flies, the gamepad's thumbs and
  triggers through the whole device chain, the trim pressed with the stick held, pedals held through speed changes,
  wind; guards every frame (the controls are the pilot's plus the SAS damper and nothing else, the datum moves only
  with the trim, no steps in the physics, finite numbers), and a regression for each finding. `--long`, `--seed N`.
- **The flight log** records the pilot's inputs and the laws' state; **`test/loganalyze.js`** lists control steps the
  pilot did not make, law changes, trims and reversing rotations, and who caused them.

What it found, fixed:

- **Realistic: the pedals are the Fenestron at every speed**, as on the EC135; the SAS only damps the yaw rate. Until
  now the assisted levels' yaw law flew there too: above 45 kt a pedal was 8° of sideslip by its sign only, and
  slowing through 35 kt a held pedal became up to 25 °/s of yaw at once while the law kicked a third of the pedal in
  30 ms (a pilot's log: the nose swung from 13 °/s right to 22 °/s left). Gone with it in Realistic: the
  collective-to-pedal anticipation, the pedal following an engine failure, the yaw-rate integrator (a heading hold in
  effect), the pedal trim creeping, pedal devices as yaw-rate demands. The trim takes the pedals as datum too.
- **Pedal authority:** the triggers covered half the pedal around the datum; with the datum trimmed right, full left
  trigger stayed right of centre and a right spin could not be stopped. The last of a pedal device's travel now runs
  to the stop wherever the datum is.
- **Fenestron chatter:** with the flow against the fan (a fast yaw against its thrust) its induced flow took the wrong
  root of momentum theory as its thrust went to zero, and the fan thrust sawed 0 to 150 N at 22 Hz. Beyond an opposing
  flow of the hover induced flow it now goes over to the vortex-ring curve and the windmill root, as for the main
  rotor; in ordinary flight nothing changes (climb, cruise and yaw damping as before).
- **The SAS damper's authority is limited** (±15 % of half travel, an estimate), as a series actuator's is.
- **Assisted levels:** the yaw law changes (35/45 kt, a pedal let go while turning) are bumpless, and at speed the
  sideslip follows how far the pedal goes.

## 2.22.1 — 2026-11-28 · Realistic: trimming that works with a spring stick

Without the attitude hold (*Realistic*) the stick is the cyclic and the aircraft has to be flown all the time; that stays. Four
things made it harder than the aircraft and are fixed:

- **Trim with a spring stick held deflected** counted the deflection twice until the stick was let go, then took it away: every
  trim was a jolt. Now, as the force trim holds a real cyclic where it was, the controller's cyclic is ignored after the trim until
  it is back at the centre (the HUD: *Trimmed – centre the stick*), then it flies from there. In every law, for gamepads and
  joysticks. A trim from the controller or `T` now also shows *Trimmed* on the HUD (until now only with the mouse stick).
- **The trim took in the rate damper's share:** without the attitude hold it is now the stick's position (in a pitch of 10 °/s
  that share was 6 % of cyclic, added once more from the next moment on).
- **Beep trim did nothing without the attitude hold;** now it moves the stick's datum at 2.5 % of the cyclic's travel a second.
- **The trim crept by itself:** hands off and calm it eased (over ~10 s) to a stale value, a cyclic input nobody made. Without the
  attitude hold the datum now stays where the pilot put it.
- The thumb stick: the cross dead zone starts beyond a fifth of the other axis (small corrections in both axes at once come
  through), and without the attitude hold the stick's lag is 0.05 s instead of 0.1 s.

## 2.22.0 — 2026-11-28 · The look of the aircraft's own displays

- **A new look throughout:** what sets up and shows the flight sits in a bezel around a recessed screen, as the avionics in the
  aircraft do; pages are picked with soft keys whose green bar lights when they are on, as on the H135's AFCS panel. Colour keeps
  the displays' meaning: cyan what can be selected, green what is engaged, amber caution, red warning, white data.
- **The type is B612,** the face Airbus designed for cockpit screens (open source, SIL OFL 1.1), embedded so the page stays one
  file. Its square parentheses come from the next face in the stack.
- **The menu slides in from the left** as a display unit with its pages on soft keys (*Fly*, *Aids*, *Controls*, *Weather &
  aircraft*, *Display*, *Failures & data*); the flight stays in view beside it, a click on the view closes it.
- **The side panel** is a display strip: the numbers on one screen, the exercise, coach, autopilot and last incident each on
  their own; section names in sentence case instead of spaced capitals.
- **The welcome card** offers the two ways in with what each does, how to hold the controls in one line, and the level.
- **The autopilot panel** (`J`) as an AFCS control panel: each mode a key that lights in its colour.
- **The HUD's boxes, banners and boards** with rounded corners and the displays' colours; the key list (`?`), the hints and the
  boards in B612. The dense displays (the trainer screens in the panel, the predictor's labels) keep the narrow face.
- The controller mapping screen, the extra windows' bar and the flight data chart in the same look.

## 2.21.2 — 2026-11-28 · Cyclic response: normal by default

- *Cyclic response* starts at *normal*, also where an earlier choice was saved: until 2.21.1 it set the rate command only, so a
  gentle or sharp saved then meant something else. The default is marked in the menu and on the mapping screen.

## 2.21.1 — 2026-11-28 · A thumb stick that does not throw the aircraft about

Reported: strong rolling on a gamepad, forward, back and sideways and on every change of direction. Measured with the right stick
flicked from one stop to the other in the hover: the attitude command asked for 40° of bank one way and then 40° the other at once,
and the loop rolled the aircraft at 110 °/s. The physics is unchanged; what changed is how a thumb's centimetre of travel becomes
the cyclic (setup *Cyclic response*, gentle / normal / sharp; *sharp* and a long-travel joystick keep the whole of it):

- **Attitude command (the hover, the aids on):** a share of it on a thumb stick (normal: full stick 18° of pitch and 26° of bank
  from the trim instead of 28° and 40°), and the command follows the stick at a limited rate (30 °/s of bank, 20 °/s of pitch), as
  a hand moves a cyclic. Stop to stop sideways now peaks at 27 °/s of roll and 22° of bank.
- **Rate command (forward flight):** roll with a gain of its own, 40 °/s at the stop (54 °/s in 2.20); pitch stays at 24 °/s.
- **Without the attitude hold** (the *Realistic* level, the SAS off): the thumb moves half the cyclic around the trim (normal), a third
  (gentle), all of it (sharp). Half a stick held for 3 s sideways in the hover banked 45°, now 21°.
- **Straight forward or back does not roll:** a thumb pushing the stick drifts sideways on its arc; a cross dead zone growing with the
  other axis (a quarter of its deflection) takes that out, a diagonal stays a diagonal.

## 2.21.0 — 2026-11-28 · A mapping for every controller

- **Every controller keeps its own mapping,** under the name the browser gives it. The first time a controller is seen it gets one from the template that fits it; changed on the mapping screen (*Menu › Controls › Controller mapping…*) it stays changed for that controller only. Unplug the gamepad, plug in a joystick: the joystick flies with its own mapping, and the gamepad's comes back with it.
- **Templates instead of one fixed layout:** gamepad in the standard layout (Xbox, PlayStation, GameSir …), the forms Firefox and Linux report it in, joystick (stick, twist grip as pedals, throttle as collective), and empty. The GameSir G7 Pro is what the gamepad templates were measured on, not what they are for.
- **A stick, a throttle and pedals in one mapping.** A binding names its controller as well as its place in the browser's list, so plugged in another order every control still finds its own. Pedals and throttles never take over: they are assigned beside the stick.
- **Controller type** on the mapping screen: *gamepad* (thumb sticks: the cubic curve, the 0.1 s lag and the gentler rate of 2.20) or *joystick* (long travel: the power curve, the pedals as positions). The step-by-step setup asks for what the type has (a joystick: stick, throttle, pedals or twist grip).
- The mapping screen lists every controller connected, each with its inputs, and the mappings kept in the browser (use, delete). A mapping saved before 2.21 goes to the first controller seen.
- `test/handling.js`: the controller checks follow 2.18–2.20 (the pedals on an assigned axis, the curve on a thumb stick) and a new group checks the mappings per controller (templates, a joystick in place of the gamepad and back, pedals plugged in the other way round). `test/loadfull.js` stubs the timers the controller's notes use.

## 2.20.0 — 2026-11-26 · Extra windows for the doors, a calmer thumb stick

- **Extra windows** (*Menu › Display › Extra windows*): the view out of the left and the right door, each in a window of its own to drag onto another screen. They draw, they do not fly: this window sends them the aircraft's state every frame, and they carry it on by its velocity and rates between two messages. Aimed beside the main view; drag in one to aim it, the wheel sets its field of view, double-click for full screen. By default in light graphics at 30 frames a second, the panel in them four times a second. Keys and the controller work in them, a click into one does not pause.
- **The cyclic on a thumb stick is gentler:** a cubic curve (half the stick 27 % instead of 42 %, the stop still all of it), a lag of 0.1 s so a flick of the thumb is not a step into the attitude loop, and in forward flight 24 °/s of pitch and 54 °/s of roll at the stop instead of 40 and 90. *Cyclic response* (gentle, normal, sharp) on the mapping screen. Measured: 60 % stick for half a second at 100 kt pitched 9.3°, now 3.4°.

## 2.19.0 – 2.19.3 — 2026-11-26 · The controller mapping screen

- **The mapping screen** (*Menu › Controls › Controller mapping…*, or `#controller` after the file's name): every function with what it is on, what it gives now, *Assign*, *Invert* and clear; what the aircraft gets (cyclic, the collective's rate, the pedals' yaw rate, the look); every raw axis and button with the function on it; a control on two functions shows red, a trigger that sends only on / off is named. The simulation pauses and the buttons do nothing while it is open. A step-by-step setup.
- **The gamepad layout:** right stick cyclic, left stick up and down the collective, the triggers the pedals (right minus left), `A` trims, `LB` / `RB` glance left and right, a press on the left stick looks around with the left stick (a click: until the next click; held: while held) while the right stick flies on and the collective holds.
- The 3D panel at 0.75 mm a pixel: the flight instruments the size of the real 3-inch ones, and all groups, the navigation display and the rotor state too, inside a 90° view.

## 2.18.3 – 2.18.6 — 2026-11-25 · Gamepads as browsers report them

- **The pedals on the triggers** as a yaw-rate demand like the pedal keys (squeezed half way 8 °/s, fully 25 °/s; the heading held when both are let go), and the collective on a thumb stick as a rate, squared (full stick 10 %/s up).
- **The layouts browsers really report:** Firefox on Linux calls some controllers 'standard' and still passes the driver's 8 axes (right stick on 4 and 5, the triggers on 6 and 7 resting at −1 once touched); Linux without the standard layout (triggers on 2 and 5); found by the layout and corrected by which axes the thumb really moves. Triggers reported as 0 until first touched count once seen.
- Glances on the controller's buttons, a learner for the triggers, a step-by-step setup.

## 2.18.0 – 2.18.2 — 2026-11-25 · A 3D cockpit (trial)

- **The 3D cockpit** (`5`, *Display*): the panel in the airframe from the right seat, a padded glareshield, the lower windscreen and the chin windows, its own wider field of view (90° across, at least 64° high). The flat panel's groups are drawn into the panel's face, a little darker at dusk with the screens still lit; its own light from the sky through the windows.

## 2.17.3 — 2026-11-04 · Chin windows: depth written only nearer

- The README is short again: how to fly the simulator moved to docs/MANUAL.md, the model and its validation to docs/MODEL.md.
- The page's short notes work again: on the published page since 2.16.3 the head tracking keys raised an error and the notes on the weather and the frame rate did not show.
- The frame rate fell again in the approach view with the chin windows. 2.17.2 wrote the panel and the floor into the depth buffer at the near plane and then the windows back to the far plane with the depth test off. A depth buffer written farther within a frame makes many GPUs (AMD's hierarchical Z among them) give up the coarse per-tile depth test, and with it the early rejection of everything behind the panel and the floor: the whole scene was shaded, more than without the windows. Now the band round the windows is cut into trapezoids and written only nearer, with the ordinary depth test; the picture is the same.

## 2.17.2 — 2026-11-04 · The chin windows are back

- **A real look down in the approach view** (`4`): the gaze lowers, the panel rises to where it hangs in the airframe, and under it the two chin windows show the ground ahead of and under the nose, the pad's markings, the shadow. On by default again (menu: *Display*, *… with chin windows*); settings saved before switch them on once.
- **Without the cost that turned them off in 2.13.** They were a second picture of the scene in a framebuffer of their own; on integrated graphics the switch of framebuffers alone was expensive. Now the view draws them itself, in one pass: the panel and the floor are written into the depth buffer first, so the GPU skips everything behind them before shading it, and only what shows is drawn.
- The downwash's dust and spray let the GPU skip them where the panel or the floor hides them (they no longer discard their corners), are at most 128 px and fade out close to the eye, where a sprite filled a quarter of the screen.

## 2.17.1 — 2026-11-04 · The wind follows the ground, engines can start badly

- **The wind over the terrain.** The air follows the ground: up a windward slope (at the Kuppe in 20 kt from the west, 950 fpm of updraught 30 m over the flank), down a lee slope, and behind a ridge steep enough for the flow to separate a wake, where the mean wind drops to 40 % and the turbulence is up to 2.5 times stronger in smaller eddies. Sampled upstream along the wind, so every hill and mountain has it, not only the Kuppe. An engineering model of what mountain flying teaches, not a flow solution.
- **Turbulence for low altitude** after MIL-HDBK-1797: near the ground the horizontal gusts are about twice as strong as at 1000 ft and much quicker, the vertical ones small; the eddies pass at the speed through the air (until now at the speed over the ground, so that in a hover in wind they hardly moved). The turbulence setting is the horizontal intensity at 300 ft.
- **Hot and hung starts** (menu: *Failures & data*, *Next engine start*). Hot: the TOT runs past the start's limits (760 °C continuous, 875 °C for 2 s, from the P2+'s limits in a training deck); a warning at 760 °C, the abort is the main switch to OFF (Shift+1 or 2), left alone the turbine is damaged after 2 s above 875 °C. Hung: N1 stops at 42 % short of idle and the TOT creeps up; the warning after 5 s, damaged after some 50 s. *Restore* repairs a damaged engine and leaves it off, ready to start again; the start sequence (Shift+E) stops when its engine fails.

## 2.17.0 — 2026-11-04 · One menu, controller buttons, the trim taught

- **The menu** (Esc, or *Menu* in the side panel or at the bottom right of the view): one window with six tabs of cards, *Fly* (exercise, lessons, start positions), *Aids* (level, stability aids, coach, training displays), *Controls* (mouse, keyboard, gamepad and joystick, every key), *Weather & aircraft*, *Display* (view, HUD and sound, graphics and the performance test, head tracking), *Failures & data* (failures, the last 20 s, replay, CSV). It pauses the flight while open; Esc or a click beside it closes it, and it opens on the tab used last. Until now a 2,500 px long setup drawer and a side panel that held everything.
- **The side panel flies:** the numbers, a card with what is flown now (the exercise with its brief and score, Repeat and Change…; in a lesson its step with Back and Next), the coach, the autopilot, the last incident. Switches instead of check boxes, no cut-off choices, the keys as key caps.
- **The key list (?)** wraps inside its box and lies above every hint; the same list is in *Controls*.

- **Gamepad and joystick buttons.** Trim (release), beep trim, look around, pause, reset, the autopilot demonstration, the hover assist and the next view on buttons, learned like the axes (Learn, then press the button; × clears). The gamepad preset: RB trims, LB held looks around (the right stick turns the head, the cyclic is centred meanwhile, as a spring stick let go), the D-pad beeps, Start pauses (also back out of the pause), Back resets, Y the demonstration, X the hover assist, B the view. The joystick preset: the trigger trims, the thumb button looks. Mappings saved before get the preset's buttons.
- **Stick curve for the controller** (setup: *Stick curve*, mild by default: expo 1.25 on the cyclic and the pedals; linear and strong), and an *Invert* button on every axis.
- **The trim in the lesson.** *Transition to forward flight* now turns with the trim: bank 15 to 25°, trim (a left click or T), hold it 5 s with the stick at the centre; then roll out to 180 and trim again. With a spring stick (rate command) the text says so. The coach suggests *Click trims* when the mouse holds the stick out at speed for 4 s.
- TODO.md brought up to date.

## 2.16.8 — 2026-11-03 · The mouse flies with the trim, the right button looks around

- **Cyclic in forward flight by device** (setup: *Cyclic in forward flight*, new default `auto`). The mouse flies the attitude command with the trim above 45 kt, as in the hover: moved = the attitude away from the trim, back to the centre = back to the trim attitude. Under the rate command a mouse brought back 80 px short of the centre crept into a 43° turn or a dive past Vne within 20 s; now the attitude moves less than 1°. A gamepad, a joystick and the arrow keys spring back to the centre and keep the rate command. Both laws can still be set for every device; settings saved with the rate command (the old default) change to `auto` once.
- **Trim with a left click** (or `T`): the attitude flown becomes the centre and the mouse stick goes back to it, as the trim release on a cyclic. `TRIM` shows at the stick cross for a moment; at speed the cross says *centre = trim attitude · click trims*.
- **Right mouse button held: look around**, as `C` (the middle button still does). The buttons as pedals are a setup choice (*Mouse buttons*: pedals); the default is look + trim.
- The coach starts from the trim the reset handed over (it started from the hover's 3° nose up, also in cruise).

## 2.16.7 — 2026-11-03 · Turns that stop, gusts that come and go, a calmer coach

Reported: frequent uncommanded turns and a rocking that would not settle, mostly in the hover and at low speed. Three causes:

- **After a pedal turn in a wind the nose kept turning.** The heading hold took the nose only below 2 °/s, and the pedal trim moved only once it held: the weathercock moment of a wind from the side or from behind left more than that, so the turn went on for good (15 kt from the right after a left turn: 3 °/s; 25 kt from the left: 17 °/s). The pedal trim now follows the yaw rate while the nose is turning, as a foot does: every turn stops, within 2.3 s in 25 kt from any side.
- **The gusts pumped once a second.** With any gust setting the wind rose and fell by up to the full gust every second without a pause, which kept the aircraft yawing and rocking. Now single gusts along the wind, rising and falling over 2 to 5 s, then 4 to 16 s without.
- **The coach's arrows in the hover made a brisk hand rock the aircraft.** The arrow still said "more" while the stick was already where it had to be (the attitude follows the stick a few tenths of a second later); following it briskly rocked the hover up to 4–6 m/s with the stick at the stops. The arrow now shows the way from the stick to the stick position that gives the wanted attitude, as it does in forward flight; it follows the hand at once. The drift dies away whatever the pace of the hand.
- **A load-factor warning** beyond +3.5 / −1.0 g (CS 27.337), in the air: a collective dumped at 150 kt reached −2.5 g without a word.

## 2.16.6 — 2026-11-02 · Stress tests: three fixes

A new suite, `test/stress.js`, flies 18 groups of unconventional manoeuvres and abuse: sharp-edged gusts, sideward and rearward flight at 35 and 30 kt, the collective snapped up and dumped at Vne, overpitching on one engine, both engines failing in the high hover, a 60° turn, a zoom into a tail slide, an aileron roll, a loop, negative g, touchdowns with drift, hard landings, a run-on landing, random inputs and the energy balance in autorotation. Most of it behaves as physics and the type's limits say (docs/TECHNICAL.md has the table). Three things did not:

- **The aids' rate command overshot its limits.** With the stick held at the stop above 45 kt the attitude went past the envelope and stayed there: 37° nose up instead of 26°, 67° of bank instead of 43°. The reference now slows over the last 8° and the aircraft stops at 25° and 43°, without overshoot.
- **The airspeed counted the sink.** A vertical descent of 4200 fpm showed 41 kt, so the vortex-ring warning (below 30 kt) could not fire in a deep ring. The airspeed now reads as a pitot does: the flow along the tube, less from the side, nothing from behind; 0 kt in a vertical descent.
- **The autopilot's hover mode drifted in strong wind.** Above 25 kt of airspeed it dropped its lateral ground-speed loop: 5 m/s of drift in a 35 kt crosswind. It now holds the position in 35 kt from either side and 45 kt from ahead.

## 2.16.5 — 2026-10-31 · A fixed head, the stick's travel back to 1600 px

The cyclic felt more nervous around the centre since 2.14, and the picture nodded. Measured: the control laws are the same as in 2.13.3; the 25 ms delay in the pitch channel (2.16.0) changes a 6 % pulse of cyclic from 0.57° to 0.60° of pitch, with no overshoot and no extra swing; the nod moved the picture at most 0.04° with it. What did change was the stick per millimetre of mouse:

- **The fitting of the stick to the mouse pad is gone.** Since 2.14 the first capture of the mouse asked for a sweep across the pad and set full stick to 45 % of it. A slow or short sweep, or one with the pointer acceleration on, gave 600 to 900 px instead of 1600: the stick moved about twice as far per millimetre, and the rate command's 3 % dead centre shrank from 48 px to about 20. Full stick is 1600 px again (the setup's *Mouse travel* still sets it); a travel that came from the fitting goes back to 1600 px once, one set by hand stays. The first capture shows the hint on the pointer acceleration again.
- **No motion cues.** The view no longer moves or nods with the accelerations (2.15; off by default since 2.16.4): every touch of the lever made the aircraft itself seem to nod. The eye point is fixed, the picture moves only with the aircraft. The setting is gone.

## 2.16.4 — 2026-10-29 · A quieter lever

The lever felt more nervous. Measured against 2.13.3 with the same inputs: the same response to the fpm (a wheel notch +0.4 %: 12 fpm after 1 s, 43 after 6 s, 50 after 10; a tap of W the same), the same jolt. What had changed was what the screen does with each touch of the lever:

- **The motion cues are off by default** and softer when switched on (0.15 / 0.3 m and 1.5° / 3° per g instead of 0.25 / 0.5 m and 3° / 6°), through a neck lag of 0.25 s (was 80 ms) for the nod as well: every touch of the lever was a small jolt in the picture. A level no longer switches them on (Realistic: subtle); settings saved until now come back with them off.
- **The vertical speed scale's numbers** change four times a second, by 10 fpm up to 500 and by 50 above (they changed every frame), and the 6-s mark settles over 0.4 s (was 0.15: it jumped with every notch).

## 2.16.3 — 2026-10-29 · A vertical speed scale you can read

- **The vertical speed bar becomes a scale**, under the altitude box, as on a glass cockpit's VSI: labelled in fpm (0, 500, 1000, 2000 up and down; the first 500 fpm take half of it, so a hover's small changes are readable and a descent is still on it), a white pointer with the value in a box, and the 6-s mark as a cyan bug with its value ("in 6 s +330") and an arrow from the pointer to it, which shows which way the vertical speed is going and how far with the controls held. A legend under it: white now, cyan in 6 s. Within ±20 fpm it reads 0 in grey; a sink beyond 800 fpm below 100 ft turns it amber. The bar of 2.13.2 to 2.16.2 had no numbers and filled green or amber from the middle.
- The altitude box shows the barometric altitude under the radar altitude again; the vertical speed has moved to the scale.

## 2.16.2 — 2026-10-29 · Calmer green displays

- **The vertical speed bar at the right edge** (green up = climbing, amber down = sinking) is linear up to 100 fpm and only above that on the square-root scale of 2.13.2, smoothed over a quarter second, and grey within ±20 fpm. The pure square root made 10 fpm 5.5 px, so the small ups and downs of a hover flipped it between green and amber all the time.
- **The coach's green arrow at the collective** ("collective in" up, "collective out" down) now judges the lever by where the vertical speed is going (the 6-s mark), not by where it is: it asked for more lever while the aircraft was already about to stop sinking, and turned round with every swing. It comes at 0.06 and goes below 0.035 of lever, and turns round only after 0.6 s.

## 2.16.1 — 2026-10-29 · No wind unless chosen, no drift behind the welcome card

- **The welcome card no longer asks for a level**: the first start is *Beginner*, as before 2.14; the setup's *Level* changes it.
- **The levels no longer set a wind.** The air is calm unless a wind is chosen in the setup's wind block; settings saved by 2.14 to 2.16 lose the wind a level had set.
- **Nothing moves behind the welcome card.** A level picked there used to switch the wind at once into the trimmed hover waiting behind the card (14 kt into an aircraft trimmed for calm air: 7 m/s of drift within 5 s), and *Fly free* handed over a drifting aircraft. Now the simulation holds while the card is shown and *Fly free* trims anew.
- **Trimmed in the mean wind**: turbulence and gusts are held off while the autopilot trims and start from nothing at the hand-over, so an aircraft is not handed over in a gust (14 kt gusty, aids on: 0.2 m/s after 2 s hands off).
- A weather chosen in flight eases in at 2 kt a second instead of switching.

## 2.16.0 — 2026-10-29 · The start as flown, and the pitch channel's delay

- **Engine start by hand.** Each engine has its main switch, OFF – IDLE – FLIGHT (`Shift`+`1`, `Shift`+`2` move it a step, and back down from FLIGHT), and the rotor has its brake (`Shift`+`B`; on after a cold reset, no start with it on, applied only with the engines off and below 50 % NR). IDLE from OFF starts the engine: the starter turns it, it lights at about 12 % N1, the TOT peaks during the acceleration and settles at ground idle after 25 s; with no engine in FLIGHT the rotor turns at a ground-idle 70 %; FLIGHT runs it up to 100 %. One after the other, as flown. `Shift`+`E` does the whole sequence (brake off, engine 1, engine 2 once the first is at idle, both FLIGHT; running: both IDLE, again: OFF). The VEMD shows each engine's switch (START, IDLE, FLT), N1 and TOT, and BRAKE. The idle speeds and the TOT curve are a small turboshaft's typical shape, not the type's flight-manual figures.
- **Pitch: an equivalent delay of 25 ms in the longitudinal channel.** DLR's identified EC135 models need the lead-lag dynamics in pitch (the regressive lag mode near 11.7 rad/s, CEAS 2007), which this model does not have. With it the pitch phase delay at 75 kt is 93 ms (published 92; 70 before) and the row is calibrated; the pitch bandwidth stays quicker than published (2.85 against 1.84 rad/s), an open deviation.
- Browser test: the start by hand.

## 2.15.0 — 2026-10-29 · The seat and the glide slope

- **Motion cues: the head moves with the accelerations.** A pilot feels the lever before any instrument shows it: 0.025 g in the seat per 1 % in the hover. The view now does what a head does in the seat, smoothly and briefly (washed out over 0.8 s, so a steady turn or climb leaves it centred): a little lower and a nod down when the lever comes up (6 % of lever: 1.6 cm and 0.23°), forward in a deceleration, sideways in a skid. No shaking of the picture: a rotor vibration in the view was tried and left out. Setup › View: *Motion cues* off / subtle (default) / full; the *Realistic* level uses full.
- **HAPI at the field pad**: the helicopter approach path indicator of the ICAO Annex 14 heliports, a light 14 m west of the H, seen within 15° of the approach course from the south: flashing green above the 6° slope, steady green on it (45 minutes of arc), red slightly below (15 minutes), flashing red below. From the approach exercises' start (900 m south, 500 ft) it flashes green.

## 2.14.0 — 2026-10-29 · Settings that stay, levels, a stick fitted to the pad

- **The settings stay in the browser.** Until now only the graphics and the gamepad's mapping survived a reload; the mouse travel, the aids, the view, the wind, the coach and the displays started over every time. Saved once a second when something changed (and when the page is left), never during a lesson or the performance test. *Reset all settings* in the setup starts over.
- **Levels (profiles)** on the welcome card and at the top of the setup: *Beginner* (every aid, the coach's cues, the predicted path, calm air), *Intermediate* (the aids without the coach, a light breeze), *Realistic* (rate damping only: no attitude command, no heading hold, no coach, no predictor or rotor map, a gusty 14 kt). A setting changed by hand makes it *Custom*.
- **Weather presets** in the wind block: calm, breeze 8 kt, gusty 14 kt, strong 22 kt (turbulence and gusts with them; the direction stays).
- **The stick fitted to the mouse pad.** On the first capture of the mouse the aircraft waits while the hand sweeps the mouse once from the pad's left edge to its right edge; full stick is then 45 % of that width, just inside the edges. The fixed 1600 px were 2 cm of mouse at 2000 dpi and 5 cm at 800. The card also names where the system's pointer acceleration is switched off. Enter skips; the setup has it again.
- **A lesson keeps your settings**: it sets its own aids, key models and calm air, and gives yours back when the tutor stops (until now the lesson's settings stayed).
- **Narrow windows** (chase and tower view below 1000 px): the bottom group (rotor speed and FLI, the controls, plan view and profile, the rotor map) is scaled down instead of overlapping, the hints' line sits above it, and the autopilot's key hint gives way to the heading tape.
- README: the joystick with a throttle lever as the best upgrade.

## 2.13.3 — 2026-10-29 · Boards that do not overlap

- **The boards stack instead of lying on one another.** At the top centre, downwards from under the heading tape: the tutor, the keys' hint at the start, the incident banner, the coach's word and sentence, click to fly. On the hints' line, upwards from the panel: sound, head tracking, the mouse, looking around or the demonstration, the approach view, the coach's legend. In the middle around the centre: paused, crash, debrief. Before, the incident banner lay on the coach's box at the top (both at a fixed height), the coach's legend in the cockpit on the panel, the debrief on the crash box.
- **At the start, for 12 s:** a pulsing hint "? or F1 – all keys and shortcuts" (gone once the list was opened). `?` now works on every keyboard layout (German: Shift+ß); F1 as before.
- **The mouse and the pointer acceleration:** with the system's acceleration a quick move out and a slow one back do not meet, and the stick creeps. On the first capture of the mouse a hint says where to switch it off on this system (GNOME, KDE, Windows, macOS, ChromeOS). Chrome on Windows, macOS and ChromeOS gets the raw movement itself (Pointer Lock's unadjustedMovement) and the hint confirms it instead.
- The paused screen named P to continue; it is Space (P is the predictor).

## 2.13.2 — 2026-10-28 · The collective: set it, then wait

The question: holding a height or a steady descent took the lever back and forth all the time. Measured in the model: left alone, the lever holds (the hover at 3 m within 0.2 m over 2 min, at 100 kt within ±15 fpm after half a minute); it sets a vertical speed that settles with a time constant of about 4 s (1 % ≈ 130 fpm in the hover). The aircraft needs small corrections and patience; the pilot feels the vertical acceleration in the seat at once, the screen shows only a vertical speed that is 22 % there after 1 s. That is the loop that chases.

- **A mark where the vertical speed will be in 6 s**, controls held, from the motion predictor: a blue triangle on the VSI's rim and beside the HUD's vertical speed bar, and "→ +240" in the ALT box (before a predicted touchdown, the sink just before it). It moves with the lever at once: set the lever by the mark, then leave it. Within 2 fpm of the flown result after a lever step.
- **The HUD's vertical speed bar on a square-root scale** (100 fpm is 17 px instead of 4), below the ALT box.
- **`W` / `S` dose evenly**: for 0.6 s the lever moves at 2.5 %/s (about 320 fpm a second in the hover), then faster up to the full rate by 2 s. 0.5 s of `W` is 1.3 % (was 2 %), 1 s 3.2 % (was 12 %).
- The tutor's hover lesson points at the mark.

## 2.13.1 — 2026-10-28 · The cyclic at speed

The question: a turn, a reversal or a flare took far more mouse than it should. Measured in the model at 100 kt (a pilot model, the same manoeuvres flown smoothly, gains searched per law): with the attitude command a 30° turn held 1,340 px of mouse (85 % of the stick) for the whole turn, a reversal went 2,700 px from one side to the other, a 10° flare held 950 px aft. The bare aircraft needs 140 to 340 px held: it is a rate device, the stick goes out and comes back. The attitude command is right for the hover, not for manoeuvring at speed.

- **Rate command, attitude hold above 45 kt** (back below 35 kt): the stick rolls or pitches the aircraft at about the bare aircraft's rates (linear beyond a 3 % dead centre; 20 % of stick about 16°/s of roll, 90°/s at the stop; 40°/s of pitch at the stop), the centred stick holds the attitude it has. A turn is a push and back to the centre, a reversal one push the other way, a flare a pull. Measured: the hand stays within 380 px in the turn (1,350 before), 630 in the reversal (1,400), 310 in the flare (1,030); the travel halves and matches the bare aircraft. In the hover the attitude command stays.
- Bumpless both ways: accelerating through 45 kt with the stick still forward, the nose stays where it is and the stick's position is the new centre until the hand brings it back; slowing through 35 kt, the attitude command takes over the attitude you have and eases to the hover trim.
- With the wings within 4° of the trim bank and the stick centred, the wings level and the heading hold takes over. `Shift` + arrows move the held attitude, `Y` eases it to the hover trim. The coach's stick arrow at speed shows the push, not a held offset. The mouse box shows "rate command · centre holds" with a ring at the centre.
- Setup: *Cyclic in forward flight* (rate command, or the attitude command as until 2.13).

## 2.13 — 2026-10-28 · Seeing out

How pilots hover: eyes out, a point some 15 m ahead; the attitude from the horizon against the frame; the drift from the ground in the corner of the eye; a glance out of the door window, hands on the controls. A flat screen takes the frame, the corner of the eye and the free head away; the large simulators give the head back with TrackIR or a webcam (opentrack, AITrack), VR or several monitors, and without them with glance views on a hat switch.

- **The cockpit frame as the attitude reference**: thin lines of the windscreen's centre post, the pillars, the roof bow and the doors, projected from the airframe; the horizon against them shows bank and pitch as in the aircraft. Setup: *Cockpit frame*.
- **Glances**: `Q` and `E` held look out of the left and right door window at the ground beside the skid (70° to the side, 25° down); the mouse keeps flying (unlike `C`). The engines move to `Shift`+`E`, the tutor's quit to `Shift`+`Q`.
- **Head tracking by webcam** (`Shift`+`Z`, setup: start, centre, gains): MediaPipe's face detector finds six points of the face 20 times a second on the processor; the nose between the ears gives the turn, between the eyes and the mouth the nod; One Euro filtered, 2° dead zone, gains 3.5 (turn) and 2.5 (nod). The camera picture stays in the browser; the library (about 10 MB) comes from jsDelivr on the first start, the model (230 kB) is in the file. It needs the HTML file opened directly in the browser: an embedded page gets no camera.
- **The approach view without chin windows** by default: the gaze 15° lower, the panel where it is, nothing more to draw. The chin windows are a setup option.

## 2.12.8 — 2026-10-27 · The approach view on weaker graphics

- **The floor round the chin windows without a special compositing mode.** It was drawn and then cut open with 'destination-out' on the overlay canvas; a canvas drawn by the GPU may do that one mode on the processor and read the whole overlay back every frame for it. Now the floor is one path with the two openings as holes (even-odd fill).
- **The windows' picture every other frame when frames come late**: if the approach view runs under 50 frames per second for 2 s, the chin windows are redrawn every second frame and the last picture is shown in between.
- Windsocks and wind turbines out of view are no longer drawn (also in the normal view).
- **Frames per second in the side panel's GL line**, and when the approach view is switched, the rate before and 3 s after ("approach view on: 58 → 52 fps") in the key line and the GL line.

## 2.12.7 — 2026-10-27 · A finer collective

- **The collective no longer jumps.** Checked against the physics first: from the hover out of ground effect (2500 kg) 1 % of lever (0.145° of blade pitch) gives 135 fpm of steady climb (momentum theory: 140 fpm, about 1000 fpm per degree), reached with a time constant of 3.5 s (ADS-33 Level 1: at most 5 s), and 0.025 g at once. The rotor's response was right; the inputs were coarse: one wheel notch moved the lever 4 % in Chrome on Windows (about 500 fpm and a 0.1 g jolt), 2 % in Chrome on Linux, 0.1 % in Firefox; a tap on W or S 3 to 4 %. A hover held to ±50 fpm needs about 0.3 %.
- **Wheel**: one notch is 0.4 % of the lever (about 55 fpm) in every browser (the delta normalised to notches); spun fast the steps grow up to four-fold.
- **W / S**: a tap moves the lever 0.3 to 0.4 % (about 40 fpm); held, the rate rises to the full one within a second (full lever still in about 4 s). The throw down with the engines out or the rotor drooping stays immediate.

## 2.12.6 — 2026-10-25 · Chin windows before the view

- The chin windows are drawn before the view now, into their own picture, and laid in at the end. 2.12.4 drew them after the view, which switched away from the view's framebuffer and back in the middle of the frame: on many GPUs (Vulkan drivers, integrated graphics) that writes the whole multisampled picture out to memory and reads it back in, a cost that a software renderer does not show.
- The version is shown in the setup's header and in the performance test's result, together with the browser and the system.

## 2.12.5 — 2026-10-25 · A linear mouse

- **The mouse stick is linear now.** Two curves were stacked: expo 1.5 on the mouse's virtual stick and the attitude command's own shaping (20° + 20° x stick³ of bank). Together the bank per 100 px of mouse movement grew from 0.2° around the centre to 7.4° at the stop, 35-fold: around the centre little happened, the hand went further, then it bit and overshot; a reversal from 10° of bank to 10° the other way took 1,800 px of mouse. Linear leaves the shaping to the attitude command alone: 1.25° to 5° per 100 px, the same reversal 1,360 px.
- Setup, Input models: **Mouse curve** linear (default), mild (expo 1.25) or strong (the old expo 1.5), next to the mouse travel for full stick.

## 2.12.4 — 2026-10-25 · Approach view by key, chin windows through glass

- **No more automatic approach view.** It comes and goes only with `4`. The situation now gives a hint above the panel instead: on an approach, low and slow after the aircraft has been away, "4 Approach view: look down through the chin windows"; on a departure (after a landing, from the hover) with the view still on, "4 Back to the normal view for the take-off". Each hint shows for 8 s; pressing the key settles it. The setting is on/off.
- **The chin windows through glass, at a quarter of the cost.** They are drawn at half the resolution with the light ground shader into a picture of their own and laid into the view through a glass: faintly tinted, a little less contrast, darker towards the frame, a sheen of the sky at the front edge. Through a real chin window the picture differs from the windscreen too. Under *full* graphics at full resolution and in the full shader.
- The performance test's variant "approach, chin full" measures the windows at full quality.

## 2.12.3 — 2026-10-24 · Lighter approach view, and a performance test

- The approach view does less again, aimed at integrated graphics: the windscreen's pass now uses a projection that ends at the panel's top (nothing under the panel is even sent, in the normal cockpit view too); both chin windows are drawn in one pass, and only their own pixels are shaded (the floor round them is masked in the depth buffer); under *auto* graphics the windows' ground switches to the light shader when the approach view's frames come late.
- **Performance test** in the setup (View): at the present place it draws the view eight ways for 2.5 s each (normal and approach view, the approach view without its windows and with light windows, light graphics, half the pixels) and gives frame interval, JavaScript time, GPU-finished time and overlay time as text to copy.

## 2.12.2 — 2026-10-24 · The approach view without the frame-rate drop

- **Massive frame-rate drops as soon as the approach view came in.** 2.12 drew the scene over the whole view, also behind the panel, and relied on the depth test to skip what the panel hides. The downwash's particles (dust, spray) slip past that test (their shader discards the sprites' corners), and in the hover, right under the eye, they are sprites of up to 256 pixels, hundreds of them, all shaded behind the panel. Now the view stops under the panel as the normal cockpit view does, and each chin window is drawn as a small pass of its own, only as large as the window, with only what is in it (ground, shadows, trees, nearby cars, the path; no sky, no particles). The pixels drawn are about those of the normal cockpit view.
- Under the software renderer the approach view now costs +5 % in a dusty hover (2.12.1: +19 %), −8 % in spray (+17 %), +5 % over the pad (+25 %) against the normal cockpit view.
- Tighter culling everywhere: the forest's tiles are tested as boxes (not only spheres), cars out of view are not drawn, trees throw shadows into the view only from its sun side. A fifth to a quarter fewer draw calls in the normal views too.

## 2.12.1 — 2026-10-24 · Approach view on the approach only

- The approach view now comes only on the approach, never on the take-off: there the lowered gaze took the horizon's picture away while the attitude is being set. It is armed once the aircraft has been above ~90 m or faster than ~55 kt (or a flight starts in the air, as the approach exercises do), and it goes back 2 s after touchdown, on a departure from the hover and on a go-around (climbing while speeding up). A flare or a correction climb in the hover keeps it. Hover exercises and the pad start in the normal view; `4` still holds it on or off.

## 2.12 — 2026-10-24 · Approach view

- **The approach view.** Low and slow (below ~60 m above the ground and ~40 kt) the gaze lowers by itself, as a pilot's does on short final and in the hover: the line of sight goes down to 25°, the view grows taller (75° instead of 62°), the instrument panel rises to where it hangs in the airframe, and under it the two **chin windows** in the floor of the nose come into view: the ground right in front of and under the skids, the pad's markings, the aircraft's shadow. The horizon stays at the top of the view. One picture with one projection, no head movement and no hand off the controls (looking around, `C`, needs one). It slides in and out over 1.5 s, once per approach. Key `4` and the setup: automatic, held, off. Click to fly picks through the chin windows too; the IAS and radar altitude boxes sit above the lifted panel.
- A picture-in-picture view of the ground below (a small second camera in a corner) was tried first and dropped: a second pass of the scene to pay for, and a second picture to read instead of a view out of the aircraft.
- **Cheaper scenery.** The static scene is cut into chunks by place (village, hospital, bridge, town, pylons, factory, each farm, the hamlet), each with a bounding sphere; those out of view are not drawn, nor their shadows. Within the noise to 7 % less a frame in the normal views. The approach view costs 20-25 % more than the normal cockpit view under the software renderer while it is on (more ground in view, less sky); behind the panel and the floor the depth is cleared to the near plane, so a GPU shades nothing there.

## 2.11.1 — 2026-10-22 · Trees that fade, not sprout

- Trees coming into range no longer grow out of the ground, and a tree's shape no longer switches at once at 160 and 750 m: both fade through the multisample coverage (alpha to coverage: no blending, no sorting, the depth test as for anything opaque), the thinning over some 45 m of approach near and 400 m far, the shapes cross-faded over 30 m. Since 2.9.3 the trees had been scaled about their feet, which from a cockpit at speed looked like a forest sprouting.
- Cost: a few per cent of a frame under the software renderer (the cross-fade bands draw both shapes).

## 2.11 — 2026-10-22 · Shadows and settlements

- **Everything casts its shadow**: buildings, the village and the hamlet, the farms, pylons, the churchyard's wall, the turbines' turning rotors, the cars, and the trees, bushes and boulders within 220 m, all along the sun as the aircraft's shadow is, on the stencil so overlapping shadows darken once. Long in the morning and the evening, short at noon. The trees' shadows lie on the slope at each foot (the ground's gradient travels with every tree).
- **The village** has a churchyard (wall, gate, gravestones), gardens with fences and sheds behind the houses, cars at the doors. **A hamlet** with eleven houses, a chapel and a barn stands on the north-south road 700 m north of the field. The hospital has a car park, each farm a car in the yard.
- Cost: 0 to 5 % of a frame under the software renderer, 50 draw calls more.

## 2.10 — 2026-10-22 · More to see, no more to pay

- **Fields of many sizes and crops.** The 45 m checkerboard is gone: 90 m cells left whole, halved or quartered, each piece with a crop of its own (meadow, a green crop, ripe grain, stubble, maize, ploughed land, fallow) and its row direction; hedgerows and farm tracks along some of the edges.
- **Eight farms** in the fields: house, barn, shed, some a silo, trees round them.
- **Trees of their own**: each tree its own height to width and shade of green (yellow-green to blue-green, by the stand), stands of birches with white trunks on the low ground.
- **Cirrus** above the cumulus, streaked along the wind.
- **No more to pay** (the same views under the software renderer, 2.9.3 to 2.10: within the noise of the measurement): the ground beyond ~900 m, where a pixel covers over a metre, is drawn with the light shader (10 x 10 blocks, consecutive ones in one call), which pays for the fields' extra hashes and the cirrus' fetch.

## 2.9.3 — 2026-10-22 · No popping

- **Nothing pops in any more.** 2.9.2 chose the trees' shape and how many to draw per tile of 120 m, and beyond 750 m whole 720 m blocks switched to a fifth of their trees: flying, groups of trees changed or appeared at once. Now every tree decides for itself in the vertex shader, by its own distance: which shape is its own (near to 160 m, middle to 750 m, far beyond) and whether it is kept (all to 350 m, 55 % at 600 m, 20 % at 1.2 km, none at 2.2 km). A tree about to be dropped shrinks away over some 30 m of approach near and 250 m far, the kept ones grow a little to fill the gaps; bushes, boulders (the largest kept furthest) and reeds fade the same way. The broadleaves keep their trunk at middle distance, so the change of shape at 160 m is a small one.
- The cost stays as in 2.9.2.

## 2.9.2 — 2026-10-22 · Real trees, less work

- **The forests are trees.** 2.9 and 2.9.1 drew the inside of a forest as one canopy mesh with trees round its edges: from the cockpit a strange green mass ringed by trees. Now every tree is drawn: some 104,000 of them, 9 m apart within 1.5 km of the field and 12 m further out to 2.7 km, as tall as the crowns the physics sees (11 to 17 m), conifers or broadleaves by the stand and the height, bushes and smaller trees at the edges. They are instances of a few shapes (a conifer, a broadleaf, a bush, a boulder, a clump of reeds) drawn with instanced rendering in three levels of detail, near to far, thinned with distance; beyond ~2 km the ground's shader colours the forest. The forest floor under them now comes from the same density as the trees (the ground's shader had its own noise, which did not match).
- **The hospital stands in a clearing** of its own (lawn and car park round it) instead of in the forest; the wind turbines' feet are clear too.
- **Less to draw.** Against 2.9.1, measured under the software renderer at the same views: a frame 13 to 35 % cheaper (light mode 7 to 26 %), the triangles a frame down from 0.29–0.60 to 0.16–0.33 million, the vegetation's buffers about 7 MB instead of 82, the page ready sooner (the trees' meshes took 2 s to build). The canopy's shader with its crowns is gone. In the cockpit nothing is drawn under the instrument panel any more (a fifth of the view), the ground is drawn in 25 blocks of which only those in view, and the flowers' dots are only computed within reach of a pixel.

## 2.9.1 — 2026-10-22 · Crowns

- **The canopy shows its crowns.** 2.9 shaded the forests' roof with a mottle of noise that from close looked like camouflage cloth. Now each crown is drawn while it is more than a few pixels across: broadleaves as domes of leafy clumps with a ragged outline, conifers as cones with whorls of branches, each its own green, in stands of mostly one or the other; lit on their sun side, and every point looks 1.6 m towards the sun for a higher crown, so the gaps and the far sides lie in their neighbours' shade. Further off it fades into the crowns' average. The light mode draws them too, more simply (four crowns looked at instead of nine, no shadows, no clumps).
- **Forest edges**: the canopy rises from a low mantle to its full height over some 10 m instead of standing up as a wall (the physics' canopy too); where a road, a river or the wires cut the forest, the canopy's edge comes down to under half its height, and the row of trees in front of it is as tall as the canopy (pines 12 to 17 m, broadleaves 11 to 15 m) with bushes at their feet: no more green cliff behind short trees. Where the wall still shows it is a curtain of leafy clumps, not streaks.
- **Half the forest's memory**: the trees' normals, colours and sway are stored as bytes, 22 bytes a vertex instead of 44: 82 MB of vertex buffers for the full forest instead of 144 (light mode 16 instead of 28; 2.8.1: 53 and 14).
- What the world costs to draw is measured and written down in the technical notes (draw calls, triangles, the time per frame against 2.8.1, memory).

## 2.9 — 2026-10-21 · A world to fly in

The world (some 14 km across instead of 3):

- **Mountains to the north**: foothills from 1.6 km, ridges of 700 to 900 m beyond 4 km with rock on the steep flanks and snow where it can lie; hazy hills all round out to 7 km.
- **The Kuppe**, a rounded summit 2.5 km north-north-east, 260 m high, with a pad and a windsock on its flat top.
- **A river** from the mountains down its valley into the lake and out of it to the south-east, on a flood plain cut into the land, with a bridge where the road crosses it. Setting down in it is a ditching.
- **A town** 2.7 km south-west: blocks between streets, glass towers in the centre, a high-rise with a pad on its roof 66 m up and a crane beside it, a factory with its stack. Every roof is ground to the physics (skids, ground effect, blade tips).
- **A hill** in the north-west with a slope landing site marked by cones (9°), a **clearing** in the western forest.
- **Wires**: the power line along the road and a second one across the river valley (lattice pylons, marker balls), the crane's jib and hoist cable. A wire through the disc or the cabin is a wire strike.
- **Four exercises out there**, each with its own trimmed start (`R` repeats it): *Mountain top*, *Forest clearing*, *Slope landing on the hill*, *High-rise pad in the town*.

The forest and the land:

- **A closed canopy**, 11 to 17 m high, over the forests (groups of crowns, conifers and broadleaves, more conifers up the mountains to the tree line at 480 m), instead of trees scattered over a dark floor; its edge abrupt, as a forest's is, with a row of tall trees and bushes in front; where a road, a river, the wires or the summit cut through it, a row of trees stands at the cut; the clearing ringed by two rows. Some 11,600 trees and 1,600 bushes out to 2.7 km (2.8.1: 6,700 trees within 1.3 km).
- **The trees are obstacles**: blades in the crowns end the flight ("Blade strike: trees"); the click-to-fly way climbs over them, and the motion predictor's red cross marks a strike in the trees or the wires ahead, as it does the ground.
- **Trees sway** in the wind and bend away from the rotor's downwash.
- **Flowers** in the meadows (white, yellow, pink; blue-violet on the alpine meadows), **boulders** in groups on the steep flanks, **stones** along the rivers' banks and in their shallows, **reeds** round the lake's shore and on the rivers' lowland banks.

Light and weather (setup):

- **Time of day**, 6:30 to 19:30: the sun's position and colour (warm and low morning and evening), the sky, the haze and the light follow it.
- **Visibility**, 1.5 to 20 km: the haze; in mist the sky greys.
- **Cloud shadows** drift over the land with the wind (the cloud layer's own field, met along the sun's ray).

Life, drawn (not in the physics):

- Cars and trucks on the roads, over the bridge and through the town's streets, keeping right; three flocks of large birds that scatter when the helicopter comes close; smoke from the village's chimneys and the factory's stack, drifting with the wind; a sailing boat on the lake.

Also: from the cockpit the rotor's blur is fainter and has no hard edge. The terrain the physics asks some thirty times a step stays cheap (each river piece looked up only where its valley reaches; the land near the airfield computed without the far terrain): a hover step costs as much as in 2.8.1 (some 175 μs here), a cruise step some 10 % more.

Tests: the world's terrain, the high-rise's roof, the canopy and the clearing's ring, a blade strike in the trees, a wire strike, the ditching in the river and a landing on the roof pad (consistency); in the browser the four exercises' starts, `R`, the time of day and the visibility, the traffic, the birds and the smoke.

## 2.8.1 — 2026-10-21 · No more metal

- **2.8 rang like metal.** The Fenestron and the gearbox were pure tones, steady to the hertz, the gearbox's rung by every blade passage, and the whole mix was 6 to 12 dB(A) louder than 2.7. Now the Fenestron's whine is mostly noise in narrow bands at its blade passage and the double (the blades' wakes smear the tones), its pure tone quieter and darker; the gearbox is a quiet whine of narrow noise bands, in the cabin only; the turbines have four partials instead of eight; the rotor's thump is softer, with a whoosh under it; nothing is quite steady (the rotor's and the Fenestron's level and the Fenestron's pitch wander a little); the mix is back at the loudness of 2.7.
- Measured on the rendered sound: spectral flatness 250 Hz to 4 kHz −11 to −13 dB in flight (2.7: −12 to −14; 2.8: −16 to −20, the ringing), −40 dB(A) in the cockpit hover (2.7: −39; 2.8: −33).
- `test/soundshot.py --solo` renders one source alone.

## 2.8 — 2026-10-21 · The sound, from the blades up

- **Main rotor**: a pressure pulse at every blade passage instead of noise with a sine on it: the thump (its harmonics peaking at 79 Hz, so small speakers play it), unevenly, as four blades never quite alike; descending at 30 to 90 kt, in vortex ring and at high speed the pulses turn sharp (the slap); the blades' swish pulsing with them.
- **Fenestron**: ten unevenly spaced blades, as in the EC135: the tone spread over sidebands, a buzz rather than a whistle; brighter and louder with its thrust, over the rush of the duct.
- **Turbines**: the whine on N1 (the start sweeps it up from nothing), the exhaust roar on power, a slow beat between the two engines. **Main gearbox**: its mesh tones, loudest in the cabin.
- **Where you listen**: the cockpit through a headset (muffled highs, thump and gearbox); outside the Fenestron and the engines; from the tower the distance and the Doppler shift of a passing aircraft.
- **The ground**: a thump at touchdown (with the sink rate), the skids sliding, the crash.
- **Volume** in the setup (70 % by default), a soft limiter before it.

Tests: `test/soundshot.py` renders the sound offline for eight situations (WAV files and spectrograms) and checks level, clipping, the headset and the Doppler shift; the browser test builds the live graph in every view.

## 2.7 — 2026-10-21 · Click to fly leads, you fly

- **Click to fly is guidance now, not the autopilot.** Hold `M`, point, click: the tutor's column stands at the target, and the coach's arrows turn gold and lead you there on the direct way: the speed to fly (up to 80 kt far away, so that you can stop at 0.6 m/s²), the nose into the way, the bank in cruise, the straight line down or up to the target (lifted over a hill on the way, 500 fpm down at most at low speed), then stop over it. Over it and still for 2 s, the column fades and the arrows are green again. You fly; nothing is driven, and an engaged autopilot lets go when a target is set. The arrows show with the coach off too.
- **A point in the air**: while aiming, the wheel lifts the target from the ground (a hover at 10 ft, as in the lessons) up to 2000 ft above the ground; the column reaches up to it, with a ring at the height.
- **Where it is**: a gold bug on the heading tape with the distance, height to go and time beside it, the target in the plan view (a pointer at the edge beyond its scale), and a gold diamond with the distance when the column is too far to see.
- A right click while holding `M` clears the target; a reset and a tutor lesson do too. It is no longer refused above 40 kt, on the ground (the arrow says lift off) or beyond 2 km.
- The coach learns the trim attitude on the way only while the speed is steady.
- Removed: the autopilot's click-to-fly trip (`AFCS.go`, `afcsGoStep`, `afcsFlyTo`) and the higher override threshold it needed.

Tests: a pilot who only follows the arrows reaches a ground target 150 m away (32 s), a point 300 m ahead at 100 ft (46 s), a ground target 2 km off from cruise at 1500 ft (127 s, at most 6.3 m/s of sink with 1000 fpm asked) and the ground straight below the high hover (126 s, at most 2.9 m/s of sink with 500 fpm asked); the first arrows point the right way; setting, clearing, the wheel, the autopilot letting go, refused in a lesson; in the browser: M, wheel, click, right click.

## 2.6.1 — 2026-10-20 · A real panel, click to fly that holds

- **Click to fly works with the mouse as the stick.** A mode that takes the cyclic counted the deflection the mouse stick had at that moment as the pilot moving it, and the mouse stick is never quite centred: HOV, IAS and click to fly let go again at once ("HOV off: you have the cyclic"). Now the mouse stick is centred on that axis when a mode takes it; on a click-to-fly trip it takes a deliberate movement (~130 px) to take the stick back. The cursor names the reason when a spot cannot be flown to (on the ground, too fast, in a lesson, too far).
- **The cockpit is the EC135 P2+ panel**, flat across the bottom of the view: the flight instruments straight ahead (airspeed, attitude, altitude; radar altitude, HSI with the HDG bug, vertical speed) in housings with screws, bezel and glass, master warning and caution, the CPDS with its warning unit (the trainer's limit lamps among the captions) and the VEMD, and the trainer's displays as screens in the panel (control positions, navigation with the predictor's scope and profile, rotor state). Drawn once per window size and animated per frame.
- **No frame**: the posts are gone, the view over the glareshield is free; looking around with `C` shows no cockpit at all; from the seat a turning rotor is its blur, not single blades.
- The vortex-ring exercise brief gives the Vuichard technique for this counterclockwise rotor (right cyclic, left pedal), as the incident text already did; it still had the clockwise directions from before 1.8.
- The flight-test report uses the system's fonts and loads nothing from other sites.

## 2.6 — 2026-10-20 · A flat panel, click to fly

Cockpit:

- **The instrument panel is flat**: a band across the bottom of the cockpit view, its top edge the glareshield, and on it, upright and undistorted, the pilot's flight display and the engine display (live) and the trainer's instruments. Until 2.5 it was a 3D panel 0.7 m from the eye with displays twice the real size, skewed and cut off at the bottom of the view and covered by the HUD, under a glareshield whose top read as a black table.
- **A slimmer frame**: the posts are about half as thick and lighter, run down behind the panel, and the chin-window posts that stood up from it are gone; the eye sits 0.42 m right of the centre line instead of 0.55 (nearly at the door), so the centre post and the right A-pillar frame the view symmetrically.

Click to fly:

- **Hold `M`, point, click**: on the ground in the view or in the plan view. The autopilot flies there as a hover taxi (up to 10 m/s, stopping smoothly), keeps the height above the ground, turns the nose into the way when the spot is more than 25 m off, and hovers over the spot. Its lanes, its hand on the control indicator and the predicted path show what it does with every control. Moving a control takes it back. Below 40 kt, in the air, up to 2 km. With the mouse captured as the stick, the mouse moves the cursor while `M` is held and the stick stays put.

Predictor:

- The see-through ghost of the aircraft in the view is gone (with its ring on the ground and its label), and its line in the height profile; the plan view keeps a small outline at 6 s.

Tests: click to fly reaches a spot 128 m away (within 2 m in 22 s, 0.15 m and still at 60 s, height within 0.1 m, nose into the way), keeps the heading on a short hop, hands back on the stick, is refused at speed; in the browser `M`, a click on the ground and the modes it engages.

## 2.5.4 — 2026-10-20 · A quieter ping

- The plan view's ping is far less obvious: the ring is a faint 1 px line (at most 22 % opaque, fading as it runs out) with hardly any glow, the profile's front likewise; the picture beyond the front dims only to 85-75 % instead of 60-35 %, and between pings it glows down only from 100 to 85 %. What changes as the front passes is the picture itself, not a flash.

## 2.5.3 — 2026-10-20 · The plan view pings

- **The plan view works like a radar scope**: it is no longer redrawn continuously. Every 1.5 s a ping runs from the centre to the edge in 0.6 s, a thin ice-blue ring; where it passes, the picture is replaced by the prediction of that moment, beyond it the last one stays, and between pings the picture stands and glows down slowly. It is kept in the world, so it moves and turns smoothly with the aircraft flying over it: you see the aircraft follow the path predicted at the last ping, or leave it. The scale changes only at a ping.
- **The height profile** is renewed by the same ping, its front running from now to the end.
- Live as before: the range rings, the aircraft, the track flown, the hover spot. The view (band, arrows, gates, ghost) stays continuous and eased as in 2.5.2.

## 2.5.2 — 2026-10-20 · Marks that stay where they are

- **The arrows and gates on the predicted path belong to moments now, not to "so many seconds from now"**: they stay where they are in the world while the aircraft flies towards them, as markings on a road do, and fade out just before it reaches them. In 2.5.1 they hung at fixed times ahead, travelled with the aircraft and jumped at every new prediction, 10-20 times a second.
- **Eased**: a new prediction moves the band, the arrows, the gates, the ghost, the touchdown, the plan view and the profile over about a sixth of a second instead of at once. Measured with the stick moving (frames at 60 Hz, a prediction every 100 ms delivered 50 ms later): from frame to frame a mark 4 s ahead jumped 28 cm in 2.5.1, a mark now moves 0.5-2 cm (95th percentile).
- The glow running along the band is gone; the gates are every 3 s of the clock.
- The plan view's marks are the same moments: they come towards the aircraft.

## 2.5.1 — 2026-10-20 · The band ahead, redrawn

- **The band runs where the skids will run**: 1.2 m below the centre of gravity, its two bright edges the skids' tracks (2.2 m apart), so where it meets the ground the skids meet it. One soft band (glow, rail, light fill) that keeps its width when seen edge-on, instead of 2.5's rails plus a line along the middle, which read as three lines. White now, cooler and fainter towards the end; in the last 1.5 s before a touchdown it takes the touchdown's colour.
- **An arrow on it every second**, larger every five: the way it goes, and by their spacing how fast. A soft glow runs along it from the aircraft to the end.
- **Its shadow on the ground** while low, with a line down at every second, instead of 2.5's translucent curtain, which read as a fence. On the ground it is also drawn from the cockpit.
- **Gates at speed**: corner marks of a frame to fly through, 12 m wide, square to the path and banked with the aircraft, every 2 s (every 5 s beyond 10 s). From the cockpit, where the band runs straight ahead into a point, they make a tunnel; there the band now starts out at the flight path marker instead of hanging down across the view.
- The ghost's rotor is its tip circle; the filled disc, seen edge-on, read as more band.
- The build checks the script's syntax before writing `index.html` (a syntax error in one module stops the whole page).

## 2.5 — 2026-10-20 · A predictor you can read at a glance

2.4's predictor drew a dashed line on the ground, hidden under the aircraft in the hover and too short to show anything at speed. The flight model is unchanged.

How far ahead:

- **The horizon grows with the ground speed**: 6 s in the hover, 30 s from about 70 kt (or 4, 8, 15 or 30 s as set in the setup). The prediction is exact for controls held still, and nobody holds them still: in the hover 1 % of stick moves the spot predicted for 6 s ahead by 0.5 m, for 10 s by 1.2 m and for 20 s by 4-5 m (measured on the model), so a longer hover path would mostly show corrections not yet made; in cruise the same 1 % makes 2.5-4 m after 20 s on a kilometre of track, and 6 s were only 320 m.

In the view (drawn in WebGL now, so the path goes behind buildings and hills):

- **A band along the path** at the aircraft's height, tilted as the aircraft will be (it banks into a turn), bright rails at its edges, a bar every second and a wider one every five, fading with time; near the ground a curtain hangs from it with the track on the ground. From the cockpit it starts some way ahead of the nose.
- **A ghost of the aircraft 6 s ahead**: see-through, in the attitude it will have, with a ring on the ground below it; it fades out while it would sit inside the aircraft.
- **The touchdown**: where the skids will touch, their footprint in the colour of the sink rate (green, amber, red from the hard-landing limit), with the time and the rate; a red cross and the cause where the model crashes.

In the HUD:

- **The plan view** shows the track flown in the last 12 s, the track to come fading with time, the ghost's outline and heading at 6 s, the touchdown, and reaches ±2 km.
- **A height profile** next to it over the same seconds: the skid height with the ground as the bottom line near the ground, the change of height higher up, the ALT target, the touchdown and its rate.

Fixes:

- The first prediction after a reset started from the controls of the flight before (95 m off after 30 s in cruise); predictions from before a reset are dropped.
- The input source under COL/PED on the control indicator ("mouse: click", "keys") was lost in 2.4; back.
- The key list and the setup still named `P` as pause; it switches the predicted path, pause is on the space bar.

Tests: the horizon in the hover, in cruise and as set; a 30 s cruise prediction against the flown path (0.9 m on 1.6 km); a predicted touchdown against the flown one (time and sink rate); in the browser a 30 s prediction from the worker drawn without a GL error.

## 2.4 — 2026-10-20 · An autopilot to watch, a predictor, an undistorted cockpit

After 2.3 the cockpit was still stretched in narrow and wide windows, the autopilot's interventions could not be followed, and there was no way to see where everything done so far was taking the aircraft. The flight model is unchanged.

Autopilot, rebuilt as an AFCS:

- **Modes, not controls**: ALT (height) and V/S (vertical speed) on the collective, HDG (heading) on the pedals in the hover and on the bank plus pedals at speed, HOV (position over the ground, below 40 kt) and IAS (airspeed, above 40 kt) on the cyclic. Keys `U` ALT, `I` HOV/IAS, `O` HDG, V/S and the targets in the menu (`J`); the side panel has ALT, HDG and HOV/IAS buttons. It picks the controls; every control no mode needs is yours.
- **You can always take a control**: moving one a mode drives (stick, arrow keys, `W`/`S`, wheel, `A`/`D`, mouse buttons, gamepad) releases the modes on it without a bump, and the view says so ("HOV off: you have the cyclic"). Until 2.3 a control the autopilot held ignored the pilot.
- **Made to be watched**: each mode has a colour (ALT and V/S cyan, HDG magenta, HOV and IAS green). A strip at the top left shows the modes and their targets; per engaged mode a lane shows, left to right, the deviation it works against (target, aircraft, the gap, where the predictor puts it in 5 s) and the correction on its control (trim, present position, the trail of the last two seconds), lighting up while it corrects; its target sits on its instrument (heading bug and arc, V/S mark, the hover spot on the ground and in the plan view) and its hand on the control indicator (position, trail, motion). The text panel and the arrow in the middle of the view of 2.3 are gone, as are the practice presets.
- V/S captures a new rate faster than the height loop (−500 fpm at 100 kt within 5 % after 15 s).

Motion predictor (new):

- The real model flown six seconds ahead from the present state, with your controls held, the stability augmentation and the engaged modes working: drawn in the view as a ground track with a mark every second (and the height above it in the chase view) and as a plan view next to the control indicator (track, seconds, ground speed now, the hover spot, the predicted height change), replacing the drift circle. `P` switches it; pause is on the space bar.
- It runs in a Web Worker on a second copy of the physics modules at 120 Hz (a third of the cost, within centimetres of the 360 Hz flight over five seconds); measured against the flown path: 0.08-0.12 m off after 3 s, 0.03 m after 6 s with HOV. Where a page may not start a worker it runs on the main thread in slices.

Cockpit:

- **Field of view bounded in both directions**: the setting is now the angle across (default 72°), the vertical angle stays between 46° and 62°, at most 85° across, and the line of sight is lowered so the flight displays stay at the bottom of the view. 2.3 allowed up to 100° either way, which still stretched the frame in narrow and wide windows. Checked at 1280×800, 1920×1080, 1100×1000, 1024×768, 1700×650 and 2560×1080.

Tests: the handling suite checks every mode, the pilot taking each control back, refusals outside the speed range and during a lesson, the targets, and the predictor against the flown path; the browser test the menu, the `U` key and the worker.

## 2.3 — 2026-10-15 · Smooth frames, a sharp picture, an autopilot that explains itself

After 2.2 the trainer stuttered, the picture was soft and shimmered, the cockpit looked stretched or cramped depending on the window, and the autopilot's corrections could not be followed. This release works through those four, and the two physics items 2.2 left open.

Frame rate:

- **The ground and the sky take their noise from one mipmapped, anisotropically filtered texture** (four scales from 260 m down to 4 cm cells) instead of computing some fifty hash values per pixel. Stripes, lines and markings are drawn analytically and filtered by the pixel's footprint on the ground. The airfield, the roads and the lake are only evaluated inside their bounds.
- **Nearest first**: the cockpit is drawn before the scene (into the front 1 % of the depth range), then the aircraft, buildings and trees, the ground, and the sky only into what is left. The ground and the sky behind the panel and the frame are no longer shaded.
- The instrument panel is redrawn at 30 Hz (15 in light mode) and uploaded into the texture's existing storage; the side panel's numbers are written at 15 Hz and only when they change.
- Trees in two levels of detail (near tiles within ~700 m in full, far tiles as a plain crown).
- **Auto** no longer switches to light mode after a slow start (and no longer remembers it): it lowers the drawing resolution in steps while frames come late, down to 60 %, and raises it again when there is room. A software renderer (the browser not using the GPU) is recognised and named in the side panel.
- Measured under SwiftShader, a software renderer, at 978 × 800 (it shades hidden pixels and skips no work a GPU would skip, so a GPU gains more): a cockpit frame 433 ms against 912 ms in 2.2, a chase frame 437 against 633 ms.

Picture:

- **Drawn at the screen's own pixel density** (at most 2, within a 2.6-megapixel budget) and **always multisampled**. 2.2 drew at the page's CSS pixels and, after auto had switched to light, at 0.75 of them without multisampling: on a high-density screen under 40 % of the screen's resolution. The HUD and the instrument panel follow the density too, so their text is sharp.
- **No more shimmer**: crop rows, furrows, hedgerows, runway and road markings, slab joints and the grass grain fade to their average where they get finer than a pixel; the cloud deck near the horizon no longer crawls.
- **The cockpit's field of view** keeps the angle across between 74° (1.16 × the setting) and 100°: a wide window no longer stretches the frame (107° across at 2.15:1 before), a narrow one no longer cuts off the panel (53° across at 0.8:1 before).
- **The stick and the collective lever are no longer drawn**; from the eye they stood in the middle of the view and hid the chin window.
- **The "mini trees"** that popped up on the grass near the ground (2.0's grass tufts and stones in a patch following the aircraft) are gone.
- New tree crowns with their own light and shade and an irregular outline, conifers in three tiers; the dark discs under the trees are gone, and the conifers' tiers, which had pointed down since at least 1.7, point up.
- In the cockpit the HUD's NR and FLI dials (which the panel already shows) give way to one strip with the limit lamps and the power line.

Autopilot display:

- **A panel at the top left of the view with one row per control axis it holds**: what it holds (height, the spot over the ground, airspeed, heading, the ball), where the aircraft is now and how far off (green on target, amber off it), and what it does with the control and why ("stick left 1.6 %, banking left against the drift to the right"; "right stick 1.2 %, holding the left bank (8°) that stops the drift"). Each axis's text is held at least 1.2 s unless the direction reverses. Below, **the last corrections with the time they started**: when it stepped in.
- The menu's display choice is now *Everything*, *Values* (without the reasons and the log) or *One line*. The large arrow in the middle of the view is gone; the autopilot's control positions still show in ice blue on the control indicator.

The two physics items 2.2 left open (no change to the flight model):

- **Retreating blade stall is now a validation (VAL).** Kampa's Fig. 22 is the limit blade loading against the advance ratio; 2.2 compared it with the load factor at which 10 % of the disc first stalls, which on the model as on the aircraft lies well below the limit load. The suite now flies an abrupt pull-up from 140 kt at 2910 kg and compares the peak blade loading with the limit at the advance ratio where the peak occurs: C_T/σ 0.175 at μ 0.311 against 0.176 (ratio 0.99), at 1.87 g. Nothing was fitted to the figure.
- **Pitch bandwidth: still KNOWN, now traced.** The sweeps keep the collective fixed, as in a flight-test sweep (the autopilot used to hold the height with it, which added phase lead below 1.5 rad/s): 3.01 rad/s and 70 ms against 1.84 rad/s and 92 ms published. The bandwidth comes from the short-period mode (M_w −0.063, M_q −3.0, 2.15 rad/s at ζ 0.87). The rotor wake on the stabiliser through cruise brings it only to 2.8; halving the stabiliser's lift to 2.4, and only removing most of its effectiveness would reach 1.84, which the source contradicts (the stabiliser was sized for good M_α and M_q). The published 125 ms equivalent time delay points to missing delay in pitch, for which there is no source yet; `docs/TECHNICAL.md` has the measurements.
- Golden values: the pitch bandwidth with the new sweep method, the pull-up's peak blade loading, the stall onset under its new name.
- Mutation run for the five mutants these rows touch: all caught, so the suite catches 33 of 33 (dynamic stall off, missed before, by the pull-up's golden value; the stabiliser removed by the new validation instead of a golden value).

## 2.2 — 2026-10-15 · Fourth flight: the flight-test iteration closed

The last round of the flight-test iteration that began with 1.8. No flight physics changed: the test pilot now flies three cards exactly as the plan says, every item still open gets a final reading from measurements on the model, and the frozen cards are flown a fourth time and judged by a new evaluator.

Test pilot (`flighttest/pilot.js`):

- Vortex ring (H8a, H8b): the recovery starts at the plan's 1,800 fpm of vertical descent (it started at ~1,530 fpm, the first of 1,750 fpm or a ring depth of 0.8); the classical recovery pitches 10° nose down from the entry attitude (it went to −10°, ~13° below it). The thrust fluctuation is also recorded detrended over 4 s (15 % peak to peak in H8a), as the qualities suite measures the ring's roughness.
- Autorotation (F6): the collective stays full down, as the plan says; it settles at 110.8 % NR and 2,210 fpm at 65 kt (inside the card's bands, above the 106 % power-off limit a pilot would hold with the lever).
- Hover with the controls fixed (H6): a doubling time from the growth of successive extrema (4.8 s); the old measure, the time at which an extremum first reached twice the first one (14.2 s), read like a doubling time but is not one.

Final readings of the open items (report, `flighttest/notes.json`, `docs/TECHNICAL.md`), each measured on the model:

- Hover yaw decay (H4.2): the yaw moment budget shows the governor's torque (+0.7 kNm at the mast as the rotor speed dips at the release) holding the yaw; the governed rotor's polar inertia joins the yaw axis. The aerodynamic yaw damping matches DLR.
- Yaw from a sideways drift (H2.5): the drift's sideways flow into the Fenestron lowers its thrust by 4 %; with the drift held at zero the lateral pulse does not yaw at all. The hover N_v is a third to a half of the BO 105's.
- Rotor speed after a hover power loss (H7.3): with the lever down the rotor still needs 20–28 kW and the fixed-pedal Fenestron 16 kW until the descent passes ~3,300 fpm, where the empirical curve puts windmilling.
- Rolls with the controls fixed (F5, F6; flagged in the third flight): the spiral mode is stable; at speed the cambered fin's moment grows with the dynamic pressure while the rotor's torque hardly changes, so a speed increase yaws the nose left (N_u −0.065 to −0.075), and the sideslip rolls the aircraft through the dihedral that matches Kampa's.
- Retreating blade stall onset (KNOWN): at 140 kt and 2910 kg the rotor carries 11 % more than the weight (stabiliser downforce against the hub's nose-down moment, fuselage), so the model stalls at C_T/σ ≈ 0.127, ~80 % of the published limit; radial inflow and tip relief are left for a next iteration.

Fourth flight of the frozen cards (same SHA-256), new evaluator: **75 PASS, 7 NEAR, 5 FAIL; cards 14 pass, 4 mixed, 1 fail** (third flight 74 / 8 / 5). No high-confidence expectation fails. Still FAIL: H7.3 (red flag), H4.2, H2.5, F1.5, F3.3, each with its measured reading in the report.

## 2.1 — 2026-10-15 · Third flight test, autopilot on single controls, graphics modes

The second flight test (1.9) left five FAILs and thirteen NEARs. This release works through them, mostly in the lateral-directional physics, flies the frozen cards a third time and has them judged by a new evaluator. It also adds an autopilot that takes single controls in free flight and shows its corrections, with a simple menu, and a light graphics mode.

Autopilot on single controls:

- **`U` `I` `O`**: the autopilot takes the collective, the cyclic or the pedals (any combination) while you fly the rest. The collective holds the height; the cyclic the position in the hover, airspeed and heading at speed; the pedals the heading in the hover and the ball at speed. What you fly sets the rest. Engaging and handing back are bumpless.
- **Its corrections in ice blue**: on each control it holds, a ring at the trim it has settled to and an arrow to where it holds the control now (six times the travel, so a 1 % correction still shows its direction); for the stick a large arrow from the centre of the view; a line naming what it holds with the targets, and its largest correction with the reason ("stick right 2 %: against the drift to the left 0.6 m/s").
- **Autopilot menu** (`J`, the *Autopilot* tab at the top left of the view, or *Menu* in the side panel): three tiles that say what each control holds and switch it; presets to practise one control while it flies the other two, to watch it fly all three, or all off; the targets with − and + (height, airspeed, heading, the hover point 5 m ahead, back, left or right); and how much it shows (arrows and the reason, arrows only, or only the line).
- The heading capture at speed banks 1° per degree of error with its trim integrator held during the capture: a 10° change at 100 kt settles in ~12 s without overshoot (0.4° per degree and a 3° overshoot before).
- The mouse wheel no longer moves the collective while it scrolls the setup panel or the menu.

Training aids:

- **Pedal anticipation in forward flight follows the mast torque** (0.096 of the pedal travel per kNm at 100 kt, measured from the model: a straight line from a 2,000 fpm descent to an 8 m/s climb) instead of the lever. The trim pedal is not linear in the collective at speed, and the yaw follows the torque a few tenths of a second behind the lever: with the old law a collective dumped at 100 kt pushed the pedal ahead of the torque and about twice too far, and the nose swung 8° the wrong way (now 4°, once the pedal is at the right stop). The autopilot on single controls uses the same law.

Physics (the flight-test findings):

- **Fuselage side force by the crossflow principle**, after the EC135 derivative breakdown of Kampa et al. 1997, Fig. 18: each strip of cabin and tail boom feels only the flow across the body (the whole airspeed before, which made the fuselage weathercock-stable and damped yaw by itself), the cabin adds a low-aspect-ratio side force near the CG, and the fuselage's destabilising yaw moment volume is set to the published −0.26 m³/° (**CAL**). Fin and Fenestron now give +0.58 m³/° and −1.09 1/s, the total weathercock +0.33 and the dihedral −0.28 m³/° (Kampa: +0.51, −1.35, +0.25, −0.30; **VAL**). Yaw inertia 4900 kg m² (6300), fitted again to the DLR Dutch roll at 60 kt, whose damping the model now matches (0.23 against 0.24–0.28, VAL).
- **Fin**: camber 0.83 (0.90), set with Airbus IN 3540 to zero Fenestron thrust in ball-centred cruise at 120 kt; centre of pressure 1.45 m above the CG (0.55), from the fin-and-Fenestron dihedral in Kampa's breakdown.
- **Fenestron**: reverse thrust from the fan's own disc area (a quarter of it before, which in cruise cancelled most of the fan's response to sideslip); the duct's augmentation fades faster with flight speed across the duct; right-stop fan pitch −11° (−25°), set again with IN 3540 so that the steady autorotation needs reverse thrust near the right stop (pedal 0.89). The full right pedal in the hover now gives 109 °/s after 1 s (174 with the old stop and the new relation).
- **Fuselage vertical force** by the same principle plus the cabin's lift: at 140 kt the fuselage no longer presses down with 1.6 kN that the rotor had to carry. Frontal drag area 1.67 m², fitted again to 137 kt at MCP.
- **Blade torsion under stall**: the separated-flow pitching moment twists the stalled blades nose down through the torsional stiffness of blade and control path (first torsion mode ~4.4/rev). A deep stall now limits itself: the 140 kt pull-up rolls 56° to the left in 3 s and comes back, against 112° and still rolling in 1.9.
- **Drive train**: gear mesh losses 2.5 %, 4 kW of gearbox accessories (the generators sit on the engines and no longer brake the rotor after a double engine failure), the FADEC sees the load through a 0.15 s filter; turbine lapse fitted again to the hover ceilings. Hover power 442 kW at the engines (436).
- The rotor's advancing-tip Mach number was computed but, since 1.9, never stored (the assignment sat behind a comment): the *Mdd* lamp never lit. Fixed.

Test pilot and report:

- Heading changes are summed along the record (they were taken modulo 360°: the H7 spin of −592° read as a small change).
- The report shows all three flights (counts per flight, the second flight dashed under the third, each expectation's earlier verdicts), what changed before each flight with the calibrations disclosed, and, marked *Developer*, the developer's reading of each discrepancy that remains.

Tests:

- `test/qualities.js`: a section for Kampa's derivative breakdown at 90 kt (fuselage weathercock and the fin + Fenestron dihedral CAL; fin + Fenestron weathercock and damping, rotor and total dihedral, total weathercock VAL; fuselage yaw damping PHY), the aids' torque anticipation against the model's equilibria, the Dutch-roll damping at 60 kt as VAL, hover yaw damping against DLR (CAL), blade torsion (PHY), the autorotation pedal near the right stop (CAL, IN 3540).
- `test/handling.js`: the autopilot on single controls (what it holds, what stays the pilot's, bumpless hand-back) and its menu (presets, nudged height, heading, airspeed and hover point, refused during a lesson).
- `test/scenarios.js`: the scripted feet in the quick stop act in fan pitch, so the gearing estimate no longer changes the pilot; the Vne tip-Mach row works again; the cruise collective check is split into going to take-off power and dumping the lever (where the pedal reaches the right stop and the ball cannot stay). The tip-Mach row had failed since 1.9 and the lever-dump row at least since 2.0; the CI jobs for scenario groups B and C fail on such rows.
- `test/browser.py`: the autopilot menu in the real page (J, a preset, a height nudge, close).
- `test/mutation.js`: 33 mutants (new: the 2.0 fuselage strips, the 2.0 yaw moment volume, the quarter-disc reverse thrust, blade torsion off, mesh losses off, the fin at the CG, the −25° right stop). 32 caught, 29 of them by a physics, calibration, rule or scenario check; tip loss, δ3 and the stabiliser are caught by golden values only, dynamic stall off is still missed. The hub stiffness halved is now caught by Kampa's dihedral (golden only before).

Third flight of the frozen cards (same SHA-256), judged by a new evaluator: **74 PASS, 8 NEAR, 5 FAIL; cards 14 pass, 4 mixed, 1 fail** (second flight 69 / 13 / 5, first 66 / 13 / 8). Now passing: the Dutch roll at 100 kt (period 2.55 s, F4.3) and its roll coupling (F4.4), the pedal doublet (F4.1), the sideslip in the roll pulse (F3.4), the rotor-speed droop (H5.4) and the power curve (F1.2); from FAIL to NEAR: the stall roll-off (F7.3) and the ball-centred sideslip (F9.4, 3.55° against ≤ 3°). Still FAIL: rotor speed after a power loss in the hover (H7.3, red flag), the hover yaw decay (H4.2) and the yaw from a lateral drift (H2.5), the collective at 135 kt (F1.5, rated NEAR on similar data in the second flight) and the sign of a 1 °/s yaw in the roll-in at 100 kt (F3.3). The report gives the developer's reading of each.

Graphics:

- **Graphics modes** *full*, *light* and *auto* (setup → View). Light, for weak GPUs: the 3D view at 0.75 of the page's resolution without multisampling, ground and sky shaders with fewer noise octaves, a little over half the forest with fewer faces, sparser grass tufts, fewer downwash particles, the panel at 15 Hz; physics, shadow, cockpit and the near-ground texture unchanged. Auto starts full and switches once to light below 40 fps (remembered). In both modes the trees are drawn in tiles culled against the view (the cockpit view drew the whole forest before). Under SwiftShader a light frame costs about a quarter of a full one.

## 2.0 — 2026-10-14 · Cockpit, aircraft and the ground under it

- **Cockpit**: the EC135's right seat in 3D, drawn in its own pass (2 cm near plane, so the frame half a metre from the eye is sharp without costing the scenery depth precision): windshield centre post and door posts, roof with the green-tinted overhead windows, glareshield, a live instrument panel (two flight displays with attitude, speed and height tapes, heading and vertical speed; the engine display with FLI and rotor-speed dials and their bands, power, engine state, OAT, weight, fuel; warning lights for engine failure, rotor speed, FLI limit, tail rotor, vortex ring), the centre pedestal, the empty left seat, the lower windshield beside the panel and the chin windows in the floor. Cyclic, collective and pedals move with the controls. The painted coaming is gone; the default line of sight is 9° down; the vertical field of view is a setting (46–90°).
- **Aircraft**: a new EC135 loft (superelliptic sections on a spline, crisp windows and seams), engine cowling, tail boom rising to the Fenestron's shroud with stators, swept fin, ventral fin, stabiliser with end plates, skids on arched cross tubes, blades with swept tips, lights, a generic white and blue scheme; paint and glass catch the sun.
- **Shadow**: the real silhouette, every aircraft mesh and the blades projected along the sun onto the ground, each pixel darkened once (stencil), plus a faint dimming under the spinning disc.
- **Near the ground**: texture down to a few centimetres within ~40 m of the eye; grass tufts, crop stalks and stones in a patch that follows the aircraft, exactly where the ground shader paints vegetation (its hash replicated in single precision).
- **Downwash**: the grass flattens in rings that travel outward and the tufts bend away from the rotor; dust off ploughed and cropped fields, a little grit off the pad, spray rings off the lake; where the wake lands follows the wind.
- Smoother grass clumps (the square speckle looked like tiles from a low hover). The screenshots in the README are rendered again, three new ones.

Tests:

- `test/qualities.js`: the Dutch roll at 60 kt against the DLR identification (CAL, the frequency the yaw inertia was fitted to; damping as KNOWN), and the governed rotor in the yaw axis: in the first 0.3 s of a pedal step the relative rotor speed changes by the yaw-rate change, as conservation of angular momentum about the shaft requires (PHY). The ring-roughness band starts at 10 %, as its source does.
- Mutation run on 1.9: 25 of 26 mutants caught, 21 of them by a physics, calibration, rule or scenario check; the doubled yaw inertia and the rotor speed that ignores yaw acceleration, golden-only or missed before, are now caught by the two new checks. Dynamic stall switched off is still missed (it moves the onset by a few hundredths of a g). Table in `docs/TECHNICAL.md`.

## 1.9 — 2026-10-14 · Flight-test findings worked off

The first simulated flight test (1.8) left eight FAILs. This release works through all of them, then flies the frozen cards again and has them judged by a fresh evaluator that saw neither the model nor the first verdicts.

Found in the test pilot, not the aircraft:

- The autopilot's balance loop, which trims every reset and flies the flight-test cards, turned the ball toward the centre so slowly that it never got there within a minute, and its integrator stopped at 0.4 of pedal: the 1.8 pedal positions at high speed were partly this limit. Now the bank holds the heading and the pedals hold the balance as a pilot does: the nose on the flight path at low speed, the ball centred from 80 kt, blended from 40 kt (centring the ball at 40 kt would take ~25° of sideslip, because the fuselage's side force must balance the whole tail force). The pilot aids use the same blend, so the hand-over after a reset no longer starts a transient.

Physics:

- Fin: camber and incidence as a zero-sideslip lift coefficient of 0.9 (0.30), stall on the effective angle at 24°. In balanced cruise the fin now carries about two thirds of the anti-torque (Fenestron 36 % at 120 kt, against nearly all of it before) and the pedal sits right of the hover position at every speed, as Airbus IN 3540 describes. Calibrated against that statement.
- Fenestron: ducted-fan momentum with the axial flow through the duct (the duct's ram drag, most of the hover yaw damping); pedal gearing 12° at centre, −25° at the right stop (14°, −10°), so the reverse thrust a steady autorotation needs against the fin is there with the ball centred (pedal ~0.9 right).
- Rotor polar inertia 2000 kg m² (1350), fitted to the Airbus simulation quoted by the AAIB (AAR 3/2015): after a double engine failure at 40 kt with full collective, NR 69.5 % at 2 s, 60 % at 3 s. Yaw inertia 6300 kg m² (5000), fitted to the DLR Dutch roll at 60 kt.
- Dynamic stall of the rotor blades: separation ~10 semi-chords after the static stall angle is passed, attached lift above the static maximum until then, reattachment below it. The stall indicator counts only sections that have lost lift. Onset at 140 kt moved from 1.2 to ~1.35 g; still below the ~1.7 g Kampa gives (open).
- Vortex-ring roughness: slower (periods of 1.5–6 s, after the measured ~0.6 vh/R) and no longer cancelled by the recirculation feedback, which took four fifths of every fluctuation back: 15–30 % of thrust peak to peak instead of 3–4 %.
- Fuselage side strips under the disc see the rotor downwash as crossflow: sideways and yawing motions in the hover meet drag linear in their speed.
- Recalibrated: frontal drag area 1.58 m² (1.50; the Fenestron no longer burns 50–60 kW at 137 kt), the aids' mixing (roll 7.05° and pedal 1.12 per unit collective in the hover; 3.0 at 100 kt, where the balanced sideslip grows with the torque and takes lift off the fin).

Recordings: thrust and engine power are one-revolution averages (the four-per-rev of the rotor aliased at 20 Hz into ±12 kN jumps); the lateral specific force (the ball) is recorded; side-force and roll-moment budgets for diagnostics.

Tests:

- `test/qualities.js`: a section for the flight-test findings (Fenestron share in cruise, autorotation pedal, NR after a power loss at 40 kt, stall onset as KNOWN, ring roughness); the collective-in-the-ring check compares each pull with the same flight without it, since the seeded roughness is now large enough to hide a 2-s pull.
- `test/mutation.js`: 26 mutants (fin camber back to 1.8, dynamic stall off, the roughness cancelled again, the 1.8 rotor inertia added).
- Consistency: level-flight power bands from the flight-test author's power build-up; the autorotating rotor may give up to 60 kW to the Fenestron.

Second flight of the frozen cards (same SHA-256), judged by a new evaluator: 69 PASS, 13 NEAR, 5 FAIL (first flight 66 / 13 / 8); cards 14 pass, 4 mixed, 1 fail (11 / 6 / 2). Now passing: the pedal against speed (F1.6) and the hover pedal against the cruise pedals (H1.4), the vortex-ring roughness (H8a.3), the rotor speed after the 100 kt power loss (F6.2). Still open: in the hover power loss the rotor speed bottoms out at 74 % but only at 4 s, after the descent has passed 3,400 fpm (H7, flagged red: on the empirical vortex-ring curve a flat-pitch rotor windmills only beyond ~1.8 vh of its present thrust); the retreating-blade-stall roll-off (F7.3, about three times the expected bank); hover yaw decay (H4.2, time constant ~4.9 s against 1.4–3 s) and the yaw from lateral drift (H2.5); the sideslip with the ball centred (F9.4: ~6° at 100 kt against ≤3°, an author's estimate; in the model it follows from the fuselage side force that balances the tail's ~1.2 kN, see TODO). Which parameters were fitted to sources the cards also use is stated in the report.

## 1.8 — 2026-10-14 · Independent review: rotor fixes, validation, mutation test

**The rotor now turns counterclockwise seen from above, as the real EC135's does** (Airbus Helicopters IN 3540-I-00; the BO105/BK117 lineage). Since version 1 it had turned clockwise, which mirrored every sense-dependent effect: left pedal now goes with power, the hover hangs left skid low, a power loss yaws the nose left, the retreating side and the blade-stall roll are on the left, transverse flow rolls right, Vuichard is right cyclic with left pedal. Found by the author of the flight-test cards, who wrote the expected behaviour from sources without seeing the model. The Fenestron side, its pedal sense, the fin camber, the pilot aids, texts and tests follow `H.rotor.s`; a mirror test checks the two senses against each other.

Found by an independent review (a reviewer who had not written the model, reading it against textbooks, the EASA type certificate and the ERF 1997 paper):

- Rotor: blade lift now acts along the normal of the flapped blade (it acted along the shaft, so the thrust did not tilt with the tip-path plane); the inflow roll gradient had the wrong sign and halved the pitch damping; coning and flap velocity along the blade normal; blade elements denser towards the tip, so the tip-loss factor acts.
- Yaw: the airframe reacts the main-rotor mast torque, not the whole engine torque (the Fenestron's drive torque does not act about the yaw axis); the rotor speed couples with yaw acceleration.
- Engines: every rating is the TCDS EASA.R.009 torque ratio (take-off 5 min, MCP; OEI 30 s, 2 min, continuous) times one scale times the smaller of turbine lapse and rotor speed, so the certificate's ratios hold everywhere; time limits as incidents; FLI scale per rating; NR limits 97–104 % power on, 85–106 % power off.
- Controls: 20 ms servo lag; roll bandwidth and phase delay now match the published 3.7 rad/s and 55 ms.
- Recalibrated: turbine lapse on the engines' whole load including accessories and friction (the hover ceilings are now flown and held), frontal drag area (137 kt at MCP).

Found while re-testing:

- Vortex ring: the empirical inflow curve double-counted the hover factor 1.15 and took the heave damping away at a quarter of the hover induced velocity; it now joins the model's inflow, and its roughness peaks in the ring. The steady state no longer depends on the path (power settling refers to the collective of the last seconds, not the value at entry; the pull term acts both ways).
- Rotor download fades as the wake skews back with speed (it acted in cruise too).
- Fin and stabiliser use only the flow across their span (in a steep vertical descent the fin's camber yawed the aircraft); fuselage moments go as u·w and u·v and vanish in pure crossflow.
- FADEC gains: the loop was at ζ ≈ 0.1 (NR swung 97–103 % after a collective dump); now ζ ≈ 0.4.
- Metered collective key: judges the power the rotor asks for, referred to 100 % NR, and stops just short of the limit (it overshot into it and drooped NR to 96 %).
- Training-aid mixing re-measured: a vortex-ring point in the regression had skewed it by 45 %. Roll 7.55° per unit collective; pedal 1.19 in the hover, 0.90 at 100 kt.

Simulated flight test (new, `flighttest/`): an author writes expected behaviour from sources without seeing the model (19 cards, 87 expectations, frozen by hash), a scripted pilot flies them, an evaluator judges without seeing the model; `report.html` shows it. First result 66 PASS, 13 NEAR, 8 FAIL; the open items are listed in the report and in the README's limitations.

Re-check of the fixes by the same reviewer:

- Labels made honest: roll bandwidth and phase delay are CAL (the servo lag was fitted to them), the type-certificate rows are RULE, the climb is a weak comparison (no power setting published; the model climbs 1640 fpm at MCP, 1960 at take-off power, against ~1500).
- Mutation test: the hinge-offset mutant changed nothing (the flap frequency is held, the spring compensates) and is replaced by a halved hub stiffness; the vortex-ring mutant now also runs scenario group E; catches by golden values alone are reported separately.

Tests:

- New `test/qualities.js`: checks labelled VAL / CAL / PHY / RULE / REG / KNOWN; the rotor in isolation, eigenvalues of the linearised model in the hover and at 100 kt, ADS-33 bandwidth by sine dwells, flown hover ceilings, climb and cruise, physical laws, vortex-ring steady states and path independence, aids against physics, TCDS rules, golden values.
- New `test/mutation.js`: 22 deliberate model errors; 21 caught (18 by physics, rule or scenario checks, 3 by golden values only), tip loss missed.
- Consistency: governor checks for collective dump and pull; free response with a defined kick.
- Scenarios: winds given at the aircraft's height; a defined disturbance for the weathercock check (an unstable equilibrium without one just sits there); autorotation flare at 80 ft with the rotor speed kept inside 106 %; sideslip measured as the change from trim.
- ADS-33 sine dwells fly every frequency with the input and its negative and average: one sign carried the trim's nonlinearity (6 ms of roll phase delay).
- Known deviation, documented: pitch bandwidth 2.9 rad/s against 1.84 published.
- The Dutch roll, now taken from the eigenvalues, is 2.0 s at ζ 0.23; the 1.7 limitation "about 1 s" is withdrawn.

## 1.7 — 2026-10-04 · Limits of main and tail rotor

- English only; the coach's speech is off by default (cues stay on).
- Turbine power lapses with altitude and temperature, fitted to the published EC135 P2 hover ceilings; the FLI shows the closer of gearbox and turbine limit.
- Fenestron blade stall at 16° (yaw-control margin at the hover ceiling); tail drive failure as a failure mode with its incident text.
- Vortex ring: power settling in the developed ring, collective alone no longer recovers; recovery texts follow Airbus SIN 3463-S-00. (The Vuichard direction given here was for the clockwise rotor the model wrongly had; corrected in 1.8.)
- Resets hand over bumplessly from the trim autopilot (a zero-integrator start could sink a heavy, hot hover into the ring).
- Scenario groups D (main and tail rotor at the limit, tail drive failure, weathercock, loss of yaw authority) and E (hover and cruise modes, transverse flow, vortex-ring recoveries).

## 1.6 — 2026-10-02 · Scenario analysis, published as EC135 Flight Dynamics

- New `test/scenarios.js`: signs and magnitudes of yaw, pitch and roll in normal and limit manoeuvres (pedal turns, full pedal, engine-failure yaw, crosswind pedal margins, speed and angle-of-attack stability, retreating blade stall, low g, Vne, quick stop, autorotation landings) and of the aids in those manoeuvres.
- Yaw damping: fuselage side area spread along cabin and tail boom; fin keeps a flat-plate normal force beyond its stall.
- Fenestron reverse thrust without the shroud's lip augmentation.
- Longitudinal cyclic: linear gearing over the published 21.8°, range centred 3.1° forward (control margin at Vne).
- Above 45 kt the yaw axis coordinates turns and the heading is held through a small bank; the hover heading hold no longer fights turns.
- Attitude command with cubic shaping: fine near the centre, 28° pitch and 40° bank at the stops.
- Collective-roll mixing faded out above 20 kt; pedal anticipation follows the real torque after an engine failure; the collective key throws the lever when the rotor droops.
- Autopilot takes over bumplessly (demonstration, tutor); every reset hands over on the spot; tutor test runs on the complete real code.

## 1.5 — Gamepad panel
- Per-function mapping across devices, scaled stick dead zone, learn button per function, slider/throttle detection, stored in the browser; blocked Gamepad API handled.

## 1.4 — Handling audit
- New `test/handling.js` for the human control path. Fixes: bumpless law changes, trim keys (T trims to the present attitude, Shift + arrows beep trim, Y back to the hover trim), measured hover trim for pad starts and lift-off on the skids, torque anticipation 1.29, collective-roll mixing, locked tutor axes keep the stick centred, anti-wind-up.

## 1.3 — Pedals
- Rate command with heading hold: the heading is captured when the aircraft has stopped turning; no swing-back after release.

## 1.2 — Trimmed hand-over
- Attitude command around a measured trim with integrators; every airborne reset hands over a trimmed aircraft; new tutor lesson "Calm hover".

## 1.1 — Coach with voice
- Off / cues / cues + voice; sentences with cause and remedy; green = move this way, red = rotor limit.

## 1.0 — Coach
- Shadow autopilot shows the correction on screen; drift indicator always visible.

## 0.9 — Calibration
- Rotor, controls, stabiliser and Fenestron calibrated to the ERF 1997 EC135 design paper.

## 0.8 — Pointer lock and control audit
- Mouse captured as a virtual stick; `test/controls.js`; pitch sensitivity corrected.

## 0.7 — Stick lessons
- Five-stage stick block in the tutor (tether, one axis at a time, hover assist faded out, raw stick); look-around.

## 0.6 — Flight recorder
- Replay of the last 20 s, autopilot demonstration, debrief card, key list.

## 0.5 — Realism and UX
- Overpitch, autorotation rotor speed and rotor run-down corrected; welcome card; German interface.

## 0.4 — Tutor
- Step-by-step lessons that hand the controls over one axis at a time.

## 0.3 — Scene
- Terrain from noise, lake, airfield markings, forests, village, hospital rooftop pad, sky with clouds; shader precision fix.

## 0.2 — Envelope
- Vne and crosswind behaviour, cold start and shutdown, fuel burn, strip chart, scoring, sound.

## 0.1 — 2026-09-28 · First flight
- Blade-element rotor with per-blade flapping and dynamic inflow, Fenestron, engines with FADEC, airframe, skids, environment; physics harness; WebGL renderer, HUD, input models, exercises.

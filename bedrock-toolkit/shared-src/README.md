# Shared code

Used by three pages: `Bedrock Toolkit.html` (copied in by `../toolkit-src/sync_toolkit.py`), `World Viewer.html` (`../world-viewer-src/build_wv.py`) and `Farm Schematics.html` (blocktex.js only, `../farm-schematics-src/build.js`). After changing anything here, run all three.

- `blocktex.js` (`BTX`): original 16x16 block textures drawn in code (no Mojang files). `tex(key)` returns pixels, `block(name, states)` describes a Bedrock block (textures for top, side and bottom, shape: slab, stairs, door, plant, liquid...), `mapColor(name, states, biome)` gives its map color, `canvas(key, shade)` and `dataURL(key)` give browser images. `FARM` maps Farm Schematics block ids to textures. Grass, leaves and water are tinted by biome with `tint`.
- `voxel3d.js` (`V3D`): the WebGL 3D view used by the generator and the World Viewer. `create(canvas, opts)`, `load({data, SX, SY, SZ, palette, origin})`, `setOverlay` (a placed layout on top of a world), `setLines`/`boxLines`, `focus`, `setCut` (cut away everything above a height), `pick(x, y)`.
- `layoutgen.js` (`LGEN`): the city and maze generator. `city(params)` and `maze(params)` return a layout (block ids per cell, palette, zones, stats, notes); `commands(layout, origin, opts)` makes /fill and /setblock commands in parts of 64x64 (each /fill stays under 32,768 blocks); `rotate`, `pack`/`unpack` (how layouts move between the toolkit and the World Viewer).

Bedrock state names used (checked against 26.x): doors use `minecraft:cardinal_direction` plus `door_hinge_bit`, `open_bit`, `upper_block_bit`; stairs use `weirdo_direction` (0 east, 1 west, 2 south, 3 north) and `upside_down_bit`; slabs use `minecraft:vertical_half`; trapdoors still use `direction`.

Nothing here may contain the private strings that `../../website/build_public.py` checks for (base coordinates and names), because the public site uses the same code.

# Credits

Every downloaded asset in Ashfall Run is CC0 1.0 (public domain). Credit is not required, but these people made the game look the way it does.

## Character

| Asset | Author | Used for | File in the game |
|---|---|---|---|
| [Universal Base Characters, Standard](https://quaternius.itch.io/universal-base-characters) | Quaternius | The rider's body and skeleton. The suit, helmet, goggles, backpack and board are made in code. | `rider.glb` |

## Sky

| Asset | Author | Used for | File in the game |
|---|---|---|---|
| [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) | Dimitrios Savva, Greg Zaal, Jarod Guest | The sunset sky and the light it throws on everything | `sky.jpg`, `sky-light.hdr` |

## Models

All are packed into `props.glb`.

| Asset | Author | Used for |
|---|---|---|
| [Namaqualand Boulder 02](https://polyhaven.com/a/namaqualand_boulder_02) | Greg Zaal, Rico Cilliers | Boulders on land and rock stacks in the sea |
| [Namaqualand Boulder 05](https://polyhaven.com/a/namaqualand_boulder_05) | Dario Barresi, Jenelle van Heerden | Boulders on land, in the cave and in the sea |
| [Namaqualand Cliff 01](https://polyhaven.com/a/namaqualand_cliff_01) | Jenelle van Heerden, Rico Cilliers | Cliffs in the lava field and the forest gorge |
| [Rock 07](https://polyhaven.com/a/rock_07) | Jenelle van Heerden | Small rocks |
| [Rock 09](https://polyhaven.com/a/rock_09) | Jenelle van Heerden | Small rocks |
| [Dead Tree Trunk 02](https://polyhaven.com/a/dead_tree_trunk_02) | Jenelle van Heerden, Rico Cilliers | Fallen logs |
| [Dead Quiver Trunk](https://polyhaven.com/a/dead_quiver_trunk) | James Ray Cock, Dario Barresi, Rico Cilliers | Broken stumps |
| [Dry Branches Medium 01](https://polyhaven.com/a/dry_branches_medium_01) | Rico Cilliers | Branches on the forest floor |
| [Lifebuoy](https://polyhaven.com/a/lifebuoy) | Hank Kaamura | Life buoys on the ship's rails |
| [Industrial Caged Sconce](https://polyhaven.com/a/industrial_caged_sconce) | Ulan Cabanilla | Caged lamps on the ship's rails |

## Ground textures

| Asset | Author | Used for | Files in the game |
|---|---|---|---|
| [Coast Sand 05](https://polyhaven.com/a/coast_sand_05) | Rob Tuytel, Dario Barresi | Volcanic sand and bare earth | `sand-*.webp` |
| [Dark Rock 02](https://polyhaven.com/a/dark_rock_02) | Amal Kumar | Lava crust and steep slopes | `rock-*.webp` |
| [Snow 02](https://polyhaven.com/a/snow_02) | Rob Tuytel | Snow in the forest, cave and harbor | `snow-*.webp` |
| [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | Rob Tuytel | Ship deck | `metal-color.webp` |

The files were made smaller for the game: fewer triangles, compressed models, 256 to 1024 pixel textures, and a smaller copy of the sky for lighting. They are in `src/assets/`. Every license was checked on the author's own page on 1 January 2027.

## Typeface

| Asset | Author | Used for | File in the game |
|---|---|---|---|
| [Aileron](https://dotcolon.net/fonts/aileron/) Bold, Heavy and Black | Sora Sagano, dot colon | All text. The two fonts of the game, "Ashfall", are cut from it: narrower, heavier and leaned | `src/fonts/ashfall-italic.woff2`, `src/fonts/ashfall-text.woff2` |

Its license was checked on the author's page on 2 January 2027.

## Made in code

Mountains, sea, volcano, lava, smoke, the 3,000 dead trees, the ice cave, the harbor village and the whole ship have no source files. The icons are drawn for the game, and the share picture and screenshots are taken from it. Every sound is made in code, so there are no audio files.

## Software

- [Three.js](https://threejs.org), MIT license
- [meshoptimizer](https://github.com/zeux/meshoptimizer), MIT license: unpacks the models, comes with Three.js
- [Vite](https://vite.dev), MIT license: only used to build the game
- [Capacitor](https://capacitorjs.com) with its App plugin, MIT license: the frame of the Android app
- [AdMob plugin](https://github.com/capacitor-community/admob) and [Keep Awake plugin](https://github.com/capacitor-community/keep-awake) for Capacitor, MIT license: only in the Android app
- [AndroidX](https://developer.android.com/jetpack/androidx), Apache license 2.0: only in the Android app
- Google Mobile Ads SDK and User Messaging Platform, under Google's own terms: only in the Android app

The license texts are published with the game in `licenses.txt`.

## Licenses

- [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)
- [Poly Haven license page](https://polyhaven.com/license)
- [Quaternius](https://quaternius.com)

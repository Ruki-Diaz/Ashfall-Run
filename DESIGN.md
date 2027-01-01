# Ashfall Run: one-page design

**Pitch:** Ride a snowboard from the crater to the sea while the volcano wakes up behind you. The run is 2,190 m long, drops about 885 m, and takes 90 seconds at cruising speed.

**Avalanche:** It starts 110 m behind you and moves at 90% of the top speed the slope allows (tucking speed). Tuck and you pull away, cruise and it reaches you about a third of the way down. If it catches you, the run ends. Reaching the ship's bridge wins.

**Clock (not built):** the first plan was a 90 s countdown. The avalanche does that job for now.

## Zones

| Zone | Length | Slope | Cruise time | Colors | Hazard | Trick spot |
|---|---|---|---|---|---|---|
| 1. Lava field | 420 m | 22° | 18 s | `#533538` `#FF5A1F` `#AB8BAC` | Glowing cracks across the track; jump them or steer around | Basalt slab kicker over a lava stream |
| 2. Dead forest | 520 m | 25° | 20 s | `#312E37` `#847C93` `#3F4D5A` | Burnt trees that fall across the path after a 1 s creak | Long fallen trunk to launch from |
| 3. Ice cave | 480 m | 32° | 15 s | `#131C25` `#245657` `#B6B5AF` | Icicles that drop where a shadow appears | Curved ice wall that works as a quarter pipe |
| 4. Harbor village | 430 m | 20° | 20 s | `#B23A2E` `#FFB658` `#2E3146` | Fishing carts rolling across the street | Snowy roof line with a gap between two houses |
| 5. Ship deck finale | 340 m | 18° | 17 s | `#252D42` `#B55854` `#A36D37` | Cargo containers sliding side to side | Bow ramp: one last slow-motion jump over the sea |

The ship is tilted toward its bridge, so its deck continues the slope.

Each zone fades into the next over 80 m. The forest fog density is 0.012.

## Look

The look follows a reference video: a violet and peach sunset, a low warm sun on the right, and one clear color mood per zone.

- **Light:** a real sunset sky lights the scene. Low warm sun, soft shadows, ACES tone mapping, bloom on anything brighter than white, and a color grade for each zone.
- **Backdrop:** blue-violet mountains around a bay, with an erupting volcano. In the lava field the land curves down with distance so the bay shows behind the track. This is only visual; the slope the rider feels is unchanged.
- **Lava field:** dark volcanic sand, seven lava fountains with sparks and red smoke, boulders, a few glowing streams.
- **Dead forest:** a dark gorge with snow on its cliffs, 3,000 bare trees, low mist and snowflakes, with the teal cave glowing ahead.
- **Ice cave:** near-black teal ice with thin glowing veins, and 13 slanted beams of daylight that land as bright patches.
- **Harbor village:** dark wet street, lit windows, strings of lights, two cranes, smoke drifting over from the volcano. The reference video has no village, so this zone borrows its colors from the coast and ship scenes.
- **Ship deck:** wet blue steel that mirrors the ship and its lights, a helipad, lifeboats, yellow cranes, and a white bridge tower with a mast and red funnel.
- **Rider:** orange suit with reflective bands, white helmet with a red stripe, dark backpack. A rigged body posed by code: it leans up to 35°, crouches with speed and before a jump, and stretches in the air.

## Speed (12 to 38 m/s)

- **Cruise:** set by slope, from 20 m/s at 18° to 32 m/s at 32°.
- **Tuck:** adds 6 m/s, so only the ice cave reaches the 38 m/s maximum.
- **Brake:** slows you to no less than 12 m/s.
- **Hit:** takes 40% of your speed. You get it back in about a second.

## Danger and feel

- **Lava bombs:** fall in an arc in every zone except the ice cave. A glowing mark shows the spot 1 s before one lands. The edge of the mark is the near-miss distance. Landed rocks stay in the way for 8 s.
- **Near miss:** 30% slow motion for 0.3 s, a white flash and +50.
- **Speed:** the camera shakes more the faster you go, and wind lines show at the screen edges above 30 m/s.
- **Landing:** the camera dips about 20 cm and springs back.
- **HUD:** speed, score, combo, and a progress bar in five zone colors drawn as the side view of the mountain. A white dot on it is the avalanche.
- **Reduced motion:** shake and wind lines are off when the system asks for less motion.

## Screens

- **Start:** the title rides down a five-color slope over the live game, with the rider at the crater and the bay below. Play starts the countdown.
- **Game over:** score, best score, top speed, near misses, tricks and hits, with a Try again button. The best score lasts until the page is closed or reloaded.

## Controls

| Action | Keyboard | Phone |
|---|---|---|
| Steer | A/D or left/right | Left thumb: drag sideways |
| Tuck / brake | W/S or up/down | Left thumb: drag up / down |
| Jump | Hold Space, then release | Right thumb: tap |
| Spin 360 (0.7 s) | Shift, in the air or from the snow | Right thumb: tap twice |
| Grab (in the air) | Hold Space | Right thumb: hold |
| Pause / restart | P / R | Corner buttons |

## Scoring

- **Near miss, 50:** pass within 1.5 m of a hazard without touching it.
- **Jump, 100:** stay in the air for at least 0.6 s and land cleanly.
- **Trick, 300:** land a full 360° spin or a grab held for 0.5 s. This adds to the jump points.
- **Combo, ×2:** any score within 3 s of the last one is doubled. It stays at ×2 and never stacks higher.
- **Hit:** ends the combo and loses any points from the current jump.

## Technical rules

- Built with Vite, with Three.js from npm. `npm run dev` starts it and `npm run build` makes the version to publish.
- Downloaded assets are CC0 only and listed in CREDITS.md. Everything else is built in code.
- Game rules and physics run at a fixed 60 updates a second and never depend on the graphics.
- Wind, board scrape and rumble are generated with Web Audio.
- Target 60 fps on a mid-range phone.
- Nothing is created during a run. Trees, particles, bombs, popups and 72 track chunks are fixed pools that get reused.
- Shadows fade out between 50 and 60 m. Trees past 150 m use a simple 20-triangle shape. Pixel ratio is at most 2, and the 3D picture at most 3.2 million pixels. The HUD and menus are always fully sharp.
- The bloom works at half size. Edge smoothing uses 2 samples on sharp screens and 4 on others.
- If more than 1 in 50 frames of a run came late, the next runs are drawn a little softer. This only changes between runs.
- The deck's mirror picture is drawn at 40% size, and only near the ship.

## Build order

1. **Page and scene:** add the camera, light, fog and game loop. *Done when a colored slope renders on desktop and phone.*
2. **Track:** generate all five zones from one data table of length, slope and colors. *Done when a camera flies the full 2,190 m.*
3. **Rider and speed:** add steering, tuck, brake and the follow camera. *Done when a cruise run takes about 90 s.*
4. **Jumps and tricks:** add airtime, spins, grabs, landings and the five trick spots. *Done when every spot can be landed.*
5. **Hazards and crashes:** add the five hazards, collision, near-miss checks and recovery. *Done when each hazard can be avoided at top speed.*
6. **Score, screens and touch:** add points, combo, clock, start and end screens, and phone controls. *Done when a full run works on a phone.*
7. **Sound and polish:** add generated audio, ash particles, screen shake and the slow-motion finale, then tune. *Done when it holds 60 fps on the test phone.*

# Ashfall Run: one-page design

**Pitch:** Ride a snowboard from the crater to the sea while the volcano wakes up behind you. The run is 2,190 m long, drops about 885 m, and takes 90 seconds at cruising speed.

**Avalanche:** It starts 110 m behind you and moves at 90% of the top speed the slope allows (tucking speed). Tuck and you pull away, cruise and it reaches you about a third of the way down. If it catches you, the run ends. Reaching the bow wins.

**Clock (not built):** the first plan was a 90 s countdown. The avalanche does that job for now.

## Zones

| Zone | Length | Slope | Cruise time | Colors | Hazard | Trick spot |
|---|---|---|---|---|---|---|
| 1. Lava field | 420 m | 22° | 18 s | `#1A1414` `#FF5A1F` `#8C8480` | Glowing cracks across the track; jump them or steer around | Basalt slab kicker over a lava stream |
| 2. Dead forest | 520 m | 25° | 20 s | `#C9CDD2` `#3B322C` `#E08A3C` | Burnt trees that fall across the path after a 1 s creak | Long fallen trunk to launch from |
| 3. Ice cave | 480 m | 32° | 15 s | `#0B2A4A` `#2FD3C7` `#E8FBFF` | Icicles that drop where a shadow appears | Curved ice wall that works as a quarter pipe |
| 4. Harbor village | 430 m | 20° | 20 s | `#B23A2E` `#F6C667` `#2E4057` | Fishing carts rolling across the street | Snowy roof line with a gap between two houses |
| 5. Ship deck finale | 340 m | 18° | 17 s | `#7A2E1F` `#F4F6F8` `#FFB000` | Cargo containers sliding side to side | Bow ramp: one last slow-motion jump over the sea |

The ship is a grounded freighter tilted bow-down, so its deck continues the slope.

**Sky:** gradient from `#FFB36B` at the horizon to `#5A3D8F`, with a low sun. Each zone fades into the next over 80 m. The forest has 3,000 snowy pines and a fog density of 0.012.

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

- **Start:** the title rides down a five-color slope over the live game, with the rider at the bow and the volcano across the water. Play starts the countdown.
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

- One HTML file, with Three.js r128 from cdnjs as the only outside link.
- All shapes are built from code, with flat colors and fog for the look.
- Wind, board scrape and rumble are generated with Web Audio.
- Target 60 fps on a mid-range phone.
- Nothing is created during a run. Trees, particles, bombs, popups and 72 track chunks are fixed pools that get reused.
- Shadows fade out between 50 and 60 m. Trees past 150 m use a simple 24-triangle shape. Pixel ratio is at most 2.
- Glow is faked with soft additive sprites on lava, bombs, lamps, windows and the board. There is no full-screen blur.

## Build order

1. **Page and scene:** load Three.js, add the camera, light, fog and game loop. *Done when a colored slope renders on desktop and phone.*
2. **Track:** generate all five zones from one data table of length, slope and colors. *Done when a camera flies the full 2,190 m.*
3. **Rider and speed:** add steering, tuck, brake and the follow camera. *Done when a cruise run takes about 90 s.*
4. **Jumps and tricks:** add airtime, spins, grabs, landings and the five trick spots. *Done when every spot can be landed.*
5. **Hazards and crashes:** add the five hazards, collision, near-miss checks and recovery. *Done when each hazard can be avoided at top speed.*
6. **Score, screens and touch:** add points, combo, clock, start and end screens, and phone controls. *Done when a full run works on a phone.*
7. **Sound and polish:** add generated audio, ash particles, screen shake and the slow-motion finale, then tune. *Done when it holds 60 fps on the test phone.*

# Ashfall Run: one-page design

**Pitch:** Ride a snowboard from the crater to the sea while the volcano wakes up behind you. The run is 2,190 m long, drops about 885 m, and takes 90 seconds at cruising speed.

**Avalanche:** It starts 110 m behind you and moves at 90% of the top speed the slope allows (tucking speed). Tuck and you pull away, cruise and it reaches you about a third of the way down. If it catches you, the run ends. Reaching the ship's bridge wins, and from there you can go on with the next lap, where the avalanche is faster.

**Clock (not built):** the first plan was a 90 s countdown. The avalanche does that job for now.

## Zones

| Zone | Length | Slope | Cruise time | Colors | Hazard | Trick spot |
|---|---|---|---|---|---|---|
| 1. Lava field | 420 m | 22° | 18 s | `#533538` `#FF5A1F` `#AB8BAC` | Glowing cracks across the track; jump them or steer around | Basalt slab kicker over a lava stream |
| 2. Dead forest | 520 m | 25° | 20 s | `#312E37` `#847C93` `#3F4D5A` | Burnt trees that fall across the path after a 1 s creak | Long fallen trunk to launch from |
| 3. Ice cave | 480 m | 32° | 15 s | `#131C25` `#245657` `#B6B5AF` | Icicles that drop where a shadow appears | Curved ice wall that works as a quarter pipe |
| 4. Harbor village | 430 m | 20° | 20 s | `#B23A2E` `#FFB658` `#2E3146` | Fishing carts rolling across the street | Snowy roof line with a gap between two houses |
| 5. Ship deck finale | 340 m | 18° | 17 s | `#252D42` `#B55854` `#A36D37` | Cargo containers sliding side to side | Bow ramp: one last slow-motion jump over the sea |

**Not built:** the hazards and trick spots in this table. The only hazard in the game is the lava bomb, and the ice cave has none.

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
- **Rider:** orange suit with reflective bands, white helmet with a red stripe, dark backpack. Other suits and boards are in the Locker. A rigged body posed by code: it leans up to 35°, crouches with speed and before a jump, and stretches in the air.

## Type, buttons and the phone layout

- **One typeface everywhere:** "Ashfall", two files of 7 KB inside the stylesheet. Slanted and heavy for titles, numbers and buttons, upright for text. Before, the game used Avenir Next Condensed, which only Apple devices have. Android phones showed their plain system font, wider than the layout was made for, and cut off the buttons of the result.
- **How it was cut:** from Aileron by dot colon, which is CC0. The slanted one goes on past Bold and Black by 2.1 times their difference across and 0.95 up, is then narrowed to 76% and leaned 12 degrees. So the letters are narrow, but their stems stay as thick as in a wide black type. The text one is a little lighter than Bold and 84% wide. All digits have the same width, so the score does not shake. It holds Latin letters for English and the signs the game uses.
- **Buttons are slabs** with a darker edge below. Pressed, they go down 4 px onto it. Only what the screen is for is orange (`#f75400` to `#dd4200`, edge `#8a2600`), the ways out are plum (`#5d3d78` to `#4a2c60`, edge `#1d0e28`). Something that cannot be pressed has no edge. Dig out? is the exception: both buttons are orange and equal.
- **One unit for all phones:** `--u` is one pixel on a screen of 390x792 held upright, or 800x360 held sideways, without the notch. Everything in `phone.css` is a multiple of it, at most 1.5 px. So there is one layout for upright and one for sideways, where there used to be about 60 exceptions for sizes. Text stops shrinking at 13 px, buttons at 40 px.
- **Two stylesheets:** `style.css` has the basics and the computer layout, and is a CSS layer. `phone.css` comes after it and counts only for phones and tablets.

## Speed (12 to 38 m/s)

- **Cruise:** set by slope, from 20 m/s at 18° to 32 m/s at 32°.
- **Tuck:** adds 6 m/s, so only the ice cave reaches the 38 m/s maximum.
- **Brake:** slows you to no less than 12 m/s.
- **Hit:** takes 40% of your speed. You get it back in about a second.

## Danger and feel

- **Lava bombs:** fall in an arc in every zone except the ice cave. A glowing mark shows the spot 1 s before one lands. The edge of the mark is the near-miss distance. Landed rocks stay in the way for 8 s. On a normal run they are aimed at where you will be, give or take 4.2 m.
- **Near miss:** 30% slow motion for 0.3 s, a white flash and +50.
- **Speed:** the camera shakes more the faster you go, and wind lines show at the screen edges above 30 m/s.
- **Vibration:** on hits and when the avalanche wins, on phones that support it. iPhones do not.
- **Landing:** the camera dips about 20 cm and springs back.
- **HUD:** speed, score, combo, coins, and a progress bar in five zone colors drawn as the side view of the mountain. A white dot on it is the avalanche.
- **Reduced motion:** shake and wind lines are off when the system asks for less motion.

## Coins

- **How many:** at most 150 on a full run, and again in every lap. 132 lie at fixed places: lava field 44, forest 36, ice cave 18, harbor 18, ship deck 16. Up to 18 more come with bombs.
- **Lines** (3.4 m between coins) lead to the track edges. **Waves** (6 m between coins) swing 2.6 to 2.8 m to both sides.
- **Arcs** have the shape of a jump at the cruise speed of that slope. The three middle coins are too high to reach from the snow. There are seven arcs.
- **Bomb marks:** bombs 3, 8, 13, 18, 23 and 28 carry three coins on the ring of their mark, 2.6 m from the middle: close enough for a near miss, just clear of the rock. They appear together with the mark. A bomb that lands on other coins throws them out to its ring.
- **Picking up:** within 1.2 m to the side of the body and 0.7 m above or below it. Coins picked up within 1.1 s of each other climb a scale.
- **Points:** coins do not count for the score or the combo. They are only money.
- **Wallet:** a coin is yours when you touch it, also after Restart, Main menu or being buried. It is written down when the run ends or is left, and when the page is hidden or closes. The result screen counts this run's coins and mission rewards into the wallet.
- **Not in** the practice ride, and not behind the title on the start screen.
- **In the daily run** the same 132 coins per zone lie at other places every day.
- **Look:** gold with the sign of a mountain with a crater, a pool of gold light below that shows how high a coin hangs. With reduced motion they do not spin.
- **Test rides** started with `?zone` or `?speed` save nothing: no coins, no best score, no settings.

## Locker

Opens from the start screen. Coins buy looks and nothing else: no suit or board changes how you ride.

| Suit | Price | Look |
|---|---|---|
| Ember | Free | Orange, white helmet with a red stripe |
| Glacier | 300 | Teal with white shoulders and a white line down the legs |
| Harbor | 600 | Navy with yellow and black warning stripes, yellow helmet |
| Ghostwood | 1,000 | Violet and gray camouflage, also on the helmet |
| Afterglow | 1,500 | Cream and plum, with the five colors of the run around chest, arms and legs |
| Magma | 2,500 | Black rock with glowing cracks that move slowly |

| Board | Price | Deck | Light and trail |
|---|---|---|---|
| Cinder | Free | Dark with an orange stripe | Orange |
| Frost | 400 | White ice with teal veins | Ice blue |
| Buoy | 800 | Yellow and black arrows | Yellow |
| Dusk | 1,400 | A sunset with the sun at the nose | Pink |
| Spectrum | 2,200 | The five colors of the run | Goes through the five colors, 2.5 s each |

- **Trying on is free.** What you choose is on the rider at once. Leaving without buying puts your own things back on.
- **One big button** says what happens: Buy with the price, Equip, or Equipped. Buying also puts it on.
- **Not enough coins:** the button is gray, a line says how many coins are missing, and a gold bar shows how far you are. Pressing it shakes the button and the wallet and gives two dull knocks. Nothing else happens.
- **Preview:** the camera of the start screen glides to the rider in 0.7 s and fits them into the part of the screen that the panel leaves free, at any window size. Suits are seen from the front, boards from above. The rider turns slowly and can be turned with a finger or the mouse. Buying or equipping gives a quick whirl.
- **Reduced motion:** the camera jumps, and the rider only turns when you turn them.
- **The start button** to the Locker shows the wallet.

## Missions

Three are active at a time, from a list of 28. Each pays 100 to 250 coins. The list is in `src/goals.js`.

| Level | Mission | Coins |
|---|---|---|
| 1 | Collect 25 coins in one run | 100 |
| 1 | 4 near misses in one run | 100 |
| 1 | Land 2 spins in one run | 100 |
| 1 | Land 4 jumps in one run | 100 |
| 1 | Reach the ice cave | 100 |
| 1 | Reach 30 m/s | 100 |
| 1 | Collect 120 coins in total | 150 |
| 1 | Land 12 spins in total | 150 |
| 2 | 4 near misses in the lava field, or in the forest | 150 each |
| 2 | 4 near misses in the harbor | 200 |
| 2 | 40 near misses in total | 200 |
| 2 | Land 3 spins in the cave | 150 |
| 2 | Collect 10 coins in the cave | 150 |
| 2 | Collect 60 coins in one run | 150 |
| 2 | Cross the forest without a hit | 150 |
| 2 | Reach the ship's bridge | 200 |
| 2 | Reach 36 m/s | 150 |
| 2 | Ride 10 s faster than 32 m/s | 150 |
| 2 | 8 double scores in one run | 150 |
| 3 | 15 near misses in one run | 200 |
| 3 | 4 near misses on the ship | 250 |
| 3 | Land 10 spins in one run | 200 |
| 3 | Collect 90 coins in one run | 250 |
| 3 | Reach the harbor without a hit | 200 |
| 3 | Reach the bridge without a hit | 250 |
| 3 | Avalanche under 25 m for 6 s | 250 |
| 3 | Score 15,000 in one run | 200 |

- **First three:** 25 coins, 4 near misses and 2 spins. Every new player gets them.
- **Harder with time:** the first two new missions come from level 1. From 3 finished missions on, levels 1 and 2. From 8 on, levels 2 and 3.
- **Variety:** the three missions are of different kinds whenever the list allows it, and the last 10 finished ones do not come back.
- **When it counts:** a finished mission pays at once, also if the avalanche gets you later. Its replacement is chosen at that moment but counts from the next run or the next lap.
- **Laps belong to one run:** what you did in lap 1 still counts in lap 2. Only "without a hit" looks at each lap by itself.
- **In one run or in total:** most missions start from zero in every run. The ones "in total" add up over several runs, also after Restart, Main menu or being buried.
- **What counts:** a jump is at least 0.6 s in the air with a clean landing. The seconds over 32 m/s and the seconds close to the avalanche do not have to be in one piece. A double score is one that got the ×2 combo.
- **Zones:** something belongs to the zone you are in when it happens. The border is the middle of the 80 m fade.
- **Toast:** slides in from the left for 3 s with the mission and its coins, three bells and a short buzz. Two finished at once take turns. With reduced motion it only fades.
- **Not in** the practice ride. Test rides with `?zone` or `?speed` save nothing.
- **Two tabs:** a mission finished in both pays once.

## Daily run

Bombs and coins come from the date, so the layout is the same all day for everyone. A new one starts at midnight, by the clock of the device.

- **Coins:** as many as on a normal run in every zone, in groups of the same size. The order, the places and the shape of the lines change. Seven arcs, each on one steady slope so that a jump still fits. Every coin keeps 2 m from the edge of the track.
- **Bombs:** the places are fixed, about 31 in the first lap, at least 24 m apart. 7 of 10 fall within 4.2 m of the line along the coins, the others anywhere near the middle. Each one is thrown so that it lands just before you get there, however fast you ride. Bombs 3, 8, 13, 18, 23 and 28 carry coins, as always.
- **Best today:** separate from the best score, and gone at midnight. A daily run never changes the best score.
- **Streak:** the days in a row with a daily run. A day counts when its run has ended, at the bridge or under the snow, with any score. Missing a day starts again at 1. Flying west, where it is still the day before, breaks nothing.
- **Midnight during a run:** the run and its laps belong to the day they started on.
- **The same:** coins, missions, points, avalanche and laps work as on a normal run. Try again and Restart stay in the daily run, Main menu leaves it.
- **First time on a phone:** the practice ride comes first, then the daily run.
- **Same again:** the forest, the ground and the shape of the track never change. Sparks, snow, sound and the choice of new missions are still random, and do not touch the layout.

## Laps

After the bridge, **Next lap** starts at the crater again, on the same mountain.

| Lap | Avalanche, share of tucking speed | Bombs |
|---|---|---|
| 1 | 90% | As many as now, about 28 |
| 2 | 94% | 1.25 times as often |
| 3 | 98% | 1.5 times |
| 4 | 102% | 1.75 times |
| Each one more | 4 points more | 0.25 more |

- **What goes on:** score, coins picked up, statistics and missions. The avalanche starts 110 m back again, all coins are back, and a combo does not last over the break.
- **From lap 4 on** the avalanche is faster than tucking alone. Only jumping into spins, and on a phone tuck swipes, is faster than that.
- **Starting over:** the round arrow next to Next lap, R, or Restart in Pause. That is always lap 1.
- **Measured** with simulated riders, 10 each per lap. Always tucking and dodging everything: through laps 1 to 3, mostly through lap 4, never through lap 5. Tucking two thirds of the time: caught in lap 3. Never dodging: mostly through lap 1, rarely through lap 2. Spinning without a break, the fastest way to ride: through lap 5, never through lap 8. So every run ends.

## Digging out

After "Buried", the screen **Dig out?** can let the run go on, before the result.

- **What happens:** you stand where the snow caught you, with the avalanche 110 m back. 3, 2, 1, GO, as at the start. Score, coins, missions, statistics and lap go on. The combo is over, and the rocks on the track are gone.
- **Price:** 200 coins, or one ad where there are ads.
- **Once per run,** all laps together.
- **Offered only** past the lava field (from lap 2 on, everywhere), not in two runs in a row, and only with 200 coins or an ad at hand. Otherwise the result comes at once. A run that was restarted counts as a run, the start screen does not.
- **All the buttons are the same** in size, type and color, and all are there at once: Continue, Watch an ad (only where there is one) and End run. Nothing counts down.
- **No accidents:** no button is chosen at first, so somebody still pressing Space neither pays nor leaves. C continues, Esc ends the run, R restarts.
- **The score counts when the run is over.** Only if the page closes on this screen is it written down early.
- **First bomb** 100 updates after GO, as at the start. In the daily run the same bombs fall again, except those in the first 72 m.
- **Measured** in all zones: tucking from GO on, the avalanche never comes closer than 93 m. Only cruising, it is 44 to 71 m behind after 20 s.

## Ads

Only the Android app has them, and for now only Google's test ads. `src/ads.js` is the one door for them, and the game knows nothing else about ads:

| Question | Answer without a provider |
|---|---|
| `available(kind)` | `false`, so no button for an ad is ever shown |
| `rewarded()` | `false`. True only if an ad was watched to its end |
| `between(next)` | Does what the player asked for, at once |

- **During an ad** the game stands still, takes no input, and waits behind a dark screen. Sound stops when the ad appears and comes back when it is over. The player's own mute stays as it was.
- **When something goes wrong** there is no reward, and the game goes on: an error, a skipped ad, one that does not appear within 15 s, or one that is not over after 150 s. That last limit waits as long as an ad covers the whole screen. A reward that was already earned counts in any case.
- **Two kinds, no banners.** One to watch for digging out, which the player chooses. One between two runs, which comes by itself.
- **An ad between two runs** comes only when the player leaves the result screen with a button or a key:

| Rule | Number |
|---|---|
| First runs after opening the game without one | 2 |
| At most one in so many runs | 3, so after run 3, 6, 9 |
| After a run with an ad for digging out | None. It comes after the next run |
| With Android's back button, in a pause, when leaving the game | None |
| Not loaded in time | None, and nobody waits. The next result screen tries again |

- **Consent first:** each time the app opens it asks Google whether the law where the player is wants consent. If so, the game asks for Google's form, but only on the start or result screen, never in a ride or a pause. Should it arrive late, after the player has already started, the ride pauses. Nothing of the ads starts before the answer, and a no is final until the player changes it.
- **Ad choices** in Settings, next to Done, opens that form again. It is only there when Google says the player has this right.
- **Loading:** one ad of each kind waits ready. One that did not load is tried again after 10 s, 1 minute and then every 5 minutes. After 55 minutes a waiting ad is replaced, because Google drops it after an hour. Without a connection there are no ads, and the game plays as always.
- **Content:** ads for a general audience or with parental guidance at most (Google's rating PG).

## Screens

- **Tutorial (phone, first play):** a practice ride without bombs or avalanche. Three steps: steer, jump and spin, tuck. Each waits until you have done it, and Skip ends it. It shows once per browser.
- **Pause:** Resume, Restart, Settings and Main menu. Going on counts 3, 2, 1 first. On a phone it also shows the three missions and how far this run got, and the last three buttons have a sign above the word. The run pauses by itself when the page is hidden, when a phone is turned, on a computer when another window or tab comes to the front, and when the game or the page around it leaves full screen. A key held down during the pause counts as soon as the run goes on, and a half-made jump is dropped.
- **Buttons in the run:** pause, restart and mute sit bottom right on a computer. A phone shows only pause, top right.
- **Settings:** two switches, Music and Sound, and Graphics: Auto, Low or High. On a phone also Tilt or Touch, tilt sensitivity with a live meter, and Recalibrate. Without tilt, the calibration makes way for the reason. In the CrazyGames version, a phone that gets no tilt shows only audio and graphics, larger and over the mountain. On a phone every row has its name on the left and the control on the right. It opens with the gear next to the speaker on the start and result screens, and with a button in Pause. Switching Music on plays four notes, switching Sound on plays a coin. The speaker button stays the switch for everything, and turning on one of the two also ends the mute. Esc closes it.
- **Loading:** the side view of the mountain at dusk. The rider goes down the five-color line as the files arrive, with the real percentage.
- **Cannot start:** a plain message and a Reload button when WebGL 2 is missing or a file did not load. In the app it speaks about the phone and the Play Store, not about browsers.
- **Start:** the title rides down a five-color slope over the live game, with the rider at the crater and the bay below. The three missions stand above the buttons as slanted strips that fill with teal as you get further. Play starts the countdown. Daily run says "New today" or today's best, and shows the streak next to a flame, which is only an outline until you have ridden today. Locker shows the coins you have. On a tall screen Play has the full width, with Daily run and Locker below it, and the camera keeps the rider in the middle of what the title and the missions leave free.
- **Locker:** the name and the wallet, a switch for suits and boards, a row of slanted samples with their prices, and one big button. The panel is on the left of a wide screen and at the bottom of a tall one.
- **During the ride, on a phone:** all numbers are at the top, in the first 171 px at 390x844 instead of 215. Score, combo and coins are in one row with pause, the line of the run is below them, and in the corners its slope leaves free stand the zone and the speed. The combo shows only while it counts.
- **During the ride:** a small slanted tag next to the name of the zone says "Daily" or the lap, yellow in the daily run and white otherwise. A normal first lap has none.
- **The result comes alive:** in 0.9 s the score counts up while the line is drawn from the crater to where the run ended. A new best score gets a yellow flag that lands on it. With reduced motion everything is there at once.
- **Game over:** score, best score, top speed, near misses, tricks, hits and the coins going into the wallet, with Try again and Main menu buttons. At the bridge the big button is Next lap, and a round arrow starts over. After a daily run it shows today's best and the streak. The missions show how far this run got. A finished one has a tick and its reward, and after 3.2 s the new one slides into its place. They stand right of the coins on a wide screen and below them on a tall one.
- **Dig out?:** seen from under the snow: the surface is at the top, two beams of light come down from it, and it gets dark below. The slope shows where you are, and the snow on it slides 110 m back. The buttons are where the thumb is on a tall phone, and next to the text on one held sideways.
- **Small screens:** the line under the title is left out on phones and under 560 px of height. The drawing of the slope on the result screen is left out on phones held sideways, on wide windows under 590 px, and wherever the rest would not fit with it. On phones, Settings explain steering only when there is no tilt, and say why. Wide screens under 620 px leave out the text next to Daily run, and the streak is left out of results under 340 px high. On a computer, the key hints under the board are one row: they leave out pause and restart up to 1240 px of width, because their buttons are next to it, and the brake up to 960 px.
- **Sizes:** everything fits without scrolling from 320x568 and 568x320 up to tablets, among them 800x450, 844x390, 1080x607, 360x640, 375x667 and 390x844, with the smallest text at 13 px. It also fits with a notch of up to 59 px at the top or 48 px at the side, and no button or text lies under one. Phones and tablets on their side have the score, the line and the coins in one row at the top, with the speed under the score.

## Controls

| Action | Keyboard | Phone (portrait, one hand) |
|---|---|---|
| Steer | A/D or left/right | Tilt the phone, or drag in Touch mode |
| Tuck | Hold W or up | Swipe down: 1 second |
| Brake | S or down | None |
| Jump | Hold Space, then release | Swipe up |
| Spin 360 (0.7 s) | Shift, in the air or from the snow | Swipe left or right in the air |
| Grab (not built) | Hold Space in the air | To be decided |
| Pause and go on | P or Esc, or the pause button. P always works. Esc may leave full screen first, and that pauses too | Pause button |
| Restart | R, or the restart button | Pause, then Restart |
| Daily run | D, or its button on the start screen | Its button on the start screen |
| Next lap, or try again | Space or Enter on the result screen. R starts over from lap 1 | Buttons on the result screen |
| Dig out after being buried | C continues, Esc ends the run | Buttons |
| Main menu | In Pause and on the result screen | In Pause and on the result screen |
| One step back (Android app) | | Android's back button or gesture |
| All sound on or off | M, or the speaker button | Speaker button, in the menus and in Pause |
| Music or sounds alone, and the graphics | Settings: the gear, or its button in Pause | The same |
| Locker | L, or its button on the start screen. Left and right choose, up and down switch between suits and boards, Enter or Space buys or equips, Esc goes back | Tap. Drag the rider to turn them |

### Other keyboards

- **Steering goes by the place of a key, shortcuts by its letter.** On a French keyboard you steer with Q and D and tuck with Z, and M still mutes, wherever it is.
- The hints show the letters of your keyboard: at once in Chrome and Edge, if the page around the game allows it, and otherwise from the first key you press.
- A keyboard without Latin letters goes by the place for both.

### Phone rules

- **Tilt is a direction:** a level phone rides straight down, a tilt rides to that side. Nothing happens under 2°, and 20° is full steering (34° to the side). The setting has five steps, from 33° to 12.5° for full steering.
- **Calibration:** the way you hold the phone when the countdown ends is "level". Going on after a pause sets it again, and so does Recalibrate.
- **Swipes:** count after 30 px, without lifting the finger. One stroke can hold two swipes: up, then sideways. A thumb sliding back to where it started does nothing.
- **Tuck swipe:** adds an extra push, so 1 second is worth it. Speed never passes 38 m/s. About one tuck every 7 seconds outruns the avalanche.
- **Late spins:** a sideways swipe late in the jump spins faster, down to 0.32 s, so it can still finish before the landing.
- **Motion access:** an iPhone asks for it from the Play tap. Without access or without a sensor, the game switches to dragging and says so.
- **Tilt that stops:** after 4 s of riding without any data, dragging takes over and a message says so. The choice stays Tilt, and the next Play tries it again.
- **In a frame on another page:** browsers only pass the tilt on when that page allows it. If not, the game never asks for it, starts with dragging and says so. Settings give the reason.
- **Camera:** in portrait it stands up to 8 m back and 6.2 m up, and turns half as far as the rider, so every bomb mark is in the picture from its first moment.

## Scoring

- **Near miss, 50:** pass within 1.5 m of a hazard without touching it.
- **Jump, 100:** stay in the air for at least 0.6 s and land cleanly.
- **Trick, 300:** land a full 360° spin or a grab held for 0.5 s. This adds to the jump points.
- **Combo, ×2:** any score within 3 s of the last one is doubled. It stays at ×2 and never stacks higher.
- **Hit:** ends the combo and loses any points from the current jump.

## Technical rules

- Built with Vite, with Three.js from npm. `npm run dev` starts it and `npm run build` makes the version to publish.
- **Storage:** the best score, the coins, what you own and wear, the three missions with their progress, the last 10 finished ones and how many were finished, the day of the last daily run with its best score and the streak, steering choice, tilt sensitivity, mute, the Music and Sound switches, the Graphics choice and "tutorial done" are kept in localStorage under `ashfall-run`. Every access is in a try/catch: if storage is blocked, the game works and simply forgets. Looks are saved by a fixed id, like `magma`, that must never change. A saved look that you do not own is ignored. Missions have fixed ids too. Unknown or double ones are dropped, progress that cannot be right starts at zero, and the list is filled up to three. Days are stored as a whole number, the days since 1970 by the local calendar. A day, best or streak that cannot be right counts as never ridden.
- **Chance:** `src/course.js` decides where bombs and daily coins go, with its own generator (Mulberry32). Its seed is the day and the lap, or a random number on a normal run. Sparks, snow and sound keep `Math.random()`, so how much is drawn never changes the game.
- **Publishing:** Netlify builds `dist`. Game files live in `src/assets`, so the build puts a fingerprint in each name and browsers can keep them for a year. Files in `public` keep their names and are always checked for a newer version.
- **Download:** under 20 MB for a first visit (3.7 MB today). Models use meshopt compression and WebP textures. Vertex positions stay unrounded, because the code reads them in meters.
- Downloaded assets are CC0 only and listed in CREDITS.md. Everything else is built in code.
- Game rules and physics run at a fixed 60 updates a second and never depend on the graphics.
- **Sound:** made with the Web Audio API in `src/sound.js`, without audio files. Short sounds are worked out once while the game loads. Everything runs through a limiter and a soft ceiling, so it cannot distort.
- **Music:** `src/music.js`. 12 instruments and 10 chords are worked out once after loading, hall included (11 MB of memory). During a run a small player only strikes them, 0.2 s ahead of time, so a late picture never makes the beat stumble. It does nothing while the music is off.
- **Digging out:** `src/revive.js` is the screen and its rules, `digOut()` in `src/game.js` puts the rider back. `putRider()` is shared with the start of a run.
- Target 60 fps on a mid-range phone.
- Nothing is created during a run. Trees, particles, bombs, coins, popups and 72 track chunks are fixed pools that get reused.
- **Looks** are numbers in `src/looks.js`: colors and a pattern, painted per pixel by the shaders in `src/figure.js`. There are no extra models, pictures or draw calls, and a change of look compiles nothing.
- Coins cost two draw calls, and one more where the ship's deck mirrors them. They spin, appear and fly to the rider in the shader.
- Shadows fade out between 50 and 60 m. Trees past 150 m use a simple 20-triangle shape. Pixel ratio is at most 2, and the 3D picture at most 3.2 million pixels. The HUD and menus are always fully sharp.
- **Lighter picture on phones and tablets:** pixel ratio at most 1.5, a quarter of the shadow pixels, glow blurred at quarter size, half the smoke, sparks, snow and dust, and simple trees from 95 m.
- The screen stays awake during a run, where the page around the game allows it. In menus and in a pause it may go dark.
- **Graphics** (`src/graphics.js`): everything that can be drawn with less listens to one setting, so a change works in the middle of a run. No shader is compiled for it, and the rules of the game never change.

| | High, and Auto at first | Low |
|---|---|---|
| Pixel ratio, at most | 2, phones 1.5 | 1.25, and then 80% of it |
| Shadow pixels | 2048x1280, phones 1024x640 | Half along each side |
| Snow, sparks, dust, smoke and mist | All, phones half | Half of that, the cloud of the avalanche 60% |
| Full trees up to | 150 m, phones 95 m | 80 m, phones 60 m |
| Shadows of trees up to | 100 m, phones 70 m | 60 m, phones 45 m |
| Glow | Blurred at half size, phones a quarter | A quarter |
| Edge smoothing | 4 samples, 2 on sharp screens | 2 samples |
| Mirror on the deck | 40% size, phones 30% | 30% |

- **Auto** looks every 3 seconds of riding. Under 40 fps in two looks in a row it takes everything from Low. Still under 40, it goes down to 60% of the pixels along each side. It stays lowered until the page is loaded again or the setting is changed, so the picture does not jump back and forth.
- **A device that saves battery** draws 30 fps whatever it is given. If it ran at 28 to 31.5 fps before the lower steps and still does after them, they did not help. Then Auto gives the full effects back, with 85% of the pixels, and stops trying.
- **The first stage of Auto** only changes the number of pixels, by 15% at a time. Computers do it between runs, when more than 1 in 50 frames came late. Phones also do it during a run, when more than 1 in 10 did.
- **High** is never lowered, also when it gets slow.
- **Measured** on the development Mac, in the forest. Low takes 1.4 ms a picture instead of 2.1 at phone size, and 2.6 to 3.0 ms instead of 4.3 to 4.8 at 1440x810. The game's own code is under 1 ms of that. With the processor slowed down about 15 times (a fixed calculation took 92 ms instead of 6), High and Low both hold 60 fps. So a slow phone will be limited by its graphics chip, and only a real phone can show that. Auto was tested with pictures held back to about 20 and 30 fps.
- **In a frame:** the game asks for tilt and for a screen that stays awake only where the page around it allows that, so it logs no errors. Play gives the game the keyboard, and arrows, Space and the wheel never scroll the page around it.
- The bloom works at half size. Edge smoothing uses 2 samples on sharp screens and 4 on others.
- The deck's mirror picture is only drawn near the ship.

### One game, several versions

One constant, `__TARGET__`, is fixed while building. `src/build.js` turns it into names, and whatever does not belong to a version is left out of its files.

| | Website | CrazyGames | Android app |
|---|---|---|---|
| Command | `npm run build` | `npm run build:crazygames` | `npm run build:android` |
| Folder | `dist` | `dist-crazygames`, 15 files, 4.5 MB | `dist-android`, 16 files, 4.5 MB, copied into `android/` |
| First steering on a phone | Tilt, after the iPhone asks for motion access | Dragging, so one tap starts the ride | Tilt |
| Tilt in Settings | Always | Only where the page passes it on | Always |
| Button for an ad | Hidden until there is a provider | Not in the page | When an ad is ready |
| Ads | None | None | Google's test ads. The real ones only with `npm run release:android` |
| `?zone`, `?speed`, `?debug`, `?test` | Work. Such rides save nothing | Left out | Left out |
| Share pictures, icons, manifest | Yes | Left out | Left out. The app has its own icon |
| Right click | The browser's menu | Nothing | The browser's menu |

- **Tests** of a store version set `ASHFALL_TEST=1` while building. It puts the test hook back and must never be published.
- **Covers and videos** for CrazyGames are in `store/crazygames`, with the texts and the checklist. The covers are one moment of the real game with the camera in front of the rider, and the title as on the start screen. The videos are scripted rides at real speed, 60 pictures a second, without sound. They are not in git because of their size.

### The Android app

The same game in a frame made by Capacitor 9, in the folder `android`. Only this version contains `src/app.js` (going to the background, the screen that stays on) and `src/admob.js` (Google's ads), and only here `src/back.js` listens to the back button.

| | |
|---|---|
| App ID | `com.rukidiaz.ashfallrun`. It can never change after the first publication |
| Made for | Android 17 (API 37) |
| Runs on | Android 8 (API 26) and newer, with OpenGL ES 3 |
| Permissions | Internet and vibration. Google's ad library adds its own, for example for the advertising ID |

- **Full screen:** the bars of Android are hidden. A swipe from the edge shows them for a moment. The picture goes behind the notch, buttons and text stay clear of it.
- **Back button, one step at a time:**

| Where | What it does |
|---|---|
| Ride, practice ride, countdown | Pauses |
| Pause | Goes on, with the 3, 2, 1 |
| Settings, Locker | Closes it |
| Dig out? | Ends the run and shows the result |
| Result | To the start screen, without an ad |
| Ad, or the snow coming over you | Nothing |
| Start screen, loading screen, error screen | Leaves the game |

- **Going to the background** pauses a ride and stops the sound. Coming back shows the pause screen. Anything of Android on top of the game pauses it too, like the notifications or Google's form.
- **The screen stays on** during a ride, and may go dark in every menu and in a pause.
- **Icon:** the one of the website in two layers, so Android can cut it into any shape, and a version in one color for themed icons. While the app opens, its slope and rider stand on plum.
- **Ad IDs** come from one place. Google's test IDs are in `vite.config.js`. The real ones are in `admob.properties`, which is never committed. The build stops when that file is missing, is not complete, or holds test IDs. Gradle reads the app ID out of the finished game, so the app and its ads always belong together.
- **Signing:** the key and its password belong to the owner alone. `.gitignore` keeps keys out of git.
- **Backup:** Android may copy the saved game to the player's next phone.

## Build order

1. **Page and scene:** add the camera, light, fog and game loop. *Done when a colored slope renders on desktop and phone.*
2. **Track:** generate all five zones from one data table of length, slope and colors. *Done when a camera flies the full 2,190 m.*
3. **Rider and speed:** add steering, tuck, brake and the follow camera. *Done when a cruise run takes about 90 s.*
4. **Jumps and tricks:** add airtime, spins, grabs, landings and the five trick spots. *Done when every spot can be landed.*
5. **Hazards and crashes:** add the five hazards, collision, near-miss checks and recovery. *Done when each hazard can be avoided at top speed.*
6. **Score, screens and touch:** add points, combo, clock, start and end screens, and phone controls. *Done when a full run works on a phone.*
7. **Sound and polish:** add generated audio, ash particles, screen shake and the slow-motion finale, then tune. *Done when it holds 60 fps on the test phone.*

## Roadmap

The goal is to publish on CrazyGames and Google Play and earn from ads. One step at a time, each with its own commit. Planned on 1 January 2027.

| Step | What | Numbers | State |
|---|---|---|---|
| 0 | Baseline and this plan | | Done |
| 1 | Gold coins in lines and arcs, pickup sound and burst, count on the HUD, saved wallet | About 150 on a full run | Done |
| 2 | Locker with a live 3D preview: suits and boards as colors and patterns | Suits 0, 300, 600, 1000, 1500, 2500. Boards 0, 400, 800, 1400, 2200 | Done |
| 3 | Missions on the start and result screens, with a toast during the run | 3 active, pool of 28, 100 to 250 coins each | Done |
| 4 | Daily run with its own best and a day streak. Next lap after the bridge | One seed per local date. Each lap: avalanche 4 points faster, bombs 0.25 times more | Done |
| 5 | Music made in code that follows the avalanche and the zone | 120 beats a minute, 6 moods, 4 levels. Separate Music and Sound switches | Done |
| 6 | Continue after being buried, and one ad interface in `src/ads.js` with no ads behind it | 200 coins, once per run, avalanche 110 m back | Done |
| 7 | Small landscape screens, iframes, Graphics setting | 800x450, 1080x607, 360x640, 390x844. Smallest text 13 px. Drag after 4 s without tilt. Auto lowers under 40 fps | Done |
| 8 | CrazyGames Basic Launch package, without ads or SDK | `npm run build:crazygames`. 4.5 MB, one tap to the ride, 3 covers, 2 videos of 19 s | Done |
| 9 | Android app with Capacitor 9 and AdMob test ads | Target API 37, Android 8 and newer. An ad between runs at most every third run, never in the first two | Written and tested in a browser. Not yet built or run on a phone |
| 9b | Phone screens made anew, asked for by the owner before step 10 | Own typeface of 2 x 7 KB, one size unit, 11 phone and tablet sizes without anything cut off | Done |
| 10 | Play Store kit: privacy page, app-ads.txt, pictures, texts, checklist | Target age 13+ | |
| 11 | CrazyGames SDK and ads, only after an invitation | | |

### Rules for every step

- New features go in new modules in `src/`. `game.js` only wires them in, with hooks like the ones `phone.js` gets.
- New screens use the same type, slanted buttons, zone colors and motion as the old ones.
- Keyboard, touch and tilt keep working, and so does reduced motion.
- Old saved data still loads. Every new field is checked in `store.js`.
- Assets are CC0 or made in code. No real brands. First download under 20 MB.
- Ads never block the game: no dead ad buttons, no reward without a finished ad, no freeze on an error.
- Outside APIs are written from their current documentation, read at that step.
- Tested at 390x844, 800x450 and desktop, with `npm run build`, before each commit.

### Where the plan and the code disagree

| Plan | Code today | How to handle it |
|---|---|---|
| Coins near cracks and over kickers (step 1) | Neither exists. Cracks are only painted on the ground | Coins lead to what exists: arcs that need a jump, track edges, and the rim of bomb marks. Bumps were on this list too, but measuring showed that none of them lifts the rider off, even at full speed. Real kickers and cracks would be a step of their own |
| Coins close to bomb marks (step 1) | Bombs are aimed at the rider about 2.5 s ahead, so their place is not known in advance | Done: six marks get three coins on their near-miss ring when they appear. All other coins have fixed places |
| "5 near misses in the ice cave" (step 3) | No bombs fall in the cave | Done: near-miss missions use the other four zones. Cave missions use coins and spins |
| A faster avalanche makes laps harder (step 4) | A simulated rider who jumps and spins without a break holds 38 m/s in every zone, scores about 41,800 and ends 459 m ahead of the avalanche. A careful one scores about 2,700 | Done: with 4 points more in every lap it catches that rider in lap 6 to 8 |
| The same hazards all day (step 4) | Bombs follow the rider, and `any()` feeds hazards and spray from one `Math.random()` | Done: in the daily run, bombs fall at places set by the seed, and all hazards have their own generator. Normal runs keep aimed bombs. Bombs that fall where the coins lead are still a reason to steer: a rider who follows the coins and never dodges gets 10 hits, 12 on a normal run |
| Lap 2 and later (step 4) | Reaching the bridge ends the run, and `reset()` clears the score | Done: a next lap keeps score, coins and statistics. Best score stays one number and includes laps |
| Music and Sound switches, Graphics (steps 5 and 7) | Settings is only for phones. There is one `muted` value | Done for step 5: Settings opens on computers too, without the steering part. `muted` stays the speaker button for everything; `music` and `sfx` are new and start switched on. Graphics came in step 7, as `graphics` |
| Auto graphics under 40 fps (step 7) | The picture already gets softer when 1 in 50 frames is late. Particle counts are fixed when the page loads | Done: the first stage stayed. A second one under 40 fps takes the Low setting. Low and High turn Auto off |
| Switch to drag without tilt data (step 7) | Works when you press Play, also in an iframe. Not when tilt stops during a run. Blocked wake lock and sensors log errors in an iframe | Done: 4 s without data switches to dragging, and a feature is asked for only where the page allows it |
| Ride in one tap (step 8) | The first Play on a phone asks for motion access on an iPhone, then starts the practice ride | Done: the CrazyGames build starts with dragging, and asks for tilt only in Settings |
| Target API 36, and the Capacitor 8 docs (step 9) | Capacitor 9 is out. It is made for API 37 and Android 8 or newer, and care for version 8 ends on 30 May 2027 | Done with version 9, agreed with the owner |
| The screen stays on only during a ride (step 9) | Opening the start screen counted as a ride for a moment, so phones kept the screen on there too | Done: fixed for all versions |
| No links or leftovers (step 8) | `?zone`, `?speed`, `?debug` and `?test` work on the public site | From step 1, runs started with `?zone` or `?speed` save nothing. Done: store builds leave all four out |

### Decisions

- **The typeface is cut from a CC0 one,** not licensed. A finished condensed type under the Open Font License would have been nearly as good, but everything else in the game is CC0 or made in code, and it stays that way.
- **Missions are in Pause on phones,** because nobody remembers three goals, and the middle of that screen was empty.
- **No outlines around buttons any more.** When everything has a frame, nothing stands out.
- **Coins are safe:** a coin counts as soon as it is picked up, also after Restart, Main menu or being buried. The practice ride has none.
- **Prices:** everything in the Locker costs 10,700 coins. With every coin that is 71 full runs. A simulated rider who aims for every coin gets 104 to 123 a run (about 95 runs), one who only tucks and never steers gets 11. Missions pay 166 coins on average, so one finished mission is worth more than the track gives on a good run.
- **Missions start small:** the first three ask for things that every run offers from the lava field on.
- **A new mission waits for the next run**, so what already happened in this run cannot finish it at once.
- **Locker preview:** the start screen's own 3D picture with the camera moved closer. A second 3D picture would cost too much on phones.
- **Looks change nothing else:** no speed, no points, no extra coins. So nobody has to buy anything to do well.
- **The daily best is separate**, because a good layout would otherwise hold the best score for good. Old saved best scores stay as they are.
- **Everyone can keep a streak:** it asks for a ride, not for a result.
- **Laps come one at a time** and only after the bridge, so the first run stays as easy as it was.
- **The streak pays nothing** for now. Coins for it would be a decision of their own.
- **Music is struck note by note**, not played as finished loops. So it can change with the avalanche inside a bar, and it needs less memory than four layers for six moods.
- **The music is quieter than the signals:** a bomb, a near miss and the roar of the avalanche tell you something, so they stay on top.
- **Digging out comes before the result,** not as a button on it. So a score is written down, and a daily run counted, only once.
- **200 coins** is a little less than two careful runs bring, and one to two missions.
- **"Not in two runs in a row"** counts from the run it was offered in, taken or not. So it stays something special.
- **Auto never goes back up** during a visit. A picture that keeps changing is worse than one that stays a little softer.
- **Dragging because of a missing tilt is not saved** as your choice, so tilt is back on a page that allows it.
- **CrazyGames players on a phone start with dragging.** Its pages keep the tilt to themselves today, and a question about motion would be a second tap. If nothing passes the tilt on, Settings shows only audio and graphics.
- **No SDK in the first CrazyGames version.** It is optional there, and nothing in the game needs it yet.
- **The first two runs are free of ads each time the app is opened,** not only once after installing. And the count starts again then, so nobody meets an ad right after coming back.
- **The back button never brings an ad.** Whoever presses it wants to get out, and an ad there would feel like a trap.
- **The button for ad choices is hidden where no law asks for it,** so most players see the same Settings as on the website.
- **The app's own Android code is one small class,** for full screen and for noticing that something lies on top. Everything else is in the game, where it can be tested in a browser.
- **Continue and laps** also work in the daily run. Nothing is compared with other players.

### Baseline, 1 January 2027

- Build: no errors, 4.5 MB in `dist`. First visit downloads 3.66 MB.
- Every screen works at 390x844, 800x450 and 1440x810, without console errors. The smallest text is 16 px.
- 60 fps on the development Mac, also with the processor slowed down 4 times. This says little about real phones.
- At 800x450 with a keyboard, the key hints wrap to three rows and cover the board's path. The longest points label also runs off the right edge there. Both are fixed since step 7.

# Ashfall Run on CrazyGames: Basic Launch

Everything for the submission form at [developer.crazygames.com](https://developer.crazygames.com). The rules were read on 1 January 2027 at [docs.crazygames.com](https://docs.crazygames.com/requirements/intro/).

## Files to upload

| What | File |
|---|---|
| The game | `npm run build:crazygames`, then everything inside `dist-crazygames` |
| Landscape cover, 1920x1080 | `cover-landscape-1920x1080.png` |
| Portrait cover, 800x1200 | `cover-portrait-800x1200.png` |
| Square cover, 800x800 | `cover-square-800x800.png` |
| Landscape video, 1920x1080, 19 s, 38 MB | `preview-landscape-1920x1080.mp4` |
| Portrait video, 1080x1620, 19 s, 36 MB | `preview-portrait-1080x1620.mp4` |

If the form wants one zip file:

```sh
npm run build:crazygames
cd dist-crazygames && zip -r ../dist-crazygames.zip . && cd ..
```

## Texts

**Title**

Ashfall Run

**Description**

Ride a snowboard from the crater of a volcano down to the sea, with an avalanche right behind you. Cruising is too slow, so tuck to get away from it. Watch the glowing marks: that is where the next lava bomb lands.

The mountain has five zones: a lava field, a dead forest, an ice cave, a harbor village and the deck of a ship. Reach the ship's bridge and you can go on with another lap, with a faster avalanche and more bombs.

- Jump, spin and pass close to the bombs for points. Do it again within 3 seconds and it counts double.
- Collect coins and spend them in the Locker on new suits and boards. They change your look, not your speed.
- Finish missions for extra coins. There are always three.
- Ride the daily run: the same mountain for everyone, new every day.

**Controls on a computer**

- A and D, or left and right: steer
- W or up: hold to tuck and go faster
- S or down: brake
- Space: hold to crouch, let go to jump
- Shift: spin in the air
- P: pause
- R: restart
- M: sound on or off

**Controls on a phone or tablet**

- Drag left or right: steer
- Swipe down: tuck and go faster
- Swipe up: jump
- Swipe left or right in the air: spin

**Settings of the game, if the form asks**

| Question | Answer |
|---|---|
| Devices | Computer, phone and tablet |
| Orientation | Both, portrait and landscape |
| Language | English |
| Players | One |
| Online features, accounts, purchases, ads | None |
| Progress | Saved in the browser |
| Personal data | None is collected or sent |
| Engine | HTML5 (Three.js) |

## Checklist

**Pass** means tested with the finished package on 2 January 2027, in Chromium on a Mac. **Untested** means it needs a real device or the CrazyGames site.

### Technical

| Requirement | Result | How |
|---|---|---|
| Total size at most 50 MB without the SDK, 20 MB for the phone homepage | Pass | 4.5 MB |
| At most 1,500 files | Pass | 15 files |
| Only relative paths | Pass | No absolute address in the page, the styles or the code |
| Playable within 20 s | Pass | 1.2 s at 100 Mbit/s, 2.7 s at 20, 5.0 s at 9. On 3G at 1.6 Mbit/s it takes 23.5 s |
| Works in Chrome and Edge | Pass | Tested in Chromium, which both are built on. Not in Edge itself |
| Works in Safari | Pass in Safari's engine, real iPhone and iPad untested | Starts, rides and sounds on both screen sizes, no errors |
| Smooth on a Chromebook with 4 GB | Untested | Needs one. Auto graphics lowers the picture under 40 fps |
| Mouse, keyboard and touch | Pass | All three |
| Landscape on a computer | Pass | All sizes below |
| Nothing gets selected or magnified by a long press | Pass | `user-select: none`, and no menu on a long press or right click |
| Sound returns on an iPhone after an interruption | Pass in Safari's engine, real iPhone untested | Comes back with the next tap |
| No touch controls on a laptop with a touch screen | Untested | The game asks for the main pointer of the device, not for touch support. A test browser cannot imitate such a laptop. The keys work either way |
| Edges stay free of notches in the CrazyGames app | Untested | The page keeps clear of the browser's safe areas. In the app, the values come from the SDK, which a Basic Launch does not need |
| Sitelock | Not used | Optional |

### Gameplay

| Requirement | Result | How |
|---|---|---|
| Text of at least 11 px at 800x450 | Pass | The smallest is 13 px |
| Readable at 907x510, 1216x684, 1077x606, 821x462, 1366x768, 1920x1080, 1536x864, 1280x720, 800x450 and 1080x607 | Pass | Start, Settings, Locker, ride, pause and result: nothing cut off, nothing to scroll |
| Same physics at every refresh rate | Pass | The same 12 s of riding at 30 to 240 Hz ends within 0.1 m |
| English | Pass | The only language |
| Clear controls | Pass | Keys are shown on the start screen and during the ride. A phone gets a short practice ride that can be skipped |
| Keys fit the player's keyboard | Pass | French and Dvorak tried. The hints change with it |
| No errors or crashes | Pass | No message in the console |
| Original name and content | Needs your decision | No game with exactly this name found. Several are called "Ashfall" |
| No full screen button of its own | Pass | There is none |
| No links to other games, sites or app stores | Pass | The page has no links, and the game loads nothing from outside |
| PEGI 12 | Pass, by our own judgment | Burning rocks fall from a volcano, and the rider can fall or be covered by snow. No blood, no weapons, no bad language, no gambling. Nobody has rated it officially |
| New players ride after at most one click | Pass | One click or tap, no question before it. Only required for a Full Launch |

### Ads

| Requirement | Result | How |
|---|---|---|
| No ads in a Basic Launch | Pass | No ad code from anyone, no button for an ad |

### Covers and videos

| Requirement | Result | How |
|---|---|---|
| Three covers in the exact sizes, with one look | Pass | The same rider, title and lava in all three |
| No border, icon, logo or text besides the title | Pass | The five-color line is part of the game's title |
| Own pictures, sharp | Pass | Drawn by the game at double size, then scaled down |
| Landscape 16:9 and portrait 2:3 video, 15 to 20 s, at most 50 MB | Pass | 19 s, 38 and 36 MB |
| No sound, black bars, mouse pointer, "Play now" or logos | Pass | Checked in the finished files |
| Real speed | Pass | 60 pictures a second from the game's own 60 updates |
| Starts with the cover | Pass | It stays for two thirds of a second, then the ride fades in |

## Before you send it

1. Try the package in the preview of the Developer Portal, on your computer and on your phone.
2. Look for the tilt there. If the site passes it on, Settings offers it by itself.
3. After the launch, CrazyGames measures for 7 to 21 days. It looks for about 10 minutes of playing time, 10 to 15% of players coming back the next day, and at least 80% who start to play.

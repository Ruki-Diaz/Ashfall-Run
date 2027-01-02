# Ashfall Run

Ride a snowboard from a volcano's crater to the sea while an avalanche comes down behind you. The run is 2,190 m long and crosses a lava field, a dead forest, an ice cave, a harbor village and the deck of a ship. It runs in the browser on computers and phones, and as an Android app.

![A rider in an orange suit on the ship's deck, with the sun low over the bay](screenshots/step8-game.jpg)

## How to play

Reach the ship's bridge before the avalanche reaches you. Cruising is too slow, so tuck to pull away. Lava bombs fall on the track: a glowing mark shows where, one second before they land.

| Action | Keyboard | Phone |
|---|---|---|
| Steer | A and D, or left and right | Tilt the phone, or drag (choose in Settings, the gear on the start screen) |
| Tuck, go faster | Hold W or up | Swipe down |
| Brake | S or down | |
| Jump | Hold Space, then let go | Swipe up |
| Spin | Shift | Swipe left or right in the air |
| Pause and go on | P or Esc, or the pause button. In full screen use P, because Esc may leave it | Pause button |
| Restart | R, or the restart button | Pause, then Restart |
| Daily run | D, or its button on the start screen | Its button on the start screen |
| Next lap | Space, after you reached the bridge | Its button, after you reached the bridge |
| Dig out after being buried | C to continue, Esc to end the run | Buttons |
| Main menu | In Pause and on the result screen | In Pause and on the result screen |
| All sound on or off | M, or the speaker button | Speaker button, in the menus and in Pause |
| Music or sounds alone | Settings, the gear next to the speaker | The same |

**Points:** near miss 50, jump 100, spin 300. Anything you score within 3 seconds of the last points counts double.

**Daily run:** bombs and coins lie at places that change every day at midnight and are the same for everyone. It has its own best score for the day, and a flame counts the days in a row.

**Laps:** after the ship's bridge you can go on with the next lap. Score and coins carry over, the avalanche gets faster and more bombs fall.

**Dig out:** when the avalanche buries you past the lava field, you can sometimes continue from the same place for 200 coins, once per run. The avalanche starts 110 m back again.

**Coins:** up to 150 in a lap. Some hang so high that you have to jump, some lie at the edge of the track, and some appear on the ring of a bomb's mark. You keep every coin you touch, also when the avalanche gets you.

**Locker:** spend coins on five more suits and four more boards, from 300 to 2,500 coins. Open it from the start screen, or press L. You can try everything on for free. They change how you look, not how you ride.

**Missions:** three at a time, for example 25 coins in one run or the harbor without a hit. Each pays 100 to 250 coins as soon as you finish it, and a new one takes its place for the next run or lap. They are on the start and result screens, and on a phone in Pause too.

**Other keyboards:** steering stays at the same place on every keyboard, and the hints show your letters. On a French one that is Q, D and Z.

**Music and sound:** every zone has its own tune, and drums and bass build up as the avalanche comes closer. It starts when you press Play. All of it is made in code with the Web Audio API, so there are no audio files. An iPhone in silent mode may stay quiet.

**Graphics:** in Settings you can choose Auto, Low or High. Auto starts with the full picture and lowers it when the game stays under 40 frames a second. Low is easier on old phones and batteries.

**Android app:** the back button pauses a ride, closes what is open, and leaves the game from the start screen. Where there is an ad ready, you can also watch one to dig yourself out.

**Inside another page:** when the game runs in a frame on another site, that site decides whether it gets the tilt of your phone. If not, you steer by dragging, and the game tells you.

On a phone, use "Add to Home Screen" to play full screen. The best score, daily run, coins, missions, suits, boards, settings and mute are kept in your browser. The website sends nothing anywhere. The Android app shows ads from Google, and asks for consent first where the law wants it.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

Open the address it prints. To try the version that gets published:

```sh
npm run build
npm run preview
```

Tilt steering on a phone needs an address that starts with `https`, so test it on the published site.

## Make the CrazyGames package

```sh
npm run build:crazygames
```

This makes the folder `dist-crazygames`, without ads, links or anything that only the website needs. The texts, the covers and the checklist for the submission are in [store/crazygames](store/crazygames/SUBMISSION.md).

## Make the Android app

The app is the same game with [Capacitor](https://capacitorjs.com) around it, in the folder `android`. You need:

- [Android Studio](https://developer.android.com/studio) 2026.1.4 or newer. It brings its own Java.
- Android 17 (API 37), from **Tools > SDK Manager** in Android Studio.

```sh
npm install
npm run build:android
npx cap open android
```

The second command builds the game and copies it into the app. Run it again after every change. The third opens Android Studio, which loads a few things the first time.

**On your phone:** open **Settings > About phone** and tap the build number seven times. Then turn on **USB debugging** in the developer options, connect the phone, choose it at the top of Android Studio and press Run.

This version shows Google's test ads. They say "Test Ad" and earn nothing. Never tap real ads in your own app, or Google may close your AdMob account.

### Your own ads and the version for Google Play

1. In [AdMob](https://admob.google.com), add the app and make two ad units: **Rewarded** and **Interstitial**. Under **Privacy & messaging**, make the message for European users. Without it, Google shows no form there and sends no ads.
2. Copy `admob.properties.example` to `admob.properties` and fill in your three IDs. This file stays on your computer.
3. Raise `versionCode` in `android/app/build.gradle` by one. Google Play takes every number only once.
4. Run `npm run release:android`. It stops if an ID is missing or is a test ID.
5. In Android Studio, choose **Build > Generate Signed App Bundle or APK > Android App Bundle**. The first time, choose **Create new** and make your key. Keep it outside this folder, and keep a copy of the key and its password in a safe place. Nobody else needs them, and they never go into git.
6. Choose **release**. Android Studio shows where it puts the `.aab` file for Google Play.

## Publish on Netlify

Choose this repository in Netlify. `netlify.toml` already holds the build command, the folder and the Node version.

## Requirements

A browser with WebGL 2: any recent Chrome, Edge, Firefox or Safari. The app needs Android 8 or newer.

## More

- [DESIGN.md](DESIGN.md): the game design, technical rules and the roadmap
- [CREDITS.md](CREDITS.md): where the models, textures and sky come from. All are CC0.

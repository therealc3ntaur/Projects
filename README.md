# Bug Collector (prototype 0.1)

A mobile game for practising the core skill of vulnerability research: **reading code and spotting the bug**.

## Loop
1. **Hunt**: a slice of (fictional) gadget firmware in C contains exactly one vulnerability. Tap the line, then *Report line*.
2. **Name it** (bonus): if you found the line, name the bug class for 1.5× bounty.
3. **Debrief**: right or wrong you see the vulnerable lines in red, why it's a bug, and the fix. If you tapped a safe lookalike, it explains why that line was safe. Wrong answers cost nothing (streak resets, you still get 25% XP).
4. **Progress**:
   - Bounty ($) buys new bug species in the **Unlock lab** (3 starters; prices rise with difficulty to spot).
   - Harder species pay more per find.
   - XP raises your **player level**. Each level adds another function to the codebase (up to about 110 lines), drawn from safe lookalikes of the species you own.
   - XP = species base × (1 + lines/40), so longer files pay more XP.
5. **Specimen book**: compendium entry per unlocked species (what it is, why it matters, how to spot it, vulnerable + fixed example, a real-world case, your record). It opens automatically when you unlock a species, and that species is guaranteed in your next hunt.

## Layout
```
web/        the game (plain HTML/CSS/JS, no build step), runs in any browser
  data.js   ALL content: species, vulnerable snippets (//@BUG), safe decoys (//@SAFE: reason)
  game.js   engine: round generation, economy, screens, procedural critter art
android/    thin Kotlin WebView shell; ships ../web as APK assets
```

## Tuning knobs (game.js)
- `xpNeed(L)` XP per level · `decoyCount(L)` codebase growth · `finish()` bounty/XP multipliers
- Prices/rewards/XP per species: `VULNS` in data.js
- Settings → Playtest gives +$1,000 / +1 level for testing the economy.

## Adding content
Append to `SNIPPETS` (mark every acceptable answer line with ` //@BUG`) or `DECOYS`
(annotate tempting-but-safe lines with ` //@SAFE: why it's fine`). Decoys must be genuinely bug-free.

## Build
```
cd android && ./gradlew assembleDebug   # needs Android SDK (sdk.dir in local.properties)
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`

# Bug Collector (prototype 0.2)

A mobile game for practising the core skill of vulnerability research: **reading code and spotting the bug**.

## Loop
1. **Hunt**: a slice of (fictional) gadget firmware in C contains exactly one vulnerability. Tap the line, then *Report line*.
2. **Name it** (bonus): if you found the line, name the bug class for 1.5× bounty.
3. **Debrief**: right or wrong you see the vulnerable lines in red and why it's a bug. If you tapped a safe lookalike, it explains why that line was safe. Wrong answers cost nothing (streak resets, you still get 25% XP).
4. **Progress**:
   - Bounty ($) buys new bug species in the **Unlock lab** (3 starters; prices rise with difficulty to spot).
   - Harder species pay more per find.
   - XP raises your **player level**. Each level adds another function to the codebase (up to about 110 lines), drawn from safe lookalikes of the species you own.
   - XP = species base × (1 + lines/40), so longer files pay more XP.
5. **Patch bonus** (optional): after the debrief, pick the real fix from 3 options (two are common
   half-fixes). One try, pays +30% of the species bounty and some XP. "Skip: just show me the fix" reveals
   all three with explanations, no reward. Next target also skips it.
6. **Safeguards** unlock by player level: stack canary (3), NX/DEP (5), ASLR (7), FORTIFY_SOURCE (9),
   hardened allocator (11). Each comes with a briefing in the field guide: what it does, what it doesn't,
   and its effect on every species. Builds then ship with a random subset (`/* built with: ... */`), and
   after the patch card an optional **Safeguard check** asks what the safeguard does about this bug:
   usually catches it / limits the damage / no effect. Only clear-cut pairs are asked (see safeguards.js).
7. **Field guide** (was Specimen book): compendium entry per unlocked species (what it is, why it matters, how to spot it, vulnerable + fixed example, a real-world case, your record). It opens automatically when you unlock a species, and that species is guaranteed in your next hunt.

## Layout
```
web/        the game (plain HTML/CSS/JS, no build step), runs in any browser
  data.js        species, vulnerable snippets (//@BUG), safe decoys (//@SAFE: reason)
  patches.js     per-snippet patch options (keyed by the snippet's first function name)
  safeguards.js  mitigations: unlock level, briefing text, effect per species
  game.js   engine: round generation, economy, screens, procedural critter art
android/    thin Kotlin WebView shell; ships ../web as APK assets
```

## Tuning knobs (game.js)
- `xpNeed(L)` XP per level · `decoyCount(L)` codebase growth · `finish()` bounty/XP multipliers
- Prices/rewards/XP per species: `VULNS` in data.js
- Settings → Playtest gives +$1,000 / +1 level for testing the economy.

## Adding content
- New vulnerable snippet: append to `SNIPPETS` (mark every acceptable answer line with ` //@BUG`), then add
  its patch options to `PATCHES` under the snippet's first function name.
- New decoy: append to `DECOYS` (annotate tempting-but-safe lines with ` //@SAFE: why it's fine`).
  Decoys must be genuinely bug-free.

## Build
```
cd android && ./gradlew assembleDebug   # needs Android SDK (sdk.dir in local.properties)
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`

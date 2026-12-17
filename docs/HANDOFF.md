# MyoForge: complete handoff (state as of 2026-12-17)

This is everything a new thread (AI or person) needs to change any part of MyoForge: the product, the screens, the visual system, the data, the native code, builds, releases, the App Store, and the rules the owner works by. The next planned job is a **visual overhaul**; §4–§6 cover that in detail, the rest is so nothing breaks along the way.

**Read §1 (owner and rules) before doing anything.**

---

## 1. The owner, and rules that always apply

The owner doesn't read code. They notice when something feels off and depend on you to find out why.

**How to work with them**
- Explain in plain words: what changed, what it looks like, what you did not check. Show before/after screenshots.
- A bug is fixed only when you can name its cause with evidence. If you only hide a symptom, say **"patched, cause unknown"**.
- Speak up unasked about things that look off, ideas, choices you made for them, and doubts about the request. One or two lines each. Offer ideas, don't build them until they say yes.

**Hard rules**
- **The repo is public** (`github.com/dobbinsalex9405/workout-app`). Never commit keys, signing files, passwords, the owner's email or other personal data. The signing folder lives outside the repo and must never be added.
- **Never type the owner's passwords or 2FA codes.** They sign in themselves (App Store Connect, Apple ID, Tailscale).
- **Never press Submit / Add for Review / Update Review / Release** in App Store Connect. Prepare everything; the owner presses it.
- **Ask before any public (non-beta) release** (it notifies sideload testers). Beta and TestFlight builds are fine.
- **Commit or push only when the owner asks.** Work on a branch for big changes.
- The App Store API key (.p8) is handled by the owner; never read it. It's stored as a GitHub secret.

## Candidate changes on release/myoforge-lockscreen (not released)

The sections below describe the earlier build. This candidate adds an opt-in local trainer, session pairing, substitutions, 180 seeded exercises, a 30-day timeline and 2D/3D muscle selection. The additional CSS is in forge.css and atlas.css. Exercise variations use seed.v5. Existing storage keys are retained. New keys include trainer.mode, coach.hide, pair.{workoutId}, rest.live, body.dimension and paint.exercise. The chart converts screen points through the SVG transform. Recovery includes all remaining load. The next-set replay includes capacity rebounds.

RestWidget is embedded for iOS 16.2+. Normal resistance sets support authenticated adjustments and logging on 17+. Live Activity defaults off. The app process stages sets until WebKit can save them. Check duplicates, pending sets after background and force quit, permissions, mixed units, hidden timer, finishing and restoration on an actual phone. The unsigned workflow verifies bundle IDs only and never uploads. Signing uses MYO_BASE_ID and MYO_APP_ENTITLEMENTS so the extension does not inherit the main app ID or iCloud entitlement. Verify signing for the new extension separately.

The December 17 release disables automatic cloud writes and preserves legacy restore. Usage reporting requires explicit permission, batches counters only, and can be turned off in Settings. Local reset includes weights and cardio. The switch for the new Lock Screen is under Experimental features (experiment.liveRest, default false). Earlier notes below are historical.

Earlier checklist: resolve the privacy page and iCloud eligibility for personal measurements, test destructive settings on synthetic data, confirm feedback reachability, capture a real iPhone walkthrough and replace the old store images after visual approval. Do not claim the old review recording represents this build. No social service or training data collection is part of this candidate.

## 2. What the app is

MyoForge is a gym log for people who lift and also do cardio. **Free, no accounts, no ads, no tracking.** Data lives on the phone (plus an automatic copy in the user's own iCloud from 1.1).

| Channel | Bundle ID | State |
| --- | --- | --- |
| **App Store (iOS)** | `com.myoforge.app` | **1.0 live** since 2026-12-08 (App ID 6841850247, team 3QAT4C82DY). 174 countries, China mainland excluded. Rating 4+. https://apps.apple.com/us/app/myoforge/id6841850247 |
| **TestFlight** | `com.myoforge.app` | **1.1 build 23** uploaded 2026-12-09, not phone-tested yet. |
| Sideload iOS (AltStore) | `com.workoutapp.app` | For a few early testers. Free signing expires every 7 days; testers refresh in AltStore. |
| Android APK | `com.workoutapp.app` | For a few testers, downloaded from GitHub releases. |
| Web copy | – | Same code in a browser (the owner's laptop serves it; §11). Native-only features hidden. |

**Languages:** 13 (en, es, pt-BR, fr, de, it, ru, zh-CN, ja, ko, vi, hi, tl/Filipino). Every visible string is translated. The App Store listing is English only right now (see §13).

**Features in short:** fast set logging (next set pre-filled from last time), set types (normal, warm-up, drop, myo-reps, to failure), reps in reserve, rest timer, PRs (new heaviest weight) with a full-screen celebration, estimated 1-rep max (e1RM) and trends, stalled-lift detection with advice, plans, 170 built-in exercises plus custom ones, "My exercises" shortlist, body-weight exercises (pull-ups count body weight), body-weight log, a body map of fatigue and weekly sets for 20 muscles, a rest planner, history with a training heatmap, hand-logged cardio (run, treadmill, walk, hike, cycle, swim, row, elliptical, other) with pace/speed/calories/bests, 6 accents, dark/light, a guide, a feedback form, JSON export/restore.

## 3. Tech and commands

React 18 + TypeScript 5 + Vite 5, wrapped by **Capacitor 8** (iOS through Swift Package Manager). Data in IndexedDB via **Dexie 4** (`dexie-react-hooks` `useLiveQuery` for live screens). Capacitor plugins: haptics, status-bar, local-notifications, plus our own `CloudBackup`. **No CSS framework, no component library, no router, no state library.** One CSS file. Icons are hand-written SVG. Charts, heatmap and body map are hand-drawn SVG.

There is **no Mac** locally (Windows 11 laptop). All native builds run in GitHub Actions.

```
npm install
npm run dev                   # http://localhost:5180 (also on the LAN), hot reload
npm run build                 # tsc --noEmit + vite build into dist/  (must pass)
npm test                      # fatigue model simulation tests (scripts/test-fatigue.mjs)
node scripts/test-cloud.mjs   # iCloud backup + rest alert, 32 checks, headless Edge via Playwright
npm run sync                  # build + npx cap sync (after adding/removing a Capacitor plugin)
```

- For design work open the dev server at a phone viewport, **390×844**. `.claude/launch.json` has a `workout-app` config for the dev server.
- First launch shows a language picker, the Guide, and a "What's new" sheet. To skip them in automated screenshots set localStorage: `lang` = `"en"`, `guide.seen` = `"1"`, `whatsnew.seen` = `"myoforge-2"` (values are JSON). A PR celebration can cover the screen for ~4 s after logging a set.
- Playwright isn't a project dependency. It was used from the npx cache (`npx playwright`), driving the installed Microsoft Edge (`channel: 'msedge'`).

**Build-time flags** (`vite.config.ts`):
- `__BUILD__` = env `BUILD_NUMBER` (the GitHub run number; 0 locally). Shown in Settings; used by the update checker.
- `__STORE__` = env `APP_STORE === '1'`. Only the TestFlight/App Store job sets it. It **hides the GitHub update checker and every AltStore/Android/sideload mention.** Apple rejects apps that point to other installs, so never show those in the store build.
- Read them via `src/update.ts`: `BUILD`, `STORE`, `PLATFORM` ('ios' | 'android' | 'web'), `canUpdate()`.

## 4. Screens

Five tabs plus overlays. The top bar on every tab has a **runner icon** (opens Cardio), the tab title, a **book** (Guide) and a **gear** (Settings). The current tab is saved in `ui.tab`; open overlays in `ui.cardio`, `ui.settings`, `ui.guide`, so the app reopens exactly where it was.

| Where | File | What's on it |
| --- | --- | --- |
| **Workout**, idle | `src/screens/Workout.tsx` → `Idle` | Hero card "Start a session": Empty workout, Repeat last workout. "From a plan" list with play buttons. Banners: iCloud restore offer (`CloudRestoreOffer`), auto-ended workout note, update banner (non-store builds). |
| **Workout**, active | `Workout.tsx` → `Active`, `ExerciseCard` | Editable workout name, elapsed time, **Finish**. One card per exercise: name with **e1RM** next to it (`.ex-title`, `.e1-head`), muscles, stall badge, edit/remove. "Last" line (previous session). Logged sets (number, weight × reps, type tag, RIR chip, PR chip; drop sets and myo-reps shown as linked chips). Rest planner hint (`FatigueHint`). Input row: set-type button, weight, reps, **Log**. Rest timer pinned at the bottom (`RestTimer.tsx`). Half-typed numbers are saved per exercise (`draft.{workoutId}.{exerciseId}`). |
| **Plans** | `src/screens/Plans.tsx` | Segments: **Plans** (saved routines, editor with reorder), **My exercises** (starred shortlist with Log), **Library** (170 exercises, search, group filter). Exercise editor (`ExerciseSheet`) with a muscle painter (`MuscleEditor` on `BodyMap`). |
| **Progress** | `src/screens/Progress.tsx` | Overview: sessions/volume tiles, exercises tracked, stalled lifts, search, exercise list with e1RM, mini trend and % change. Detail: e1RM chart, top-set chart, volume, ranges 1M/3M/6M/1Y/All, PRs, fatigue card. Body weight card (`BodyWeight.tsx`). |
| **Body** | `src/screens/Body.tsx`, `components/BodyMap.tsx` | Muscle map that flips **front / side / back**. Modes: **Fatigue** (heat from recent hard sets) and **Volume** (sets per week over 7/28/90 days). Tap a muscle for a sheet: fatigue %, recovered ✓ / ready in, sets/week, volume band, last trained, main exercises, tips. Sets-per-week bar list. |
| **History** | `src/screens/History.tsx` | This-week / volume / week-streak tiles, training-day heatmap (`Heatmap.tsx`), weekly volume bars, past sessions (expand to see sets, rename, delete). |
| **Cardio** (overlay) | `components/CardioProgress.tsx`, `ActivitySheet.tsx` | Kind filter chips, chart chips (Weekly / Total / Pace / Heart rate), summary line, bests, activity list. Log sheet: kind chips, start time, h/m/s, distance, climb (outdoor kinds) or incline % (treadmill), heart rate, calories, notes, live pace/speed and calorie estimate. |
| **Settings** (overlay) | `src/screens/Settings.tsx` | Language, units (lb/kg), Appearance (dark / light / system, 6 accent swatches), warm-up %, **Rest timer alert** (native only), Help (Guide, What's new), launch animation on/off, **Your data** (iCloud status on iOS, export / restore file), Feedback form, app version, The science (references with confidence levels), Erase everything. |
| Guide | `components/Guide.tsx` | Paged explainer; also the one-time "What's new" (`WHATS_NEW_ID`, now `'myoforge-2'`). Bump the ID to show a new What's new once. |
| First launch | `components/LangPicker.tsx` | Language picker, then the Guide. |
| Launch intro | `components/LaunchIntro.tsx` | Hammer-and-anvil animation, dumbbell and "MyoForge" wordmark. Tap to skip. Toggle `intro.enabled`. |
| New PR | `components/PRStrike.tsx`, `PRFlash.tsx` | Full-screen forge strike with the PR text. Triggered through `showPR()` in `store.ts`. |
| Sheets | `components/Sheet.tsx` | Bottom sheets: set types (`SetTypeSheet`), stall advice (`StallSheet`), exercise picker (`ExercisePicker`), exercise editor (`ExerciseSheet`), plan toggles (`PlanToggles`). |
| Error screen | `components/ErrorBoundary.tsx` | Shown if a screen crashes. |

Store screenshots of the current look: `store/screenshots/en/*.png` (iPhone 1206×2622) and `store/screenshots/ipad/*.png` (2064×2752). New screenshots are needed if the look changes much (§13).

## 5. The visual system

**Mood:** dark steel and electric blue, a "forge" theme. Glows, soft gradients, rounded cards, tabular numbers. Dark is the default.

**Tokens** are at the top of `src/styles.css` (`:root`). Components use them, not raw colors:
- Surfaces: `--bg #030509`, `--panel`, `--panel2`, `--panel3`, `--card-bg` (gradient), `--sheet-top/bot`, `--tabbar-bg` (blurred).
- Lines: `--line`, `--line2`. Text: `--text`, `--muted`, `--dim`, `--ice` (bright accent text).
- Accent: `--blue` (main), `--blue2` (darker), `--cyan` (glow), `--btn-top`, `--tint`, and RGB triplets `--a-rgb`, `--c-rgb`, `--t-rgb` for `rgba()`.
- Meaning colors: `--danger`, `--warn`, `--ok`; PR gold; body-map heat ramp (`heat()` in `BodyMap.tsx`).
- Shape and motion: `--radius 18px`, `--ease`, `--glow`; entry animations `rise` and `screenIn`, staggered on `.screen > *`.
- Safe areas: `--top`, `--bottom` from `env(safe-area-inset-*)`.

**Accents:** `:root[data-accent='ember' | 'crimson' | 'emerald' | 'violet' | 'pink']` override only the accent tokens. Blue ("Electric") is the default (no attribute). The swatch list is in `src/theme.ts`; the choice is saved in `theme.accent`.

**Light mode:** `:root[data-mode='light']` overrides surfaces and text. Saved in `theme.mode` ('dark' | 'light' | 'system'). **`index.html` has an inline script that applies the saved mode and accent before first paint**, so light mode never flashes dark; if you rename keys or attributes, update it too. `theme.ts` also sets the status-bar style. `capacitor.config.json` `backgroundColor` (`#030509`) is the native background behind the web view.

**Typography:** system font stack (SF Pro on iPhone), 16px base, tabular numbers. Top-bar titles 26px/800. No web fonts are bundled.

**Layout:** the page itself never scrolls; only `<main>` does (prevents rubber-banding of the whole UI). Scroll position per tab is saved (`scroll.{tab}`). Content column max 640px, centered (iPad shows a centered column). Tab bar with a sliding pill indicator.

**Building blocks (CSS classes):** `.card`, `.btn` (`.primary`, `.secondary`, `.ghost`, `.link`, `.danger`, `.big`), `.icon-btn`, `.seg` (segmented control), `.chip`/`.chips`, `.badge`, `.label` (small-caps section label), `.muted`, `.sm`/`.xs`, `.tile`, `.row-between`, `.row-gap`, `.ellipsis`, `.msg`. Sections in `styles.css` are commented (Shell, Primitives, Buttons, Tiles, Body viewer, Rest timer, Cardio, Accent presets, Light mode…).

**Icons:** `src/components/Icon.tsx`, a map of names to SVG path data, drawn with `currentColor` strokes. Add an icon by adding a path.

**App icon and splash:** source images in `assets/` (`myoforge-icon.svg`, `icon-foreground.png`, `icon-background.png`, `logo.png`…) feed `@capacitor/assets`, which generates the native icon sets. Changing the app icon means regenerating the iOS `Assets.xcassets` and Android `mipmap-*` folders and committing them; App Store Connect takes the new icon from the next build.

## 6. Rules for design changes

1. **Meaning colors stay fixed across accents and modes:** body-map heat, PR gold, warning/stall amber, danger red. Only the accent changes with the picker.
2. **The launch intro and PR strike are the brand moments:** always dark steel + Electric blue whatever theme is picked (see the comment in `styles.css`).
3. **Every combination must work:** 6 accents × dark/light. Check contrast in all of them.
4. **Text length varies a lot by language** (German and Russian run long, Hindi is tall, Japanese/Chinese are short but dense). Test at least `de` and `ja` (Settings → Language; the app reloads). Buttons wrap or ellipsize, never overflow.
5. **Any new visible text needs a translation** in all 12 language files (§8).
6. **Touch targets of at least ~44px.** The app is used one-handed, mid-set, with sweaty hands: big Log button, big inputs.
7. **Keep safe-area padding** (`--top`/`--bottom`) for the notch, Dynamic Island and home bar.
8. **Performance:** the active workout re-renders often (timer every 250 ms). Avoid heavy filters/blur on often-updating elements; blur is already used on the tab bar.
9. **Don't change data or behavior during visual work:** `db.ts`, `types.ts`, `calc.ts`, `fatigue.ts`, `science.ts`, `cardio.ts` math, `cloudBackup.ts`, `restAlert.ts`, `seed.ts`. If a design needs a behavior change, describe it and ask.
10. **Store build:** no mentions of AltStore, Android, sideloading or GitHub in anything visible when `STORE` is true.
11. **Don't rename localStorage keys** (§7) without a migration; users would lose settings or half-typed sets.
12. **Accessibility:** keep real `<button>`s and labels; icon-only buttons need `aria-label`. Respect `prefers-reduced-motion` if you add motion.

## 7. Data

### Database (Dexie, IndexedDB name `workout-app`), `src/db.ts`

| Version | Table | Indexes |
| --- | --- | --- |
| 1 | `exercises` | `++id, name, group` |
| 1 | `workouts` | `++id, startedAt` |
| 1 | `sets` | `++id, workoutId, exerciseId, ts` |
| 1 | `plans` | `++id, createdAt` |
| 2 | `bodyweights` | `++id, ts` |
| 3 | `activities` | `++id, ts, kind` |

To add a table or index: add `this.version(4).stores({...})` (never edit old versions), add the table to `exportJSON`/`importJSON`, to `wipe()` in Settings, and to the tests.

### Types (`src/types.ts`)
- **Exercise:** `name`, `group` (picker filter), `primary: Muscle[]` (counts 1 set each), `secondary: Muscle[]` (0.5 set each), `custom?`, `mine?` (in My exercises), `load?: 'bodyweight'`.
- **Muscle** (20): chest, frontDelts, sideDelts, rearDelts, traps, upperBack, lats, lowerBack, biceps, triceps, forearms, brachioradialis, abs, obliques, glutes, quads, hamstrings, adductors, abductors, calves.
- **Workout:** `name`, `startedAt`, `endedAt?`, `planId?`, `exerciseIds` (display order).
- **SetEntry:** `workoutId`, `exerciseId`, `weight` (**always kg**; for body-weight exercises it's body + added), `reps`, `type` ('normal' | 'warmup' | 'drop' | 'myo' | 'failure'), `ts`, `prs?` (`['Weight']` when it was a new heaviest), `parent?` (first set of a drop/myo cluster), `rir?` (0–4, 5 = "4+"; failure = 0), `bw?` (body weight at the time, kg).
- **Plan:** `name`, `exerciseIds` (references, never copies), `createdAt`.
- **BodyWeight:** `ts`, `kg`.
- **Activity:** `kind` ('run' | 'treadmill' | 'walk' | 'hike' | 'cycle' | 'swim' | 'row' | 'elliptical' | 'other'), `ts`, `durationS`, `distanceM?` (**always meters**), `elevM?`, `inclinePct?`, `hr?`, `kcal?` (entered; otherwise estimated), `note?`.
- **Session** (computed, not stored): per workout per exercise: top weight, top reps, e1RM, volume, reps, sets.

**Units:** everything is stored metric (kg, meters). The `unit` setting ('lb' | 'kg') only changes display and input; conversion helpers are in `calc.ts` (weights) and `cardio.ts` (distance, pace).

**Startup (`initDB`)**: seeds the library if empty, then one-time migrations guarded by localStorage flags: `seed.v2` (abductors), `seed.v3` (brachioradialis), `seed.v4` (adds any missing library exercises by name), `prs.v2` (recompute PRs as heaviest weight only), `bw.v1` (body-weight exercises), `mine.v1` (seed My exercises). A new library exercise in `seed.ts` needs a new flag (`seed.v5`) passed to `addMissingSeeds`. Built-in exercises edited by the user are never overwritten.

**Export file:** `exportJSON()` writes `{ app: 'workout-app', version: 1, exportedAt, exercises, workouts, sets, plans, bodyweights, activities }`, pretty-printed. `importJSON()` replaces all tables. The iCloud backup uses the same text.

### localStorage (`src/store.ts`)
`useLocal(key, initial)` is a React hook whose value is mirrored to localStorage as JSON on every change; `setLocal(key, value)` sets it from outside React. Keys in use:

- **Navigation/UI:** `ui.tab`, `ui.cardio`, `ui.settings`, `ui.guide`, `scroll.{tab}`, `plans.view`, `plans.open`, `library.group`, `library.q`, `progress.ex`, `progress.q`, `progress.range`, `body.mode`, `body.range`, `body.sel`, `cardio.kind`, `cardio.filter`, `cardio.graph`.
- **Settings:** `lang`, `unit`, `theme.mode`, `theme.accent`, `intro.enabled`, `warmupPct`, `rest.seconds` (default 180), `rest.alert` (default true).
- **Workout state:** `workout.focus`, `workout.autoEnded`, `draft.{workoutId}.{exerciseId}`, `rest.hiddenFor`, `rest.buzzedFor`.
- **Once-only flags:** `guide.seen`, `whatsnew.seen`, `seed.v2`, `seed.v3`, `seed.v4`, `prs.v2`, `bw.v1`, `mine.v1`.
- **Services:** `cloud.state`, `cloud.hash`, `cloud.linked`, `feedback.outbox`, `feedback.cat`, `feedback.contact`, `feedback.draft`, `update.available`, `update.dismissed`, `update.lastCheck`.

## 8. Translations (`src/i18n.ts`, `src/i18n/`)

- Text is written in English in the code, wrapped in `t('...')`. Placeholders: `t('e1RM {w}', { w: value })`.
- Each other language is a dictionary keyed by **the exact English text**. Missing keys show in English, so nothing breaks, but the rule is: every new string goes into all 12 files.
- Files: `de.ts fr.ts it.ts pt.ts ru.ts ja.ts ko.ts zh.ts hi.ts vi.ts tl.ts`, and Spanish is split across `es-app.ts`, `es-library.ts`, `es-progress.ts`, `es-workout.ts` (merged by `es.ts`; new strings go in `es-app.ts`).
- Each language file is `const D: Record<string, string> = { "English": "Translation", ... };` then `export default D;`, with double quotes. The Spanish parts are named exports instead (`export const app: Record<string, string> = { 'English': 'Traducción', ... };`, single quotes), merged in `es.ts`. Save as UTF-8.
- Changing a string's English text changes its key: update the key in all 12 files too.
- Exercise names and muscle names are stored in English and translated on screen.
- Only the chosen language's file is loaded. Changing language reloads the app.

## 9. Behavior modules (don't change during visual work)

- `calc.ts`: unit conversion and formatting (`fmtW`), e1RM (Epley: weight × (1 + reps/30)), PRs, `toSessions`, stall detection, warm-up suggestions.
- `fatigue.ts`: the rest planner/recovery model (tested by `npm test`).
- `science.ts`: training rules and the references shown in Settings → The science.
- `cardio.ts`: `KINDS` (each kind's name, `measure` 'pace' | 'speed', `met`, `incline?`), distance/pace formatting, `kcalOf` (ACSM walking/running equations for run/walk/hike/treadmill using speed and grade; treadmill grade = incline % capped at 40%; MET-based for the rest), bests.
- `setTypes.ts`: set type labels and help text.
- `seed.ts`: the 170 built-in exercises.
- `restAlert.ts`: iOS/Android notification when rest ends (id 7001). `RestAlertSync` (mounted in `App.tsx`) schedules it from the last set's time + `rest.seconds`; calls are serialized; it's cancelled when you log again or finish. Notifications are **not** shown while the app is open (`presentationOptions: []` in `capacitor.config.json`); the in-app timer buzzes instead.
- `cloudBackup.ts`: automatic iCloud backup (below).
- `feedback.ts`: sends the feedback form (below).
- `update.ts`: build/platform/store flags and the non-store update checker (GitHub `releases/latest`, tag `build-N`, at most every 6 h).

**iCloud backup rules:** saved after each workout (`finish()` calls `backupNow()`) and when the app goes to the background; skipped if nothing changed (hash without `exportedAt`); compressed, max ~983 KB (iCloud key-value storage limit; several years of training). On a fresh install with a backup, a "Backup found" card offers to restore. **Safety rule (`mayOverwrite`):** never write an empty phone over a backup, and never overwrite a backup that has more workouts until this phone has restored it or the user chose "Keep this phone's data" (`cloud.linked`). Errors land in `cloud.state` (e.g. `too-large`). Only on iOS with the plugin available.

## 10. Native code

### iOS (`ios/App/`)
- Xcode project `App.xcodeproj`, SPM packages in `ios/App/CapApp-SPM/Package.swift` (**managed by `npx cap sync`; don't hand-edit**).
- `App/Info.plist`: display name MyoForge, `ITSAppUsesNonExemptEncryption = false`, portrait + iPad orientations. No `CFBundleLocalizations` yet (§13).
- **Our own plugin:** `App/CloudBackupPlugin.swift` (methods `status`, `write`, `read`; a `changed` event; keys `backup.v1`, `backup.at`, `backup.workouts`). Don't name a method `load` (it's the plugin lifecycle hook).
- Local plugins must be registered by hand: `App/MainViewController.swift` (subclass of `CAPBridgeViewController`) registers it in `capacitorDidLoad`, and `Main.storyboard` uses `MainViewController` (module App) as its root.
- `App/App.entitlements`: iCloud key-value store (`$(TeamIdentifierPrefix)$(CFBundleIdentifier)`). Only the TestFlight job applies it (`CODE_SIGN_ENTITLEMENTS`).
- **Adding a Swift file:** there's no Mac, so `project.pbxproj` is edited by hand: a PBXBuildFile, a PBXFileReference, an entry in the App group, and in the Sources build phase. The file has **CRLF line endings** locally; scripted replacements must match `\r\n`. Existing hand-added IDs: `A1B2C3D4000000000000000{1,2}` (build files), `A1B2C3D4000000000000001{1,2,3}` (file refs). Pick new unique 24-hex IDs.
- The only way to test native code is a cloud build (TestFlight or the unsigned AltStore build).

### Android (`android/`)
- `applicationId com.workoutapp.app`, minSdk 24, target/compile 36.
- `versionCode` = env `VERSION_CODE` (the run number), `versionName` = `1.0.<run>`.
- Signed in CI with keystore alias `workoutapp`. No iCloud backup on Android; the rest alert works.

### Capacitor config (`capacitor.config.json`)
`appId com.workoutapp.app` (the store bundle ID is set at build time instead), `webDir dist`, `backgroundColor #030509`, iOS `contentInset: never`, Android scheme https, LocalNotifications `presentationOptions: []`.

## 11. Builds, releases, and the laptop

### GitHub Actions (`.github/workflows/native.yml`)
Started by hand only; a push to `main` releases nothing.

```
gh workflow run native.yml -f summary="What's new text" -f beta=true -f testflight=true -f version=1.1
```

| Input | Meaning |
| --- | --- |
| `summary` | First line of the release notes; shown in testers' update banner. |
| `beta` | `true` = GitHub pre-release `beta-N`; testers' banners ignore it, AltStore source and site not updated. `false` = public `build-N` release, AltStore `source.json` and the GitHub Pages site (privacy/support pages from `site-pages/`) updated. **Ask the owner first.** |
| `testflight` | `true` = archive, sign and upload to App Store Connect as `com.myoforge.app` with `APP_STORE=1`. |
| `version` | App Store version (default `1.1`). Must be higher than the last approved version (1.0's train is closed). |

Jobs: `android` (signed APK), `ios` (unsigned .ipa for AltStore, `CODE_SIGNING_ALLOWED=NO`), `testflight` (optional), `release`, `pages` (non-beta only). Secrets (names only): `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`. Build number = GitHub run number (latest successful: build 23, run 48235397543).

Known: the Android job sometimes fails on a Maven Central 429 rate limit; rerun it.

### The owner's laptop (Windows 11)
- **Web copy:** scheduled task "Workout App server" runs `vite preview` on port 5180, serving `dist/`. **Running `npm run build` updates the live web copy.** Task definition: `scripts/workout-app-server.xml`.
- **Feedback receiver:** task "Workout App feedback" runs `scripts/feedback-server.mjs` on 127.0.0.1:5191. It only writes small files into the owner's feedback folder; rate-limited; categories bug/idea/other. Definition: `scripts/feedback-server.xml`.
- **Tailscale Funnel** makes them public: `:8443/feedback` → 5191 (the app's endpoint in `src/feedback.ts`), `:10000` → 5180 (web copy). If Tailscale is signed out (it happened after an auto-update), the owner signs in and these restore it:
  ```
  tailscale funnel --bg --https=8443 --set-path /feedback http://127.0.0.1:5191
  tailscale funnel --bg --https=10000 http://127.0.0.1:5180
  ```
  Port 443 on the laptop is used by the owner's other projects; leave it alone.
- The phone keeps unsent feedback in an outbox and retries, so a sleeping laptop loses nothing.

### Windows gotchas
- The shell is **PowerShell 5.1**: no `&&`, use `;` or `if ($?) { }`. Use `curl.exe`, not `Invoke-WebRequest` (TLS errors). Write files as UTF-8.
- `gh --jq` quoting breaks in PowerShell; avoid it or use Bash.

## 12. In progress / open items

**1.1, in TestFlight as build 23, not tested on a phone yet:**
- Rest-timer alert on a locked phone (Settings toggle).
- Automatic iCloud backup with a restore offer.
- e1RM next to the exercise name instead of on every set.
- Translations for all of that.

**Committed after build 23, not in any build:** Treadmill cardio type with incline %.

**Before submitting 1.1:**
- Owner tests on a phone: rest alert while locked; "Saved…" in Settings → Your data after a workout; e1RM placement; optionally reinstall to see the restore card (export a backup file first).
- Store description says "Everything stays on your phone" (`store/app-store.md`); reword to mention the private iCloud copy. Also update the App Privacy answers if needed (still no data collected by the developer).
- Add `CFBundleLocalizations` (the 13 languages) to `Info.plist` so the store lists them.
- New screenshots if the overhaul changes the look.
- Create version 1.1 in App Store Connect, What's New text, pick the build. **The owner presses Submit.**
- Review notes for Apple: `store/review-notes.txt`.

**Known issues:**
- **Erase everything** doesn't erase body-weight entries or cardio: `wipe()` in `Settings.tsx` clears sets, workouts, exercises and plans only. It also doesn't clear the iCloud backup, which may then offer to restore after the erase. Not fixed.
- **Unverified doubt:** the sideload iOS build has the CloudBackup plugin but no iCloud entitlement, so Settings may show an iCloud status there that doesn't really sync. Check on a sideload phone before trusting it.
- Feedback depends on the laptop (above).
- Not chased: on the laptop itself, a request to its own tailnet address on port 8443 is refused while 10000 works; the public funnel works fine.

**Ideas discussed, not built:** weekly share card (image for Messages/Instagram), lock-screen rest countdown (Live Activity; needs a widget extension), treadmill speed (mph) next to pace, Apple's rate prompt, exercise how-to visuals, accounts + friends leaderboards (needs a server, account deletion, moderation, privacy changes), Apple Health / Watch, supersets, ready-made programs, Gradle caching in CI.

## 13. App Store

- Listing text, keywords and Spanish translation: `store/app-store.md`. Review notes: `store/review-notes.txt`. Privacy and support pages: `site-pages/` (published to GitHub Pages by non-beta runs).
- History: first submission rejected under Guideline 2.1 (reviewer couldn't find features); resubmitted with Build 21, a screen recording and rewritten notes; approved and released 2026-12-08.
- App Store Connect state lives with the owner; ask before assuming anything there.

## 14. Where things live

```
src/
  main.tsx, boot.tsx  entry; boot opens the database, renders, starts iCloud backup
  App.tsx             shell: top bar, tabs, overlays, launch intro, guide, RestAlertSync
  styles.css          ALL styling (tokens at the top)
  theme.ts            accents, light/dark, status bar
  i18n.ts, i18n/      t(), 13 languages
  store.ts            useLocal / setLocal, PR flash state
  db.ts               Dexie schema, migrations, export/import, delete helpers
  types.ts            data types
  calc.ts fatigue.ts science.ts cardio.ts seed.ts setTypes.ts   behavior (§9)
  update.ts feedback.ts cloudBackup.ts restAlert.ts             services (§9)
  screens/            Workout, Plans, Progress, Body, History, Settings
  components/         everything else (§4)
index.html            theme applied before first paint
vite.config.ts        build flags
capacitor.config.json
ios/App/App/          CloudBackupPlugin.swift, MainViewController.swift, App.entitlements, Info.plist
android/              Android project
.github/workflows/native.yml
scripts/              test-fatigue.mjs, test-cloud.mjs (+ mocks/), feedback-server.mjs, Windows task XMLs
store/                listing text, review notes, screenshots
site-pages/           privacy (en/es), support
docs/HANDOFF.md       this file
```

## 15. How to hand work back

- Work on a branch, small commits, plain-English messages. Don't push or release without the owner's yes.
- `npm run build` must pass; run `npm test` and `node scripts/test-cloud.mjs`.
- Before/after screenshots at 390×844: Workout idle + active, Plans, Progress, Body, History, Cardio, Settings, in dark and light, at least one non-blue accent, and one long-text language (`de`).
- Say what you couldn't check (native-only screens: rest alert, iCloud card, status bar; these need a TestFlight build).
- Update this file if you change anything it describes.

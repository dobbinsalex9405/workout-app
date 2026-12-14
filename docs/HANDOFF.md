# MyoForge: handoff (state as of 2026-12-14)

This document is for an AI or designer picking the app up for **visual design work**. It describes the whole app as it is today, how the visual system is built, what you can safely change, what you must not break, and what is in progress.

The owner doesn't read code. Explain what you changed in plain words, show screenshots before and after, and say what you did not check.

---

## 1. What the app is

MyoForge is a gym log for people who lift weights and also do cardio. It is **free, with no accounts, no ads, no tracking**; all data lives on the phone (plus an automatic copy in the user's own iCloud, from version 1.1).

- **Live on the App Store:** iOS 1.0, bundle `com.myoforge.app`, approved 2026-12-08. Free, 174 countries (China mainland excluded).
- **In TestFlight:** 1.1 (build 23) with the newest features (see §8). Not yet submitted.
- **Also built:** an Android APK and a sideload iOS build (AltStore), bundle `com.workoutapp.app`, for a few early testers; and a web copy (same code in a browser).
- **Languages:** 13 (en, es, pt, fr, de, it, ru, ja, ko, zh, hi, vi, tl). Every visible string is translated.

## 2. Tech in one paragraph

React 18 + TypeScript + Vite, wrapped as a native app with **Capacitor 8** (iOS uses Swift Package Manager). Data in IndexedDB via **Dexie**. UI state (current tab, half-typed numbers, settings) mirrored to localStorage (`src/store.ts`, `useLocal`). **One CSS file** (`src/styles.css`, ~710 lines), no CSS framework, no component library. Icons are hand-written SVG paths (`src/components/Icon.tsx`). Charts, the heatmap and the body map are hand-drawn SVG. Native builds happen in GitHub Actions (`.github/workflows/native.yml`); there is no Mac locally.

```
npm install
npm run dev            # http://localhost:5180 (also on the LAN)
npm run build          # type-check + production build into dist/
npm test               # fatigue model simulation tests
node scripts/test-cloud.mjs   # iCloud backup + rest alert tests (needs Edge + Playwright)
```

Open the web copy on a phone-sized viewport (390×844) for design work. Native-only features (rest-timer notification, iCloud backup) are hidden on the web.

## 3. Screens

Five tabs plus overlays. Top bar on every tab: **runner icon** (opens Cardio), tab title, **book** (Guide), **gear** (Settings).

| Where | File | What's on it |
| --- | --- | --- |
| **Workout** (idle) | `src/screens/Workout.tsx` → `Idle` | Hero card "Start a session": Empty workout, Repeat last workout. "From a plan" list with play buttons. Banners: iCloud restore offer, auto-ended workout note, (non-store builds) update banner. |
| **Workout** (active) | `Workout.tsx` → `Active`, `ExerciseCard` | Editable workout name, elapsed time, **Finish**. One card per exercise: name + **e1RM** (estimated 1-rep max) next to it, muscles, stall badge, edit/remove. "Last" line (previous session). Logged sets (number, weight × reps, type tag, RIR chip, PR chip; drop sets / myo-reps as linked chips). Rest-planner hint (`FatigueHint`). Input row: set-type button, weight, reps, **Log**. Rest timer pinned at the bottom (`RestTimer.tsx`). |
| **Plans** | `src/screens/Plans.tsx` | Three segments: **Plans** (saved routines, editor with reorder), **My exercises** (starred shortlist with Log), **Library** (170 exercises, search). Exercise editor with a muscle painter (`MuscleEditor`, `BodyMap`). |
| **Progress** | `src/screens/Progress.tsx` | Overview: sessions/volume tiles, exercises tracked, stalled lifts, search, list of exercises with e1RM, mini trend line and % change. Detail: e1RM chart, top-set chart, volume, range chips (1M/3M/6M/1Y/All), PRs, fatigue card. Body weight (`BodyWeight.tsx`). |
| **Body** | `src/screens/Body.tsx`, `components/BodyMap.tsx` | Muscle map that flips **front / side / back**. Modes: **Fatigue** (heat from recent hard sets) and **Volume** (sets per week, 7/28/90 days). Tap a muscle for a detail sheet (fatigue %, recovered ✓ / ready in, sets/week, volume band, last trained, main exercises, tips). Sets-per-week bar list. |
| **History** | `src/screens/History.tsx` | This-week / volume / week-streak tiles, training-day heatmap (`Heatmap.tsx`), weekly volume bars, past sessions (expand to see sets; edit names; delete). |
| **Cardio** (overlay) | `components/CardioProgress.tsx`, `ActivitySheet.tsx` | Kind filter chips, chart chips (Weekly / Total / Pace / Heart rate), one summary line, bests, activity list. Log sheet: kind chips (Run, **Treadmill**, Walk, Hike, Cycle, Swim, Row, Elliptical, Other), start time, h/m/s, distance, climb (outdoor) or incline % (treadmill), heart rate, calories, notes, live pace/speed and calorie estimate. |
| **Settings** (overlay) | `src/screens/Settings.tsx` | Language, units (lb/kg), Appearance (dark / light / system + 6 accent swatches), warm-up %, **Rest timer alert** (native), Help (Guide, What's new), launch animation on/off, **Your data** (iCloud status, export/restore file), Feedback form, app version, The science (references with confidence), Erase everything. |
| Guide | `components/Guide.tsx` | Paged explainer; also a one-time "What's new" (`WHATS_NEW_ID`). |
| First launch | `components/LangPicker.tsx` | Language picker, then the Guide. |
| Launch intro | `components/LaunchIntro.tsx` | Hammer-and-anvil animation with the dumbbell and "MyoForge" wordmark. Tappable to skip. |
| New PR | `components/PRStrike.tsx`, `PRFlash.tsx` | Full-screen forge strike with the PR text where the logo would be. |
| Sheets | `components/Sheet.tsx` | Bottom sheets: set types (`SetTypeSheet`), stall advice (`StallSheet`), exercise picker, exercise editor. |

Store screenshots of the current look: `store/screenshots/en/*.png` (iPhone) and `store/screenshots/ipad/*.png`.

## 4. The visual system

**Mood:** dark steel + electric blue, a "forge" theme. Glows, soft gradients, rounded cards, tabular numbers. Dark is the default.

**Tokens** live at the top of `src/styles.css` (`:root`), and every component uses them:

- Surfaces: `--bg #030509`, `--panel`, `--panel2`, `--panel3`, `--card-bg` (gradient), `--sheet-top/bot`, `--tabbar-bg` (blurred).
- Lines: `--line`, `--line2`. Text: `--text`, `--muted`, `--dim`, `--ice` (bright accent text).
- Accent: `--blue` (main), `--blue2` (darker), `--cyan` (glow/highlight), `--btn-top`, `--tint`, plus RGB triplets `--a-rgb`, `--c-rgb`, `--t-rgb` used in `rgba()`.
- Meaning colors: `--danger`, `--warn`, `--ok`; PR gold; body-map heat ramp (`heat()` in `BodyMap.tsx`).
- Shape/motion: `--radius 18px`, `--ease`, `--glow`; entry animations (`rise`, `screenIn`) staggered on `.screen > *`.
- Safe areas: `--top`, `--bottom` from `env(safe-area-inset-*)`.

**Accents:** `:root[data-accent='ember' | 'crimson' | 'emerald' | 'violet' | 'pink']` override only the accent tokens. Blue ("Electric") is the default (no attribute). Swatch list in `src/theme.ts`.

**Light mode:** `:root[data-mode='light']` overrides surfaces and text. `index.html` applies the saved theme before first paint, so light mode never flashes dark. `theme.ts` also sets the iPhone/Android status bar style.

**Typography:** system font stack (SF Pro on iPhone), 16px base, tabular numbers everywhere. Top-bar titles 26px/800.

**Layout:** the page itself never scrolls; only `<main>` does (avoids rubber-banding). Content column max 640px, centered (iPad shows a centered column). Tab bar with a sliding pill indicator.

**Building blocks (CSS classes):** `.card`, `.btn` (`.primary`, `.secondary`, `.ghost`, `.link`, `.danger`, `.big`), `.icon-btn`, `.seg` (segmented control), `.chip`/`.chips`, `.badge`, `.label` (small caps section label), `.muted`, `.sm`/`.xs`, `.tile`, `.row-between`, `.row-gap`, `.ellipsis`, `.msg`. Sections in `styles.css` are commented (Shell, Primitives, Buttons, Tiles, Body viewer, Rest timer, Cardio, Accent presets, Light mode…).

## 5. Rules for design changes (please keep)

1. **Meaning colors stay fixed across accents and modes:** body-map heat, PR gold, warning/stall amber, danger red. Only the accent changes with the picker.
2. **The launch intro and PR strike are the brand moments:** always dark steel + Electric blue, whatever theme is picked (see the comment in `styles.css`).
3. **Every theme combination must work:** 6 accents × dark/light. Check contrast in all of them.
4. **Text lengths vary a lot by language** (German and Russian run long; Hindi is tall). Don't design to the English length; test at least `de` and `ja` (Settings → Language). Buttons must wrap or ellipsize, never overflow.
5. **Any new visible text needs a translation** in all 12 files in `src/i18n/` (Spanish goes in `es-app.ts`). Strings are keyed by the exact English text used in `t('...')`.
6. **Touch targets** of at least ~44px, one-handed use mid-set (big Log button, big inputs). Typing is with sweaty hands between sets.
7. **Safe areas:** keep `--top`/`--bottom` padding (notch, home bar, Dynamic Island).
8. **Performance:** the active workout re-renders often (timer every 250 ms). Avoid heavy filters/blur on frequently updating elements.
9. **Don't change data or behavior** while doing visual work: `db.ts` (schema), `calc.ts`, `fatigue.ts`, `science.ts`, `cardio.ts` math, `cloudBackup.ts`, `restAlert.ts`. If a design needs a behavior change, describe it and ask.
10. **Store build differences:** `__STORE__` (env `APP_STORE=1`) hides the update checker and AltStore links. Don't add mentions of AltStore, Android or sideloading to anything visible in the App Store build.

## 6. Design ideas already on the table (not built)

- A weekly **share card** (image for Messages/Instagram: sets, PRs, volume), for friendly competition without accounts.
- **Lock-screen rest countdown** (iOS Live Activity). Needs a native widget extension; bigger job.
- **Treadmill speed** next to pace ("4.0 mph" as treadmills show it). Pending a decision.
- An occasional **"Rate MyoForge"** prompt (Apple's built-in one).
- **Exercise how-to** visuals for the 170 exercises (big content job).

## 7. Where things live (code map)

```
src/
  App.tsx            shell: top bar, tabs, overlays, launch intro, guide, rest-alert sync
  boot.tsx           opens the database, renders, starts the iCloud backup
  styles.css         ALL styling (tokens at the top)
  theme.ts           accent list, light/dark switching, status bar
  i18n.ts + i18n/    translations (t(), 13 languages)
  store.ts           useLocal / setLocal (persisted UI state), PR flash state
  db.ts              Dexie schema, migrations, export/import JSON
  types.ts           data types (Exercise, Workout, SetEntry, Plan, Activity…)
  calc.ts            units, e1RM, PRs, sessions, stalls, warm-ups
  fatigue.ts         rest planner model
  science.ts         training rules + references (shown in Settings)
  cardio.ts          cardio kinds, units, pace/speed, calories, bests
  seed.ts            built-in exercise library
  setTypes.ts        set type labels/help
  update.ts          build number, platform, store flag, update checker (non-store)
  feedback.ts        Feedback form sender (queues if offline)
  cloudBackup.ts     iCloud backup rules (native iOS only)
  restAlert.ts       rest-timer notification (native only)
  screens/           Workout, Plans, Progress, Body, History, Settings
  components/        everything else (see §3)
ios/App/App/         CloudBackupPlugin.swift, MainViewController.swift, App.entitlements
scripts/             tests, feedback server, mocks for tests
store/               App Store listing text, review notes, screenshots
site-pages/          privacy (en/es) and support pages
```

## 8. In progress / open items

**Version 1.1, uploaded to TestFlight as build 23, not tested on a phone yet:**
- **Rest-timer alert:** an iOS notification when rest ends, even with the phone locked or the app closed. Silent while the app is open (the in-app timer buzzes). Settings toggle.
- **Automatic iCloud backup:** compressed copy in the user's own iCloud (key-value storage, ~1 MB limit, several years of training). Saved after each workout and when leaving the app. On a reinstall or new iPhone, a "Backup found" card offers to restore. Safety rule: a phone never overwrites a backup with more workouts until the user restores or chooses "Keep this phone's data".
- **e1RM next to the exercise name** in the active workout (was on every set).
- Translations for all of the above.

**Committed after build 23, not in any build yet:**
- **Treadmill** cardio type with an incline (%) field; calories use speed + incline.

**Before submitting 1.1 to the App Store:**
- Owner tests build 23 on a phone (rest alert while locked; iCloud "Saved…" after a workout; e1RM placement; optionally delete + reinstall to see the restore card, after exporting a backup first).
- Store description says "Everything stays on your phone"; reword to mention the private iCloud copy.
- Add the app's language list to `Info.plist` (`CFBundleLocalizations`) so the store shows all 13 languages instead of only English.
- Create version 1.1 in App Store Connect, What's New text, submit. Owner presses Submit.

**Known issues:**
- Settings → **Erase everything** doesn't erase body-weight entries or cardio (`wipe()` in `Settings.tsx`). Old bug.
- Android has no iCloud backup (iPhone only); it has the rest alert.
- Feedback goes to a small server on the owner's laptop through Tailscale Funnel; if the laptop sleeps or Tailscale signs out, messages wait on the phone and send later.
- The Android CI build sometimes fails on a Maven Central rate limit (429); rerun it. Gradle caching would fix it.

**Bigger ideas discussed, not started:** accounts + friends leaderboards (needs a server, account deletion, moderation, privacy changes), Apple Health / Apple Watch, supersets, ready-made programs (5/3/1, PPL).

## 9. Builds and releases

- Push to `main` does **not** release anything. Builds are started by hand:
  `gh workflow run native.yml -f summary="..." -f beta=true -f testflight=true -f version=1.1`
- `testflight=true` signs and uploads the iPhone app to App Store Connect (version from `version`; raise it after each approved version).
- `beta=true` makes a pre-release (testers' update banners ignore it). A non-beta run updates the AltStore source and notifies sideload testers; ask the owner before doing that.
- Never commit signing files, keys or personal data; the repo is public.

## 10. How to hand work back

- Work on a branch, small commits, plain-English messages.
- Run `npm run build` (must pass) and `node scripts/test-cloud.mjs`.
- Provide before/after screenshots at 390×844 for: Workout idle + active, Progress, Body, History, Cardio, Settings, in dark and light and at least one non-blue accent, plus one long-text language.
- List anything you couldn't check (for example native-only screens).

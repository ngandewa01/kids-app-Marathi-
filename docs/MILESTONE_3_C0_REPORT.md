# Milestone 3, checkpoint C0: content database installation

Question: can the app ship a read-only `content.<lang>.db` inside the app, install it on first run,
replace an older one, survive interrupted copies, refuse an unsupported layout, and never touch
`user.db`?

**Status:** the install protocol is built and tested against real SQLite files (18 scenario tests,
checked with deliberate breakages). The Expo native calls it relies on are **checked against the
SDK 58 sources, and bundle for Android and iOS, but have not yet run on a phone.** Section 4 says
exactly what is and is not verified. Nothing in the production app uses any of this yet.

## 1. API and documentation reference used

`docs.expo.dev` is blocked from the build sandbox (proxy 403), so the versioned web docs could not
be read. The references below are the type definitions and native source shipped in the installed
packages, which are exact for this SDK. **Please check them against the web docs when convenient.**

| Package (installed) | What was used | Where |
|---|---|---|
| `expo-sqlite` 58.0.18 | `openDatabaseAsync(name, { useNewConnection }, directory)`, `defaultDatabaseDirectory`, `closeAsync`, `execAsync('PRAGMA query_only = ON')` | `build/SQLiteDatabase.d.ts` |
| `expo-file-system` 58.0.16 | `File` / `Directory`: `copy`, `move`, `delete`, `exists`, `size`, `bytes`, `write`, `digest('SHA-256')`; `Directory.create({ intermediates, idempotent })` | `build/internal/NativeFileSystem.types.d.ts`, `build/File.d.ts` |
| `expo-asset` 58.0.21 | `Asset.fromModule(require('x.db')).downloadAsync()` then `localUri` | `build/Asset.d.ts` |
| Metro | `config.resolver.assetExts.push('db')` | `metro.config.js` |

Findings that shaped the design:

1. **`importDatabaseFromAssetAsync` is not a public API.** It is exported but marked `@hidden`,
   "exposed only for testing purposes". Not used.
2. **Its native copy is not crash-safe.** Android copies straight onto the live file; iOS deletes
   the destination then copies. It also skips the copy when a file already exists, so a half-copied
   file would stay forever.
3. **No read-only open option** exists in `SQLiteOpenOptions`. Read-only is enforced by
   `PRAGMA query_only = ON` plus a read-only interface (tested: writes are refused).
4. **`File.info({ md5 })` is deprecated** in SDK 58. `file.digest('SHA-256')` is used instead.
5. **Moves are not guaranteed atomic.** iOS `move` with overwrite deletes the destination first.
6. Default database folder: iOS `<Documents>/SQLite`; Android `<filesDir>/SQLite`. `expo-file-system`
   allows `filesDir` and `cacheDir` on Android, so it may write there (read from source).

## 2. The prototype

Smallest thing that answers the question. All of it is developer-only and excluded from normal builds.

| File | Role |
|---|---|
| `src/dev/spikes/contentDb/installer.ts` (moved to `src/data/content/installer.ts` in C1) | The protocol. Pure TypeScript, no Expo imports. |
| `src/dev/spikes/contentDb/expoFiles.ts` (moved to `src/data/content/expoFiles.ts` in C1) | The same protocol on a phone: expo-asset, expo-file-system, expo-sqlite. |
| `src/dev/spikes/ContentDbSpike.tsx` | Developer screen section: 7 scenario buttons printing ✓ / ✗, plus an automatic "APP START" line. |
| `assets/spikes/spike-content-{v1,v2,future}.db` | 20 KB fixtures: older, current, and a layout from the future. Made by `scripts/make-content-spike-fixtures.mjs`. |
| `__tests__/dev/contentDbInstaller.test.ts` (moved to `__tests__/data/contentInstaller.test.ts` in C1) | 18 scenario tests on real files. |
| `metro.config.js`, `package.json` | `db` asset type; `expo-file-system ~58.0.16` as a direct dependency. |
| `scripts/assert-no-dev-tools.mjs` | Now also fails a normal bundle that contains this prototype. |

**Protocol** (`ensureContentDb`, run at every start, before the database is opened):

1. Delete any leftover `<name>.tmp`.
2. Installed file has the same SHA-256 as the bundled one **and opens with a supported layout**: done.
3. Otherwise copy the bundle to `<name>.tmp`; check its digest equals the bundle's; check it opens
   and `content_meta.schema_version` is supported.
4. Delete old journal files, move the temp file over the real name, check the digest again.

It never relies on a copy or move being atomic. Any state a crash leaves behind is repaired at the
next start, because the bundle is always available to install from.

## 3. Failure and recovery behaviour

| Situation | Behaviour | Tested |
|---|---|---|
| First installation | Installed; no temp file left | yes |
| Restart, nothing changed | `current`; no copy performed | yes |
| Older database installed | Replaced; stale journal files removed | yes |
| Copy killed halfway, first install | Error `copy-failed`; no partial file; next start installs | yes |
| Copy killed halfway, update | **Older valid copy stays in use** (`kept-previous`); next start replaces it | yes |
| Copy silently writes too little | Caught by the digest check; nothing installed | yes |
| Installed copy truncated / not a database | `repaired` at next start | yes |
| Crash between delete and move (iOS), or stray temp file | Temp discarded; reinstalled | yes |
| Move fails after the old file was deleted | Reported as an error, not as "using the old copy" | yes |
| Newer content layout | **Refused** (`unsupported-schema`); installed copy byte-for-byte unchanged | yes |
| Bundle itself unreadable | Error `unreadable`; never reported as `current` | yes |
| `user.db` | Byte-for-byte unchanged through install, replace, failure and refusal | yes |

The tests were checked by breaking the installer on purpose (skip the digest check, skip stale-temp
cleanup, accept any layout, trust matching bytes, remove the fallback). Two of the first five
breakages were not caught, so tests were added; all five are now caught.

## 4. Verification results

**Verified in the sandbox**
- 18 installer scenario tests pass on real SQLite files. Whole project: typecheck, lint, format and
  151 tests pass.
- Android bundle: normal build contains none of the prototype (`check:bundle` passes). With
  developer tools on, the three `.db` fixtures are bundled as assets and the guard fails as it should,
  so the guard itself is proven to work. iOS bundle builds with the fixtures too.

**Device run (Android, one phone, 2026-12-03, from the owner's screenshot):** all seven scenario buttons printed ✓, and every one reported `user.db unchanged: true` (1 child profile, 0 settings). Confirmed: fresh install, replacing an older database, repairing a truncated copy (10240 of 20480 bytes), an interrupted first install (no file, temp cleaned), an interrupted update (older copy kept, then replaced), refusal of a newer layout (installed copy unchanged), and read-only use (3 categories read, write refused). **Not yet shown:** the force-close and reopen check (the APP START line must say `current`), the first-launch APP START line, the phone model and Android version, and a low-end phone.

**Originally listed as unverified (now covered by the run above, except the restart line):** No Android device or emulator exists in the sandbox, and native
Android builds only work in CI. So these are **unverified until you run the developer APK**:
- `Asset.downloadAsync()` returns a readable local file for a bundled `.db` in a release build.
- `File.copy`, `move`, `delete`, `digest` and `bytes` behave as read from source, inside the SQLite folder.
- `new File('file://<default folder>/name')` accepts that path form.
- A new SQLite connection to a file can be closed again so the file can be replaced.
- All seven scenario buttons and the restart line print ✓.

**Android steps for you** (about five minutes): run the "Android APK" workflow from the Actions tab
with *Include the developer-only compatibility screen* ticked. Install it, open Developer tools,
find "Content database install". (1) Note the **APP START** line. (2) Press buttons 1 to 7 and
look for any ✗. (3) Force-close the app, reopen, open Developer tools again: the new APP START
line must say `current`. (4) Before starting, create at least one child profile so the
"user.db unchanged" line has something to compare. Send me a screenshot or the ✗ lines.

## 5. iOS-specific considerations

- Same JavaScript protocol. Native differences are covered by the design: iOS move-with-overwrite
  deletes first (a crash there leaves no file, which the next start repairs); `File.copy` with
  overwrite also deletes first.
- **iOS has not been run natively** (no Mac, no confirmed Apple account). Only the bundle step is checked.
- Files in `<Documents>/SQLite` are included in iCloud / device backups. The content database is
  regenerable, so excluding it from backup would be tidier, but `expo-file-system` 58 offers no
  obvious API for that. It is small, so this is a cosmetic risk, not a blocker.
- The same applies to Android Auto Backup of `filesDir`; to be decided with the privacy review.

## 6. Limitations and unresolved risks

1. **Device behaviour unverified** (section 4). If the file calls misbehave, fallbacks exist:
   `expo-file-system`'s legacy API, or loading the bundle into memory with
   `deserializeDatabaseAsync` (no install step at all; costs RAM and is awkward for M7–M8 downloads).
2. **`docs.expo.dev` unread.** API names come from installed sources; confirm against the web docs.
3. **Content failure must not block the app.** An install error or unsupported layout must leave
   profiles, settings and the parent area working, with lessons shown as unavailable. This is a
   requirement on C1: the content store must be separate from `useData`.
4. **A failed install keeps an older valid copy, with newer progress.** Progress uses stable ids and
   the planned `content_version` drift rule, so this is safe, but it is a behaviour you may want to
   see in the report.
5. **Replacing a database while it is open** is not handled. It is not needed in M3 (install runs
   before opening). M8 downloads will need to close the connection first.
6. The fixtures are 20 KB each, so timing says nothing about a real content file. Real size and
   start-up time are measured in C1.
7. `expo install` could not run (its compatibility service is blocked), so `expo-file-system` was
   added with `npm install expo-file-system@~58.0.16`, the version Expo's own SDK 58 list pins.

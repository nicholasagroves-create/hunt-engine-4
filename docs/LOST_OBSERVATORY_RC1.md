# Lost Observatory beta revision RC1

## Review checkpoint

The candidate branch is `beta/lost-observatory-rc1` in the isolated `hunt-beta-rc1` worktree. It starts at beta frontend `c23927d`. Candidate analytics use game version 2 and preserve the existing save format and wire protocol. Frozen V82 `f597a797`, beta frontend `c23927d`, beta API `ccff322` and standalone dashboard `19ae2ef` were preserved. No production data, allocation or service changes are part of this work.

## Local review with a fresh synthetic database

Use Node 22, install the game dependencies with `npm install`, and install `@electric-sql/pglite` in a separate local test directory. Set `HUNT_PGLITE_MODULE` to the installed package’s absolute `dist/index.js` path. Run these commands in separate terminals from the candidate worktree.

```sh
python -m http.server 3015 --bind 127.0.0.1
node tools/revision-local-api.mjs
```

Open `http://127.0.0.1:3015/?backend=staging` on the same computer. Redeem synthetic code `RC1-LOCAL`. The API listens on loopback port 3016 with an in-memory database built from the repository migrations. Restarting it discards synthetic progress. The local frontend routes API calls exclusively to this test server.

To run the focused browser checks, point `HUNT_PLAYWRIGHT_MODULE` to Playwright’s `index.mjs` and `HUNT_CHROMIUM` to Chromium if needed. The command is `node tools/revision-browser.mjs`. Including `HUNT_PGLITE_MODULE` also tests redemption and recovery with actual local migrations and handlers. Run the API fixture separately only for manual review. The focused test starts its own API on port 3016.

## Artwork

The authoritative Drive attachment is [Lost_Observatory_Branding.zip](https://drive.google.com/file/d/13oaTRSbl44xi_0wsnfjGtvugHw7A1D5c/view). The archive and its masters were preserved. No art was generated, cropped, or re-exported. The seven byte-exact production files under `games/lost-observatory/branding/` are `logo-install.png` (720×630 RGBA), `logo-transparent.png` (1170×1024 RGBA), regular and maskable icons at 192 and 512, and the opaque 180×180 Apple icon. The two manifest identities remain independent and the beta install ID is unchanged.

## File inventory

Use `git diff --name-status c23927d..HEAD` for the exact inventory. The revision touches the beta manifest and shell cache, the beta packaging script, install and launch UI, audio recovery and menu integration, the opening cinematic, the entrance lock and Circuit Chamber packets, active-view and installation event instrumentation, the server event validator and focused test infrastructure. The existing Adventure Access HTML remains byte-identical. No change to the story copy, grid definitions, reward conditions or save schema is required.

The dashboard reporting revision is separate in `hunt-beta-analytics-rc`, branch `analytics/beta-rc-telemetry`. It preserves the historical UI and event meanings while exposing the install funnel and gameplay mode, observed journal time, Circuit sub-round outcomes and explicit abandonment. A filtered or thin cohort can lack some observations. Browser confirmation differs from an observed installed launch. Installed conversion is based on a matching pass and platform with a later launch. The explicit transition event additionally requires matching local storage and install intent. Unsupported full-puzzle Circuit failure, manual home screen placement and uninstrumented historical time display as unavailable.

## Verified regression

- 60 game/API tests passed, including the existing SQL cases against an isolated PostgreSQL-compatible PGlite instance because the local native Postgres container could not be started. Six original dashboard tests and the new revision telemetry test passed on the isolated dashboard branch.
- Focused Chromium tests exercised iPhone and Android viewport guidance, browser continuation, sound-menu Install Later, same-storage handoff, separate-storage pass recovery, installed-mode menu hiding, first-time cinematic/title flow, Circuit continuation and third-light dwell/latch. Opening cinematic replay completion and skip suppress the title. Running replay from the actual Journal returns to it with story, puzzle completion and inventory unchanged.
- Source comparison through the live baseline verifies the Unlock handler, first two tumbler conditions and Circuit grid declarations are unchanged. Approved access HTML hash still passes. Android native prompt and install confirmation state are covered by synthetic browser event tests. Actual OS installation, device audio recovery and safe-zone rendering remain physical checks.

## Device acceptance before promotion

Use a dedicated test pass and a separately approved isolated HTTPS build for real-device installation. Loopback browser emulation cannot verify the real launcher or native install flow.

1. Android and iPhone. Verify the installed name and actual icon crop. On Android dismiss the prompt, open Install Later, then install and launch from the icon. On iPhone use Safari Share and Add to Home Screen, including the optional Open as Web App control when visible.
2. Start the tutorial or save one early milestone. Open the installed app and verify the same saved adventure. Where storage is isolated, recover with the same Adventure Pass ID and PIN. Confirm the sound menu hides Install App in installed mode and that closing Install Later keeps the current browser view.
3. Background the game and return during a puzzle and a cinematic. Confirm audio recovers without duplicated playback. Check normal journal scrolling, Circuit drag and lift on the larger grid, and Android pull-to-refresh suppression.
4. From a prepared journal save, verify completed Clara’s journal displays `4-26-14`, opening replay returns to Journal on finish and skip, and replay does not change progress. A full playthrough is unnecessary.

## Promotion and rollback

No production SQL migration is needed. The v1 and v2 telemetry envelopes reuse the existing analytics table and ingest procedure. The revised API allowlist must be deployed and verified **before** the frontend generates new kinds. Otherwise the old API may reject a mixed event batch and leave it queued. After explicit approval, build the candidate with `node tools/build-beta.mjs` and deploy only the approved frontend and API revisions, with separately approved dashboard promotion if desired. Before rollout, confirm test-only routes stay on loopback and compare current deployment revisions to the protected baseline.

For rollback, return the frontend to `c23927d` first. Keep the backward-compatible ingest revision available while v2 devices still have queued events. Then return the API to `ccff322` only if the team accepts that queued v2 events can be delayed until compatible ingestion is restored. No player progress restoration or historical analytics rewrite is needed. Do not change STARLIGHT, V82 or commercial Track B.

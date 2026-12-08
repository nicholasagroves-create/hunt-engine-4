# BETA-001 — Missing first Observatory guide

Render reported RC3 `fe1e464c84b45040664bce72b7b56bded65b82d0` live on the beta frontend (`dep-dcbmp849v7es73brd26g`). The incident branch starts at that exact commit.

## Evidence and cause

In a read-only comparison of seven post-launch entrance completers, both affected saves held the completed entrance, Clara's unlocked portrait and entrance tile, journal-001, and completed first story chain. Both had only the entrance discovered and completed. Neither had a guide in active, pending or dismissed transmissions. All five successful saves had the active Observatory guide, including two that had no later puzzle discovery. The two affected saves differed in revision (1 and 40) and saved screen (Archive and Journal). Tester identities and exact interruption times remain unconfirmed.

RC3's `launchAdventure.enterArchive` saved the puzzle, applied its story completion in a second transaction, then marked launch/tutor completion in a third. The curtain animation and iframe/image readiness came next. The shell received an ephemeral Archive-visible event, ran portrait animation, waited for biography dismissal, and ran six tour steps. Only a timer two seconds after the last step wrote the guide. Reloading from any earlier saved point skipped the first-run branch. Opening the manual biography, replaying the completed entrance, and recovering the pass all used other paths and could not recreate that callback. The guide is the source of the Home Edition map and discovery codes. Biography and tour display have no associated saved reward or separate story unlock.

## Correction

The entrance checkpoint now saves the guide through the ordinary local/pass store before the presentation starts. The existing introduction controls when its unread badge and sound appear during normal play. Navigation or an introduction error can leave the intro without losing access to the guide. The curtain uses the skin-ready signal and has a fail-open deadline. On resume, the same checkpoint repairs the known early-save signature and can finish old saves interrupted between puzzle completion and onboarding. It skips saves with transmission history or later discoveries or chapters, awards no rewards, preserves the current screen on already-onboarded saves, and emits no recovery analytics. Existing pass upload, retry and conflict behavior is reused. The module is included in the service worker cache.

The isolated `--beta-001-preview` build has its own manifest ID, cache and local save prefix. It cannot redeem live passes or connect to live analytics. Use only synthetic saves when testing this build.

## Physical acceptance

1. On Android Chrome and iPhone Safari, start fresh, skip or finish the opening, and complete the entrance. Check that Clara's biography and tour still appear. Finish the tour and open Messages. Expect one guide. Open its map and use a room reference code to reach the next journal and puzzle.
2. On the installed preview on both phones, background and reopen at the Archive entrance, the biography, or partway through the tour. Also force-close once after the last tour tap. Resume and check Messages, the entrance badge and journal-001. Expect one guide and intact progress without replaying the intro to unlock it.
3. Reopen twice and replay the entrance badge once. Confirm the guide remains available and the badge, journal and rewards are unchanged. Use a fresh browser profile or the separate installed preview when another fresh run is needed.
4. After explicit promotion authorization, verify same-pass recovery from separate Safari and installed storage with a designated test pass. Confirm the next normal sync includes the guide, with no duplicate redemption or completion event.

## Preview and verification

The isolated [BETA-001 preview](https://hunt-lost-observatory-beta001.onrender.com/) serves `a8befac92508118ed213f4fa33632f4ca2a76484` from Render deployment `dep-dcc65s6c6qcc73cevb7g`. Its manifest uses `acceptance=beta-001`. Hosted Chromium parsed the manifest and activated the service worker with the repair module cached. The title audio loop passed a 300-second foreground check.

- RC3 reproduced both synthetic affected revisions in Chromium. The hosted preview restored one guide in each fixture under Pixel 7 and iPhone 13 profiles, including simulated standalone. The iPhone cases also passed in local WebKit emulation. No physical device was tested during this investigation.
- Both synthetic pass IDs recovered across storage contexts against a local API and PGlite. The repair advanced each server revision once, persisted the guide, and kept one pass, redemption and progress row per fixture.
- The 66 engine and backend tests and 7 dashboard tests passed. All six journal-to-puzzle transitions after the entrance passed. The isolated API and browser checks covered campaign handling, recovery, title/tutorial, Circuit Chamber, audio lifecycle/replay, installation UI, scanner, native selection, and the Clara and Arthur prompts.
- Production frontend recheck confirmed RC3 remained live on `dep-dcbmp849v7es73brd26g`. No production writes, production services changes or migrations were used.

After owner approval, promote a frontend beta build that uses the existing production manifest and pass services. A Render rollback can redeploy `dep-dcbmp849v7es73brd26g` as the frontend baseline without touching saved records.

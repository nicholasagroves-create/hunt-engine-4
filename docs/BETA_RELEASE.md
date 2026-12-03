# Lost Observatory internal beta readiness

The Render static frontend builds from `release/lost-observatory-beta` and
publishes only the packaged browser files. The Render staging API is a distinct
service backed by the hunt-engine-staging Supabase database. Both Render
services use manual deployments. Keep commercial work on separate branches and
services, with a separate database and credentials. An intentional beta update
requires choosing the beta revision, checking the frontend and API versions,
and manually deploying the affected service. The private Cloud preview and
the frozen V82 Pages branch remain separate from the internal launch site.

The internal campaign is complimentary and capped. Keep the code in private
handoffs. Capture each test device and outcome, with no stored PIN in bug
reports. Family testing comes first, then a pilot of two to four external
testers, then approximately 50 beta testers after the pilot passes. The
questionnaire is managed externally in the Facebook group.

## Physical-device checklist

1. Open the internal invitation from Messenger on both phones. Follow the
   external-browser guidance and check that the link opens in Chrome on
   Android or Safari on iPhone. Test the copy-link fallback if needed.
2. Redeem online, save the individual Pass ID and PIN privately, activate,
   and verify the approved opening. Try browser-only play on one pass.
3. On Android, use the install prompt or browser menu. On iPhone use Safari
   Share, Add to Home Screen, and Open as Web App if shown. Launch from the
   new icon, confirm standalone display, and check the pass form fits when
   the keyboard opens.
4. After the game has loaded and cached, switch on airplane mode. Open Hunt
   from the icon, solve a puzzle, close and relaunch, and confirm it remains
   solved and its reward is available. Check audio and pacing on the device.
5. Reconnect and let the original device sync. Recover with the saved ID
   and PIN from a separate browser profile or device. Confirm the archive
   and puzzle progress match and the former session asks for recovery when
   it next uses the backend.
6. If practical, finish the adventure on one device. Record the device,
   browser, time and last event or screen for any issue. Verify the
   internal report shows activation, progression and completion.

A first activation or recovery in a different storage profile requires
network access. The free staging API may need time to wake on first access.

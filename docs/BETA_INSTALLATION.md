# Beta installation and first launch

The staging invitation URL is the deployed frontend root with
`?backend=staging`. It can be opened in a browser directly. Recognized
embedded browsers display instructions to reopen the link in Safari on Apple
mobile devices or an external browser on Android. A copy button provides the
same URL without credentials. Embedded browsers with the necessary secure
storage and locking APIs can continue in the browser.

New players enter the complimentary code through the approved Adventure Access
V8 HTML. The original file is kept byte for byte. A same-origin adapter
binds its existing controls to the staging redemption, activation and
recovery endpoints. The invitation's Begin Adventure button opens redemption
during beta. The existing pass reveal and Save pass action provide a screenshot
or PNG for the player's private Pass ID and PIN. Recovery uses the existing
pass form. The app authorizes the pass and persists its session before the
installation recommendation.

The recommendation is shown after first-time code activation. It uses the
browser's native prompt when offered, illustrated Safari steps on iPhone and
iPad, and browser-menu instructions otherwise. Players can continue directly
in the browser. The standalone manifest starts at the same staging entry
point. Its relative scope supports a frontend served at the origin root or
under a repository subpath.

The browser releases the adventure lock while showing installation guidance,
so a newly opened installed window can use the saved session. Where storage is
isolated, the installed app offers recovery and restores synchronized progress
using the saved ID and PIN. If moving to a different browser or storage profile
after playing offline, reconnect in the original browser first so local saves
can reach the backend. Initial activation and recovery with isolated storage
need a network connection. Known sessions resume through the existing local
save and offline cache when connectivity is unavailable.

Returning players use their existing session and go to the existing opening
or resume control according to saved progress. A returning player does not
repeat code redemption or installation guidance. No changes to the game
packets, artwork, audio, or approved access HTML are needed.

## Physical-device checks

On Android, verify the live Chrome prompt or browser menu, icon creation,
standalone launch, and browser-to-app continuity. On iPhone, verify Safari's
Share and Add to Home Screen path, the standalone session or recovery flow,
and keyboard and viewport behavior on the original V8 pass form. Open an
invitation from actual Messenger on both platforms to verify the current
external-browser menu and clipboard permissions. Test an installed app in
airplane mode after the initial cache is ready, then reconnect and verify
progress sync. Desktop browser automation cannot exercise those system and
native-app controls.

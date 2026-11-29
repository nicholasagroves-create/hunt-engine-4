# Lost Observatory — Alpha revision log

Baseline: Alpha 1 (integration pending; not yet deployed).

## Workflow
Record each user-reported issue as REV-001 onward, with screen, reproduction, requested change, priority, status, commit/build, and acceptance result. Status: Open → In progress → Ready to test → Approved. Reopen regressions. Do not treat examples as actual requests. Preserve approved source packets in Drive; implement revisions on development branch. Batch related fixes by screen and publish numbered test builds with a visible version. Never mark approved without user acceptance. Review completed-game state first, then fresh end-to-end playthrough. Keep test controls dev-only.

## Baseline integration
- Approved Archive, Journal, Inventory, Messages skins and unknown portrait: import requested.
- Scanner V1: user approved; final HTML still needs saving/import.
- Connect live state and navigation; remove simulated review state controls from player UI.
- Verify opening, entrance, puzzles, story progression, finale transition and closing cinematic.
- Verify save/resume, replay, QR/manual entry and mobile layout before deployment.

## Revision register
| ID | Screen | Change / reproduction | Priority | Status | Build / commit | Acceptance |
|---|---|---|---|---|---|---|

No user-reported Alpha revisions yet.

## Engine navigation requirement (user approved)
Bottom navigation first appears with the Archive reveal. From that point it remains visible across all normal screens, journal entries, puzzle instructions/gameplay/rewards, transmissions and floorplan, scanner, inventory, and Dawn Protocol until finale completion. Hide for opening cinematic, opening journal, tutorial puzzle, and closing cinematic (including finale transition). Return to Archive restores navigation. Replaying a cinematic hides navigation for its duration; replaying ordinary journals or puzzles retains it. Leaving an unfinished puzzle must preserve the established abandon/reset behavior. Implement as engine-level lifecycle policy, not independent packet controls. Status: implementation and verification pending.

### Dawn Protocol replay — locked requirement
After returning to Archive from the closing cinematic, Dawn Protocol remains available from its dedicated Archive button. Replay the final puzzle, activation sequence and closing cinematic, then return to Archive. Repeat without altering earned inventory, story progress or shelf assignments. No ordinary finale shelf tile. Browser verification pending.


## Locked architecture — standalone bottom navigation
- One game-specific navigation skin, mounted and controlled by the reusable engine, outside all screen packets.
- Five tabs: Archive, Journal, Scan, Inventory, Messages. Gold central Scan control; active state and unread badge dynamic.
- Fixed position and consistent aspect ratio; content receives remaining viewport space. No stretching with content, no duplicate embedded navigation.
- Preserve previously locked cinematic, opening journal and tutorial visibility exceptions; return to Archive restores navigation.
- Approve standalone navigation before Archive proportions; then integrate six approved square brass puzzle badges. Subsequent skins must exclude navigation artwork.
- Working PWA remains review environment; only approved components enter clean Master Game V1 package.


## Master Game production policy (supersedes earlier assembly workflow)
- Master folder contains only explicitly approved final assets. During artwork review, no HTML, drafts, mockups, or working files enter it.
- On user's explicit 'lock it in', add the exact approved artwork to master, one canonical version per asset; replace superseded versions rather than accumulating duplicates.
- Once all artwork for a screen is approved, build clean HTML referencing master assets, review outside master, and add exactly one final HTML file only upon explicit approval.
- Biographies and popups are finished artwork; engine controls visibility, placement, sizing, notification numbers, touch targets and transitions.
- After all components are approved, assemble one complete game package and test single import into reusable engine. Keep working PWA and historical files separate.

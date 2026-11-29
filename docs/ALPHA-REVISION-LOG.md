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

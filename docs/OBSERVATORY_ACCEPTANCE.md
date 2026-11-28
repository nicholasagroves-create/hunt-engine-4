# Lost Observatory — design fidelity acceptance
Status: not release-ready. Recovery branch: recovery/observatory-first-integration.
Do not publish this branch until visual and interaction checks pass. Do not alter approved packet originals.

## Source hierarchy
Final design references in games/lost-observatory/packets/skins take precedence over the V1 review HTML. V1 is a prototype, not final approval. Inspect the actual final PNGs and scanner HTML before implementation. Story chains, journals, character and inventory packets, transmission and cinematic originals define content and sequence.

## Acceptance checklist
- [ ] Compare archive against ARCHIVE_DESIGN_REFERENCE_V4_FINAL.png at phone viewport; match layout, artwork, selected character, shelf, navigation, spacing.
- [ ] Compare journal, inventory, messages against their respective FINAL PNGs; use approved artwork and actual unlocked content.
- [ ] Integrate SCANNER_ART_FINAL.html with camera and manual code; no mock actions.
- [ ] Cinematic fills viewport; remove external engine buttons and internal prototype-only controls; native completion advances to letter and entrance.
- [ ] Entrance preserves original interaction and sound; reward Continue advances to archive; no premature continue.
- [ ] Story opening/closing entries automatically appear in approved order; reveal characters and assign tiles by story state, not room.
- [ ] Replay, abandonment, resume, arbitrary room order, inventory and finale gating verified.
- [ ] Transition and closing cinematic use native events; no generic engine chrome.
- [ ] No developer controls in player experience.
- [ ] Capture phone-sized screenshots of each screen and compare with final references; document discrepancies before publishing.
- [ ] Full browser flow and deployment smoke test; do not equate schema validation with visual or gameplay acceptance.

## Known defects from first phone test
Cinematic compressed by redundant controls; prototype ending buttons exposed; entrance has generic header; archive uses old layout with cosmetic palette; shelves missing on main view; manual chapter button; guide embedded in generic messages page; old navigation; developer buttons exposed.

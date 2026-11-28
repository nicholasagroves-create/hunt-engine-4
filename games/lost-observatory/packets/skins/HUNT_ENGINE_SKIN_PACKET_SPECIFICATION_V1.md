# Hunt Engine — Skin Packet specification v1.0

Status: proposed for approval. Eighth mandatory packet type.

## Contract
One skin manifest per adventure. Required: id, packetType=skin, schemaVersion, branding, tokens, stylesheet, components, fallback. Optional: assets, audio, motion. Resolve assets relative to the packet root; allow only packaged or trusted assets. Validate schema and asset availability before activation; fall back to engine defaults if invalid. Scope CSS to the adventure shell; no executable scripts or progression rules in skin.

Engine owns navigation, accessibility semantics, responsive layout, session state, scanner, story progression, replay and packet dispatch. Skin supplies colors, type, borders, textures, icons, decorative frames, branding and optional audio/motion. Character and inventory artwork stays in its own packet. No hardcoded character counts, room names, reward words or story order in skin.

Required surfaces: archive, character cards, shelves, puzzle tiles, journal list, inventory, transmissions, scanner, navigation, dialogs, buttons, loading, progress and finale entry. Support hidden/unknown/revealed/completed, selected/unselected, locked/unlocked, empty/loading/error, focus/disabled. Minimum 44px primary touch targets, safe-area insets, scrolling, reduced motion, readable contrast, keyboard focus. Audio optional and user-controlled.

## Production gate
Every adventure must deliver puzzle, journal, character, inventory, story chain, transmission, cinematic and skin packets (or explicitly document nonapplicable types). Review skin with early/mid/completed sample states on phone and desktop. Approve visual preview before marking skin FINAL. Integrate via engine adapter; test packet loading, navigation, arbitrary puzzle order, abandonment, replay, persistence and finale. Verify no spoilers in concealed states. Full end-to-end playtest before release.

## Observatory review
V1 manifest and CSS are review candidates. Standalone preview uses final character packet artwork and local inventory review packet presentation; journal and puzzle launch, camera and floorplan are mocked. No production session state is written. Interface audio, loading/error states, exact final inventory verification and engine adapter remain integration tasks.

# Adventure Pass API integration — proposed contract
Baseline: staging foundation checkpoint 27600e4. V82 remains frozen.

## Server boundary
Use a server-only adapter around createPassService and createProgressService. No database credentials, pepper, payment verifier or privileged role in browser assets. Data API remains disabled. Hosting choice deferred until deployment review. Use HTTPS, bounded JSON requests, no-store responses, redacted logs and explicit allowed origins. Never trust client-supplied requesterKey or forwarded IP headers from untrusted peers. Require a hosting-specific trusted identity adapter and fail closed if absent. Use a stable server-derived rate-limit identity; test spoofing and distributed attempts.

## Proposed routes
- POST /v1/pass/recover: publicId, pin; server derives requesterKey; returns recovery result and session token only on success.
- POST /v1/pass/redeem: adventureId, code, requestId; server resolves prefix from trusted adventure configuration and derives requesterKey. Do not expose until lost-response recovery is designed and tested.
- GET /v1/progress: bearer session token; return only state and revision, not internal database fields.
- PUT /v1/progress: bearer session token, revision and state; preserve optimistic concurrency and device epoch safeguards. Reject stale or invalid writes without overwriting progress.
- Purchased issuance: not publicly exposed until trusted payment verification and idempotent delivery are implemented. No live Stripe calls.
- Admin functions: separate authenticated authorization boundary; not part of player API.

## Implementation order
1. Implement framework-neutral request adapter and mock-service tests, initially recovery and progress only.
2. Verify trusted requester identity, token handling, request limits, redaction, error mapping, and unauthorized/stale-device cases.
3. Choose staging host and least-privilege database connection; verify TLS and actual staging API with isolated fixtures.
4. Resolve redemption/issuance lost-response recovery before enabling those endpoints.
5. Connect a separate development runtime; test hydration, offline behavior, multi-tab conflicts, device transfer and physical devices.
6. Production audit and deployment approval; never modify frozen V82 as part of this work.

This document is a proposed design, not a deployed API or completed security audit.

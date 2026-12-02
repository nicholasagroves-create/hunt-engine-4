# Adventure Pass — 2B foundation checkpoint

Baseline: a2d0b8929efb1c62a408f934452c7d4a9fa95cb3. Rollback reference: backup/adventure-pass-2b-foundation (ordinary branch, not immutable).
Regression: Adventure Pass Issuance run 46919454258 and Credentials run 46919454470 both successful at baseline. This checkpoint is documentation only; rerun cumulative CI on the checkpoint commit.

## Interfaces and trust boundaries
- createPassService({db, pepper, verifyPayment}) exposes issue, redeem, recover and authorize. Payment verification must be trusted server-side; never accept client assertions as proof of payment.
- redeem accepts adventureId, prefix, code, requestId and requesterKey. Normalize and HMAC campaign codes; rate limit by trusted requester; database enforces cap and pause. Duplicate request rejection is not lost-response recovery.
- recover uses pass credentials and requester identity; successful transfer invalidates old session epoch. authorize validates opaque token digest.
- createProgressService({db, pepper}) exposes load(token) and save({token,revision,state}); revision checks, progress policy and atomic database update protect against stale writes. Runtime state mapping and hydration remain unverified.
- Keep database credentials, pepper, payment verifier and privileged RPC access server-side. Do not expose raw database errors, PINs, tokens or codes in logs. Derive requester identity and adventure configuration on the server, not from untrusted client fields.

## Regression and audit scope
CI uses PostgreSQL 15, Node 22, pg 8.16.3 installed with scripts disabled, migrations, schema/issuance/auth/session/progress SQL tests, Python concurrency tests, Node unit tests and composed service integration. Integration asserts transfer invalidation, revision conflicts, monotonic progress, revocation, campaign cap under eight concurrent requests and pause with existing pass recovery. Reviewed workflow and service entrypoints; this is not a full security audit or dependency vulnerability scan. CI dependency installation is version-pinned but transitive dependencies are not lockfile-pinned; establish reproducible production dependencies and audit before deployment.

## Integration gates
1. Establish server transport, trusted requester identity, input limits, secret management and production dependency lock/audit.
2. Implement trusted payment verification and safe lost-response issuance recovery; define admin authorization, campaign management and audit logging.
3. Configure isolated Supabase staging, apply migrations and verify actual roles, grants, RLS, RPC access, backups and concurrency.
4. Wire engine access, runtime hydration, durable sync and multi-tab coordination; verify offline/reconnect and device transfer.
5. Test physical devices, installation, full gameplay and operational recovery before beta. Analytics and private dashboard remain separate release gates.

No live deployment, merge, or changes to frozen V8/V82 gameplay are authorized by this checkpoint. The foundation is tested in CI, not production-ready.

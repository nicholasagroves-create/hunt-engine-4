# Render staging deployment — gated

Do not create a public web service until ingress identity is reviewed and tested.
The existing listener binds to 127.0.0.1 deliberately.

## Runtime
- Branch: dev/adventure-pass-backend
- Repository root; Node 22
- Install: npm install (replace with npm ci after lockfile is committed)
- Private smoke command: npm run staging:smoke
- Start: npm run staging:start

## Secret environment
Set through provider dashboard only, never commit values.
- HUNT_ENV=staging
- HUNT_DB_HOST: Supabase direct database hostname, port 5432; confirm IPv6 reachability.
- HUNT_DB_USER=hunt_staging_runtime
- HUNT_DB_PASSWORD: dedicated credential in password manager
- HUNT_DB_CA: trusted Supabase CA PEM, complete multiline certificate
- HUNT_PASS_PEPPER: existing staging secret (preserve to retain existing credentials)
- HUNT_IDENTITY_SECRET: separate staging secret
- HUNT_ALLOWED_ORIGINS: exact HTTPS frontend origin(s), comma separated
- PORT: provider-assigned or 8080 for private smoke

Do not disable TLS verification or use administrator credentials.
If direct endpoint is unreachable, review session pooler hostname, username format,
certificate and connection semantics separately before changing configuration.

## Release gates
1. Actual restricted login over verified TLS and private smoke command succeeds.
2. Provider ingress identity trust boundary documented and tested against spoofing.
3. Public listener enabled explicitly, not by default.
4. Readiness, rate limiting, unauthorized access and shutdown tested.
5. Hosted pass/campaign/recovery/progress regression passes.
Payments remain disabled; V82 game assets remain frozen.

## Complimentary beta access

Apply the complimentary-beta migration before deploying the redemption route.
An authorized staging operator can run
`node backend/adventure-pass/beta-campaign.mjs <maximum passes>` in a private
terminal supplied with `HUNT_ENV=staging` and the existing staging
`HUNT_PASS_PEPPER`. Keep the output out of logs. Apply only the generated SQL
with the staging administrator connection. Share the access code privately
when tester distribution is approved. The operator chooses the issuance cap.

On the staging PWA, open **Redeem an Access Code** and enter the code. Keep the
issued Adventure Pass ID and PIN for recovery, then select **Activate
Adventure Pass**. An interrupted redemption can be retried with the same code
and browser before activation. Existing pass holders use the recovery form.
Pausing a campaign stops new issuance while preserving issued passes.

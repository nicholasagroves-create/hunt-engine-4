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

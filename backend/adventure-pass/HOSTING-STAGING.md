# Staging hosting plan (not deployed)

Proposed provider: Render Node web service, isolated from the frozen V82 PWA.
Supabase remains the staging data store. Payments remain disabled.

## Required before deployment
- Dedicated least-privilege database login; do not use the migration administrator as runtime identity.
- Verified TLS and combined live startup/adapter regression.
- Review provider ingress, trusted proxy identity, request limits and exact HTTPS origins.
- Keep current loopback binding until a reviewed ingress design exists. Render web services require a reachable listener; current startup is not compatible as-is.
- Store runtime secrets in provider secret settings, never source control.
- Pin runtime and dependencies, define health checks and graceful shutdown.
- Confirm staging isolation, logging redaction, rollback and resource limits.
- No production traffic, Stripe activation or V82 modifications.

## Verification
Test startup failures, health checks, unauthorized requests, authenticated staging pass/progress operations, proxy spoof resistance and shutdown before enabling access.
The prior live workflow connector restriction remains unresolved; do not bypass it.

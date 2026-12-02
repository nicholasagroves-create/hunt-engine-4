# Dedicated staging runtime identity

Review only; no database changes or account provisioning performed.

The current staging adapter switches to service_role. That is a staging test boundary, not proof of least privilege. Do not deploy it publicly as-is.

## Required application access (from database.mjs, campaign.mjs, progress-service.mjs)

- Schema usage: hunt_private.
- Execute only the required overloads of issue_pass, consume_recovery_attempt, create_session, transfer_device, validate_session, redeem_campaign, load_progress and save_progress.
- Current recovery lookup reads passes.id, public_id, pin_hash, device_epoch and revoked_at. Prefer a narrowly scoped lookup function rather than unrestricted table reads; review existing RLS and function security before granting access.
- No migration ownership, superuser, bypass RLS, role administration, broad service_role membership or unrelated schema access.

## Provisioning gate

Inspect actual migration definitions, function signatures, owners, RLS policies, inherited grants and default privileges before authoring a migration. A dedicated login must not inherit broader roles. Runtime adapter and readiness checks must validate the dedicated identity rather than switch to service_role. Provision only in staging via an authorized database administrator, with secrets outside source control.

## Acceptance

Verify actual session and current role, positive pass/campaign/recovery/progress operations, negative direct writes and unrelated reads, role escalation denial, TLS verification and startup failure cleanup. Test against the isolated staging database before public ingress. No production or payment changes.

# Beta analytics

Hunt records a versioned, adventure-aware event stream for an authenticated
Adventure Pass. Analytics runs after activation or recovery on the staging
PWA. It observes gameplay and never decides a puzzle result, writes progress
or awards rewards.

## Collection and timing

The shared engine records start, story completion, puzzle discovery, open,
attempt, outcome, exit, completion and replay, journal and cinematic
engagement, transmission use, supported help, session lifecycle and technical
error categories. The pass issuance timestamp and first session are the
authoritative issuance and activation records. Subsequent authorized sessions
identify recovery or transfer. Browser interruption signals and a persisted
checkpoint distinguish backgrounding, reloads and abrupt interruption from an
explicit puzzle exit. Unfinished mechanics still reset according to existing
gameplay rules.

A puzzle attempt ID identifies an open or replay sequence. One such sequence
can include multiple submissions or verified rounds. Active time samples use
visible foreground input with a 60-second inactivity cutoff, a 15-second
checkpoint and a cap on each sample after a suspended timer. Elapsed time
includes interruption gaps. Solving time spans the first open through first
completion, and accumulated active solving time excludes replay and gaps.
Session and puzzle time before the last checkpoint can be lost on an abrupt
process stop. Timing and session classifications are estimates.

Existing same-origin packets can emit `hunt:puzzle-attempt` with an optional
`outcome` of `correct` or `incorrect`, and `hunt:hint-opened` or
`hunt:tutorial-help`. The shared engine checks the frame identity and binds
the content ID to the mounted puzzle. For frozen Lost Observatory packets,
configuration maps existing feedback states to outcomes. Solves that have no
separate observable success signal use the accepted reward callback.
Circuit stages have a positive validation signal and no explicit incorrect
submission. Journal and cinematic engagement reflect supported open,
completion and skip controls, without measuring reading comprehension or
watch percentage. Transmissions are discovery assistance. Lost Observatory
has no post-tutorial solution hints and no physical exhibit locations.
Future adventures can configure static exhibit identifiers for reports and
use the same packet contract.

## Delivery and privacy

The pass-scoped queue persists in browser storage, uploads batches of up to
40 and retries on reconnect or a bounded backoff. The server accepts each
event ID once per pass, including on request retransmission. Session validation
derives the adventure and the opaque pass UUID on the server. A recovered
session on the same browser can deliver that pass's pending events. Billing,
credentials, answers, URLs, error strings, GPS and full user agent strings
are outside the event envelope. Technical events include coarse platform and
engine version. The queue retains up to 12,000 pending events per pass.
Storage exhaustion, removal of browser data and long offline periods can
cause telemetry loss. Those conditions leave gameplay available.

Database row-level security and explicit grants protect events and optional
tester labels. The staging runtime has an ingestion function and cannot
select analytics tables. Labels are private, separate records tied to opaque
pass IDs and are excluded from default reports. No public reporting route
exists. Keep reports and any operator-assigned labels in approved internal
storage.

## Internal reports

With the private PostgreSQL administrator connection configured using normal
`pg` environment variables and verified TLS for hosted connections, run:

```sh
node backend/analytics/staging-report.mjs lost-observatory games/lost-observatory/analytics-report.json
```

Add `--labels` for a private labeled report. The administrator may manage
optional labels in `hunt_private.analytics_tester_labels`. The JSON report
includes pass conversion, progression, incomplete and inactive milestones,
active and elapsed durations, puzzle outcomes and time, discovery order,
assistance and media engagement, session recovery, and errors. Journeys use
the opaque pass UUID. Puzzle conversion uses distinct openers. The report
classifies activated incomplete passes with seven days of inactivity as
inactive, and never changes gameplay access. An inapplicable or unobserved
duration is returned as null. Historical events cannot be reconstructed
beyond server issuance, session and current completion records.

Apply `202612020011_beta_analytics.sql` before deploying the new staging
runtime. Retention policy and commercial reporting remain outside Step 4.

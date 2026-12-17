# Smart WhatsApp Campaign Manager 3.0 — Mobile + Cloud Starter

## Included
- Existing v2.4 HTML/PWA UI preserved as `web/index.html` (still uses `swcm_local_v1` and supports manual `wa.me` workflow).
- Express API with JWT login, PostgreSQL customers/campaigns, JSON import endpoint, campaign queue, Meta webhook verification/event storage.
- Worker sends WhatsApp **approved template** messages through Meta Cloud API; it rechecks consent/opt-out at dequeue and records provider IDs/errors.
- Docker Compose deployment and Capacitor Android project configuration.

## Important status
This is an implementation starter, not a deployed service and not a finished signed APK. Hosting, domain/HTTPS, Meta Business verification, WhatsApp phone-number registration, approved templates, secrets, production security review, UI-to-API synchronization, webhook signature verification, and Android build/signing still require configuration and testing. No credentials are included.

## Run locally
1. Copy `server/.env.example` to `server/.env`; change database password, JWT secret and Meta values.
2. Set `DATABASE_URL=postgres://wauser:change-me-now@db:5432/wa_campaigns` in `.env` to match compose (or adjust compose password consistently).
3. `docker compose up --build` (API at `http://localhost:8080/health`).
4. Register the first account via `POST /api/auth/register` then login at `POST /api/auth/login`.
5. Configure Meta webhook callback `https://YOUR_DOMAIN/webhook`, verify token, and subscribe to WhatsApp message/status events.
6. Place approved template name, language and opted-in recipient IDs into a campaign; queue via `POST /api/campaigns/:id/queue`. Worker will process queued jobs.

## Legacy data preservation / migration
- Keep the original v2.4 ZIP untouched. Its browser database is LocalStorage key `swcm_local_v1`; the original UI and all local records remain available on the same browser profile.
- In v2.4, use Settings → Backup to download JSON. Do not clear browser storage or uninstall/clear app data until backup is verified.
- Import records into the cloud only after review/consent audit. The API import endpoint currently accepts customer records: `POST /api/customers/import` with Bearer token and `{ "customers": [{"name":"...","phone":"+20...","consent":true,"optout":false,"labels":[],"notes":""}] }`.
- Campaigns/templates/lists/events from the old JSON need a reviewed migration mapping; do not silently claim these have been migrated. A full import UI is a next integration step.

## Android APK build
1. Host PWA on HTTPS or use Capacitor local assets. In `web`, run `npm install`.
2. `npm run android:init` (one time), `npm run android:sync`, `npm run android:open`.
3. In Android Studio build a debug APK for testing; for release create/sign an AAB/APK using your private signing key. Never share that key.

## Compliance & anti-ban design
- Only send to customers with documented opt-in; importing a phone number does not imply consent.
- Honor opt-out immediately and keep suppression list; do not message opted-out recipients.
- Use Meta-approved templates for business-initiated messages outside the customer-service window.
- Respect Meta account messaging limits, quality ratings, and policy; pause campaigns on failures/negative feedback and investigate.
- No randomized evasion, device spoofing, unofficial WhatsApp Web automation, or promises of zero bans. Official API usage still cannot guarantee zero enforcement risk.
- Before production: add webhook signature validation, encrypted secret storage, stronger rate/role controls, audit logs, privacy/retention controls, campaign kill switch and automated stop thresholds.

## Cloud dashboard
- Serve `web/cloud.html` from the same HTTPS origin as the API (or set a strict CORS allowlist and proxy `/api`).
- Login/register and import consent-reviewed CSV contacts.
- Create a campaign with a Meta-approved template name and language. Leave recipient IDs blank to target all opted-in/non-opted-out contacts, or provide customer UUIDs.
- Queue the campaign. The separate worker sends approved template messages; do not start campaigns before checking audience permissions, template quality, account limits and Meta policy.
- API includes `POST /api/customers/:id/optout` to suppress a customer and cancel pending jobs, and `POST /api/campaigns/:id/stop` to stop a campaign and cancel queued jobs.

## Release checklist (must be completed by operator)
1. Use a unique long JWT secret and change PostgreSQL credentials; store Meta token only in server secret manager / environment, never in APK or frontend.
2. Put API and dashboard behind HTTPS; restrict CORS to exact dashboard origin; configure firewall so PostgreSQL is not public.
3. Implement and test Meta webhook `X-Hub-Signature-256` validation against the raw request body before production; the included webhook currently stores events but does not cryptographically verify them.
4. Add admin-only first-user provisioning or disable public registration after account setup; add password reset, session revocation, audit logging, encrypted backups and data-retention controls.
5. Test migration with a copy of v2.4 JSON backup first. The cloud import maps customer name/phone/consent/optout/labels/notes only; legacy campaigns, message templates, lists, follow-up state and analytics are not yet migrated automatically.
6. Run API and worker separately, monitor queue and Meta delivery webhooks, and verify stop/opt-out behavior. Queue status means submitted to Meta, not guaranteed delivered.
7. Android APK is built after hosting/PWA config: in `web`, run `npm install`, `npx cap add android`, `npx cap sync android`, open Android Studio and build/sign. No APK is included until this build and signing are completed on a configured Android toolchain.

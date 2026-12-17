# Smart WhatsApp Campaign Manager — v3 Cloud/Mobile Upgrade

This package starts the upgrade of the supplied v2.4 project into an Android-installable PWA + backend API + PostgreSQL + official WhatsApp Cloud API queue worker.

**Data safety:** the v2.4 app is copied intact under `web/`; its LocalStorage key `swcm_local_v1` remains unchanged. Keep the original ZIP and make a JSON backup before migrating. The new cloud database is separate; it does not automatically reach into a browser's LocalStorage.

See `docs/DEPLOY-AND-MIGRATE.md` for setup, migration, Meta configuration and APK build. `docs/legacy-v2.4.md` preserves the original feature/limitation notes.

## Mobile-friendly cloud console (new)
Open `web/cloud.html` from the deployed web root. It provides Arabic login/register, customer CSV import, campaign creation/listing and queue action. Configure reverse proxy so `/api` routes to the Express service and static HTML is served on the same HTTPS origin. This is a functional starter UI; before public production, complete security review and add UI-level role controls.
\n\n## v3.2 updates\n- Registration returns a 12-hour JWT for immediate console login.\n- Worker atomically claims jobs as `processing` and respects campaign schedule, reducing duplicate pickup.\n- `submitted` means accepted by Meta API, not delivered/read; delivery state requires verified Meta webhook reconciliation.\n- Before production: implement Meta webhook signature verification, consent audit/source, privacy policy, monitoring, backup/restore tests and review tenant security.\n

## Android build helper
- Windows: `powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1`
- Linux/macOS: `./scripts/build-android.sh`
- Arabic instructions: `docs/ANDROID-NEXT-STEPS-AR.md`
- The helper configures the deployed HTTPS dashboard URL and creates/syncs the Capacitor Android project. It does not sign or publish an APK automatically.


## GitHub Android build
See `GITHUB-ANDROID-AR.md`. GitHub Actions builds a debug APK artifact after files are committed to the repository.

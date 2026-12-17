# WhatsApp Cloud API — setup and safe operation

## What automatic/background means
The Android app is a control panel. Actual campaign delivery is performed by the server-side worker through the official WhatsApp Cloud API, so the phone screen may be off and the Android app may be closed. This does not automate the normal WhatsApp Business phone app.

## Before enabling sending
1. Copy `server/.env.example` to `server/.env`.
2. Replace the database password and JWT secret with unique strong values.
3. Keep `CAMPAIGNS_PAUSED=true` while configuring Meta.
4. Add the Meta access token and registered WhatsApp phone-number ID on the server only. Never put them in the APK or browser.
5. Configure an HTTPS domain, Meta webhook, business account, phone number and approved message templates.
6. Verify the audience has documented opt-in. A phone number or imported contact is not consent.
7. Test with a small internal/test audience and inspect Meta delivery and quality results.

## Safety controls added to the worker
- Re-checks consent and opt-out immediately before each send.
- Rejects malformed international phone numbers and missing templates.
- Uses a fixed minimum interval; it does not randomize behavior to evade platform controls.
- Does not automatically retry rejected sends.
- Stops a campaign when Meta returns quality/rate protection codes 130429 or 131048.
- Stops a campaign after the configured number of failed jobs (default 3) and cancels remaining queued jobs.
- `CAMPAIGNS_PAUSED=true` is a server-wide emergency pause. Set it to `false` only after testing and reviewing policy/account quality. Restart the worker container/process after changing this environment variable.
- A worker accepted/submitted response is not proof of delivery or reading. Delivery confirmation requires webhook signature verification and reconciliation, which remains a production prerequisite.

## Screen-off behavior
When deployed, the server worker runs independently of the phone. Turning the phone screen off does not pause the server worker. If the Android app itself is used with the regular WhatsApp Business app, it cannot send silently in the background; user confirmation remains required.

## Important
No tool can guarantee that an account will never be restricted. Use official APIs, opt-in, approved templates, opt-out handling and Meta's current messaging limits. Do not use unofficial WhatsApp Web automation, accessibility scripts, device spoofing or randomized anti-detection tactics.

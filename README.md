# Tavola

Use Node.js 24. Run `npm start` here and open http://127.0.0.1:3210 and /admin. On a fresh checkout, run `npm ci` before starting. The first local start generates a private random password in data/password. Copy it with `pbcopy < data/password`. Use the same hostname throughout. Run `node test.js` to test against a temporary database. Run `node preview.js` to regenerate the offline sample from seed.js.

## Before launch

- Replace the fictional restaurant, offer, reviews, hours, pricing, dietary labels and generated images. Remove any unverified reviews. Set the full address, actual restaurant delivery listing URLs, Instagram URL and international numbers in admin. Test each link. Unconfigured partners link to their homepage. Add exact listing URLs to enable direct ordering.
- INR and India time are assumed. Hours are descriptive. Requests can include off-hours times and require staff review for capacity, opening hours and dates. Keep admin open and signed in for 15-second polling and optional desktop notifications. Background browser throttling can delay alerts. Table numbers are optional. Only identical start times for the same assigned table are blocked, so check dining durations manually. If email is unavailable, contact guests directly. There are no payments, delivery integrations beyond links, or live table inventory.
- Use one Node process with persistent writable DATA_DIR, HTTPS reverse proxy, HOST appropriate for your host, PORT, NODE_ENV=production, ORIGIN set to the exact public HTTPS origin without trailing slash and a unique long random ADMIN_PASSWORD in the hosting secret store. Route traffic only to Node. Never serve the project directory. Sessions reset on restart. Limit requests by client IP at the proxy, configure body limits and adjust the in-process rate limiter for shared proxy addresses before taking traffic.
- Back up the SQLite database using SQLite online backup and copy uploaded JPEGs. Establish retention for customer details and unused images, publish your privacy information and restrict admin access. Verify on mobile, exercise real submissions and restore a backup before opening. Download and scan the menu QR after setting the public origin. Local QR links point to localhost.
- QR encoder adapted from Project Nayuki via qrcode.react 3.2.0. See QR-LICENSE.

## Guest email and PDF reports

Enable Google 2-Step Verification and create an app password at https://myaccount.google.com/apppasswords. On macOS run `npm run mail:setup` and enter the Gmail sender address and app password at the hidden prompt. The script verifies sign-in before saving GMAIL_USER and GMAIL_APP_PASSWORD to .env, replacing obsolete mail settings. Restart the server. Use `npm run mail:check` to verify without sending. On other systems set those two environment variables directly. Never use your regular Google password.

Saving a new confirmation or decline emails the guest. Adding a missing address to a decided request sends that decision. Pending, deletion and table-only edits do not send messages. Existing failures require manual retry. Gmail acceptance does not guarantee inbox delivery. Check Sent before retrying after a timeout because SMTP does not guarantee duplicate suppression.

Select the visit date in admin, then Export PDF. All saved requests for that date are included regardless of inbox filter. The image-based A4 report contains guest contact details. Restrict access and delete it when no longer needed.

## Assistant and guest cancellations

The rule-based assistant reads the public restaurant data on each question. It processes questions locally in the browser. It does not store conversations or send questions to an AI provider. Set the full street address, WhatsApp number and phone in Restaurant settings. Booking suggestions only prefill fields. Guests review and submit the usual form.

Confirmed emails include a private, single-use cancellation link valid until the visit starts. Opening it does not cancel the booking. A guest must explicitly confirm. Cancelled requests remain visible under Cancelled in admin and release the assigned time. Do not forward booking links. Older emails cannot gain new links automatically.

For guests outside this computer set ORIGIN to the deployed HTTPS site URL without a trailing slash before sending confirmations. Local links default to 127.0.0.1. Guests can reply to the Gmail sender to request staff assistance. Check the inbox manually.

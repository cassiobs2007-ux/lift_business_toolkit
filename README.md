# LIFT Business Toolkit — installable pilot (v1)

This is the original LIFT toolkit packaged as a progressive web app (PWA).
The application still stores your business records locally in the browser.
The app files are cached for offline use; financial records are not uploaded
or synchronized. No accounting calculations, activity forms or reports have
been redesigned. The Settings & data screen now shows offline readiness and
updated privacy guidance.

## Publish for testing

1. Extract the ZIP. Use the files inside its directory, preserving the icons/
   folder and all filenames. Do not open index.html from Downloads as the
   installation method: browser security rules prevent service workers on
   file:// URLs.
2. On GitHub, create a new public repository (for example lift-business-toolkit).
   Upload index.html, manifest.json, pwa.js, sw.js, and the complete icons/
   folder at its root. The README and .nojekyll can also be uploaded. Never
   upload a business JSON backup or any real student records.
3. Open the repository's Settings > Pages. Select Deploy from a branch,
   choose the main branch and /(root), and save. Wait until GitHub shows the
   published HTTPS URL. Copy that URL to your phone.
4. Open the URL in Chrome (Android) or Safari (iPhone). Visit Settings & data
   inside LIFT and wait for "Ready to use offline on this device."
5. In Android Chrome use Install app / Add to Home screen. In iPhone Safari
   open the Share or Page menu, select Add to Home Screen, and enable Open
   as Web App if offered. Follow the prompts.
6. Open the installed icon while online, confirm offline readiness in the
   installed app itself, and then disconnect all internet connections. Reopen
   it, create a test business, record a sale, close it fully, reopen and verify
   the data. Test each actual phone before relying on it.

## Existing records and privacy

A local HTML file and a hosted app have different storage locations; an
installation may also have a separate browser storage context. Export a JSON
backup from the existing toolkit, then import it from Settings & data in the
installed app. Confirm the balances. Repeat for each workspace you need.
CSV is for inspection, not a complete restore.

Backups contain readable business data. Treat them as private. Keep a
separate copy (ideally on a second device or other secure location) and
export regularly. Browser storage may be erased, the device may be lost, and
some devices may limit storage. This first conversion intentionally retains the
existing localStorage data model; it does not provide encryption or cloud sync.
The host can receive normal website access information such as an IP address.

## Updating the app later

Keep the same HTTPS URL and app scope. Do not remove or rename the app.
Before deploying, test the new files and update the cache version in sw.js
(e.g., v1 to v2). Existing installations acquire updates when online; an
updated worker waits for older app windows to close before taking over.
Back up financial records before installing a new release. Do not clear
browser/site data in order to update. Always test a restore and offline launch.

## Local desktop testing (optional)

From the extracted directory, run `python -m http.server 8000` and open
http://localhost:8000/ in Chrome. Localhost is a browser exception to the HTTPS
requirement. A phone opening a computer's plain HTTP LAN address is NOT
equivalent. Hosting over HTTPS is recommended for testing on phones.

## Pilot verification status

The conversion passed JavaScript syntax checks and manifest/icon file checks.
The service-worker install, activate and offline routing logic was tested using
simulated browser Cache Storage with a real local HTTP server that was then
stopped; unrelated requests and caches were left untouched. A credit-sale
accounting smoke test passed, and the ledger engine is unchanged from the
original. This environment did not have a working Chromium executable, so
real-browser installability, actual offline caching and cold-restart retention
remain unverified. Do the live phone test above before sharing the app.

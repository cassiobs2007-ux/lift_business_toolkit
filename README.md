# LIFT Business Toolkit — version 2.0

Offline-first business records, decision tools and LIFT learning resources.
The original ledger, calculators, data keys and JSON backup format are intact.

## What's new

- Toolkit presets: Essential (sales, costs, cash and Coach), Business
  (adds stock, credit, pricing, break-even and marketing), Complete (all nine
  optional modules), and custom individual module combinations. Configure
  through Settings & data > Customize features. The original demo and existing
  businesses stay Complete unless the owner selects another preset.
- All historic activity, products, balances and plans remain accessible;
  hiding a tool is not a deletion. The Guide and Coach can open a hidden tool.
  Essential's new untracked sales use an amount rather than quantity/price;
  previously tracked products and transactions retain the original fields and
  credit/part-payment fields remain accessible.
- Business Coach: compares completed months or equal elapsed days (minimum
  seven days for a partial month). A prior period must start on or after the
  business opening date. Margin alerts require recorded sales and costs in
  both periods. Default margin threshold is 5 percentage points (adjustable),
  revenue decline 20%, recorded unit cost increase 10%; cost-pressure checks
  look for 15% cost growth and at least 10 points faster growth than revenue.
  Cash, due bills, stock, forecast and campaign insights use their own
  available evidence. Undated campaigns are clearly labeled.
- Each finding explains the observed change, asks questions rather than
  making unsupported diagnoses, connects to a LIFT lesson, and provides
  actionable links. New priority findings after a saved activity show an
  in-app message. Review state and preferences are stored locally in the
  business backup. There are no server-based or background push notifications.
- Guide & glossary contains thirteen short lessons based on LIFT class
  concepts, along with practical exercises. Interactive strategy worksheets
  and business goals/monthly reviews are future work. Automatic sales-vs-
  break-even alerts need an explicit product/volume plan and are not yet
  implemented.
- Untracked stock can distort recorded earnings and margin. The dashboard and
  advanced reports flag that limitation instead of implying that cash-book
  results are necessarily actual profit.

## Updating an installed v1 app

Keep the same URL and storage. Back up your records in Settings & data.
Open LIFT while online so the new service worker can download the updated
files. Close all LIFT windows/tabs, then reopen while online. Settings & data
should show App version 2.0. The service worker update never deletes the
localStorage records. An old cached version can remain active until its
windows have closed. After updating, confirm your records, check the new
version and test airplane mode again.

## Publish for testing

1. Extract the ZIP. Use the files inside its directory, preserving the icons/
   folder and all filenames. Do not open index.html from Downloads as the
   installation method: browser security rules prevent service workers on
   file:// URLs.
2. On GitHub, create a new public repository (for example lift-business-toolkit).
   Upload index.html, manifest.json, pwa.js, coach.js, sw.js, and the complete icons/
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
(e.g., v2 to v3). Existing installations acquire updates when online; an
updated worker waits for older app windows to close before taking over.
Back up financial records before installing a new release. Do not clear
browser/site data in order to update. Always test a restore and offline launch.

## Local desktop testing (optional)

From the extracted directory, run `python -m http.server 8000` and open
http://localhost:8000/ in Chrome. Localhost is a browser exception to the HTTPS
requirement. A phone opening a computer's plain HTTP LAN address is NOT
equivalent. Hosting over HTTPS is recommended for testing on phones.

## Release verification

20 Node test groups passed: accounting engine identity, 14 page render
smoke tests using a DOM/storage stub, feature switches and stored preferences,
legacy backup compatibility, simplified/new and historical credit sales, basic
financial calculations, reviewed insights, threshold changes, equal elapsed
day comparisons, missing-data handling and dated bills. The service worker
was separately checked using a real local HTTP server and simulated browser
Cache Storage, including all eight required files after server shutdown.
These tests do not replace actual device installation/offline testing.

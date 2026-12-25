# ProsperSeed 4.3

An offline-first bookkeeping and learning app for small businesses. The original
ledger, workspace keys, app address, manifest identity and v1 JSON envelope stay
the same. Keep using the same browser or installed app. Nothing needs to be
uploaded to use the toolkit.

## Moving from LIFT Business Toolkit to ProsperSeed

This release brings the green seed logo to setup, navigation and the phone
icon. The lessons and worksheets keep their LIFT attribution. The app uses
the same on-device records and opens older JSON backups. New exports use
ProsperSeed in their filenames. The internal backup format identifier stays
`LIFT-Business-Toolkit` so earlier versions can still read them.

## Editing and restarting

- On **Overview**, tap **Edit profile** next to the business name, or open
  **Settings & data → Edit business profile**. Edit the name, business type,
  what you sell, country, currency label or goal. Changing the currency label
  leaves the amounts as entered. Use **Edit opening balances** separately to
  correct the opening date, stock or amounts. Demo edits affect only the demo.
- Open **Settings & data → Restart ProsperSeed**. **Restart and keep records**
  reopens the welcome screen. Choose **Open my business** to resume. If
  changes only exist in memory, ProsperSeed shows the welcome screen in the same
  session. Export those changes before closing the app.
- **Reset all ProsperSeed data** opens a separate confirmation. Even from the demo
  this option includes the real business in this browser. Download the
  backups you need and check that you have them. Tick the acknowledgement
  and select **Delete all data and restart** only to start fresh. This
  removes both workspaces and resets language and startup preferences.
  The installed app, offline files and previously downloaded backups remain.
  **Reset workspace** continues to affect only the current workspace.

## First launch in 4.1

New visitors choose **Set up my business** or **Try the demo**. The setup
questions are available in all four languages. Business details stay in
memory until the final review is confirmed. Closing the page before that
discards the draft. An empty opening cash field means zero. Income, costs,
goals and sample records are never copied from the demo.

A saved business opens in the last workspace used. Older demo-only visitors
see the choice once because previous versions started the demo automatically.
After an explicit demo choice the app remembers it. Open the app with
`#welcome` at the end of the URL to see the choices again in a new tab.
If business data already exists, the first option opens it. It cannot set
up a second business or overwrite the first one.

## Guided help and language in version 4

- Select **Walk me through** (**Guide** on narrow screens) on any page.
  The tour highlights controls, uses the current review tab, and skips missing
  tools. Use Back, Next and Finish, or the arrow keys and Escape. Closing the
  tour returns to the original position without writing any transactions.
- Use the globe for English, Krio, Kiswahili or Twi. The choice stays in this
  browser separately from the business and the backup. The same language
  applies to both workspaces. Currency labels, amounts and exports are unchanged.
- Guided steps, core controls, and glossary examples are bundled for offline use.
  Some longer course material, messages and technical notes remain in English.
  The new translations are drafts for review by fluent speakers before teaching.
- To edit a tour, update the target selector, label and four descriptions in
  `walk.js`. Keep labels and translated controls together in `language.js`.
  Never translate stored values or use translated labels as form keys.

## Updating an installed copy

1. Export a JSON backup in **Settings & data**. Keep real business records private.
2. Open ProsperSeed online to let it fetch the update. If the old layout is still
   visible, finish any open entries, close the app and reopen it while connected.
3. The header shows **v4.3**. Tap it for offline status and **Check for updates**.
   New files activate after the full shell downloads. An already open page
   keeps its current form and code until a reload. Choose **Apply update** when
   ready if the app offers it. Never clear site data to update the app.
4. Confirm the balances and test again in airplane mode on your own device.

## A first walkthrough

- In the demo, open **Monthly review**. Its target amounts are illustrative
  until edited. New live businesses have no targets. Leave out any goal you
  do not want. Use **Plan next month** to copy targets into a new month.
- Open **Margin changes**, select a cost and experiment with the amount. Each
  category's impact equals its previous share of sales minus its current share,
  in percentage points. Impacts add to the margin change before rounding. A
  change is evidence to investigate, not proof of a specific cause.
- Under **What if?**, adjust sales and cost totals independently. Selecting
  a tracked product uses average selling price, weighted stock cost per unit and
  units sold. Other products and expenses are held fixed. These tests create no
  transactions or predictions of demand. Current comparisons use equal elapsed
  days with a minimum of seven and a full prior baseline. Monthly results use
  entries through today, even when the comparison has fewer days.
- Try **Check cash count**. Count business cash, the bank balance and mobile
  money as of a chosen day. Differences never create adjustments. Save a note
  and a follow-up step. A date appears in ProsperSeed only. No push messages are sent.
- One product plan per month can be linked from Break-even or the review.
  Only units sold for that product count. Assign a realistic share of fixed
  costs and include variable costs besides inventory. With comparable records,
  the Coach can flag a completed month below the planned break-even volume.
- **Guide & glossary** contains eight reusable worksheets per workspace.
  Save partial answers, optionally send an action to the monthly review, or
  export the worksheets and reviews as CSV. A JSON backup contains all of these.
- Essential keeps everyday records simple. Business enables stock, credit,
  pricing, break-even and marketing. Complete enables all nine optional tools.
  Customize these in Settings without deleting records. Guide and Coach can
  also open hidden tools on demand.

## Data and privacy

Records stay in localStorage without encryption. Other people using the same
browser profile can see them. A new browser, a different URL, a separate
installation, clearing storage or losing the device can make records inaccessible.
Export a private JSON backup regularly, especially before changing devices.
Restore it in the matching workspace (demo or business) and verify your data.
CSV exports are for analysis and do not contain a complete backup. No cloud
sync or automated backup is provided. The host can see normal web requests.
Do not enter payment credentials. Untracked inventory and missing costs can
distort recorded profit and margin.

## Release and testing

Serve the repository root with HTTPS and preserve the complete icons folder.
For development use `python -m http.server 8000` and `http://localhost:8000/`.
A downloaded HTML file alone cannot install the offline service worker.

1. Update the release in `sw.js` and `LIFT_COACH_VERSION` in `coach.js` before
   publishing any code change. Use a fresh cache version for each release.
2. Run `node tests/refresh-shell.mjs` after edits. This regenerates the integrity
   checks for all cached files. Mismatched files prevent a partial update.
3. Run `node tests/review.mjs` and `node tests/offline.mjs`. These checks
   use simulated storage and UI. They cover the ledger, scenarios, profile
   edits, backup integrity, restart safeguards and offline loading.
4. Publish all files together to the Pages branch. Test the live upgrade from
   an earlier version, offline readiness, entry, review and a backup restore on
   the target devices. Never commit business data to the public repository.


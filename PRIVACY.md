# Privacy

Offer Focus is built so that your offer numbers never leave your device.

## What the app does with your data

- **Calculates in the browser tab.** There is no server, no account and no sign-in.
- **Saves your offers only in your browser.** They are there when you come back. They sit in this
  browser's local storage, under one key (`offer-focus`): your offers, the ones you compare, their
  status, your settings and your memo notes. No cookies, no sessionStorage, no IndexedDB. The
  made-up sample offers are not saved unless you add them to your own list.
- **"Clear my data" deletes them.** It is on My offers. Clearing this site's data in the browser does
  the same. A private window forgets them when it closes.
- **Know who else can see them.** Anyone who uses the same browser profile can open them, so clear
  them on a shared computer. Browsers share local storage between all pages on one web address, so
  other pages on the site that hosts Offer Focus could technically read them.
- **If saving fails, it says so.** When the browser blocks storage or has no room, the app tells you
  and warns before you close the tab. "Save to file" still works.
- **Sends nothing.** The built page contains a Content-Security-Policy that sets
  `default-src 'none'` and `connect-src 'none'`. The browser itself then refuses any request the
  page might try to make. Fonts and code are inside the single HTML file.
- **Files are yours.** "Save to file" downloads a small JSON file to your device. "Open file"
  reads it back in the tab. Nothing is uploaded.
- **A share link carries the numbers itself.** "Copy link" writes the compared offers into the part of
  the address after `#`, which browsers do not send to servers. Anyone who has the link can read them.
  Company names are left out unless you turn them on. Dates, ratings, status, notes and the market
  figure are never in it. Opening one saves nothing and does not touch your own offers.
- **Sharing is your choice.** The results card, the memo and the emails are created on your
  device. They go wherever you send them. The card hides company names unless you turn them on.

## Check it yourself

1. Open the app, then open your browser's developer tools (F12) and the **Network** tab.
2. Use the app: type offers, switch views, save the image.
3. No requests appear after the page has loaded.
4. In the **Application** tab, Cookies and Session Storage are empty. Local Storage holds one item,
   `offer-focus`, once you have typed an offer.
5. Press **Clear my data** on My offers. That item is gone.

Checked on 2026-12-22 in an automated run: zero network requests, zero cookies, one stored item
after entering an offer, and none after "Clear my data".

## Links

The "Sources" section links to government websites. Those links open in a new tab only when you
click them, with no referrer.

## Demo data

The four sample offers are fictional. The companies do not exist. No real person's offer is in
this project.

## If this is ever hosted

A web host can see ordinary request logs (IP address, time, page). Offer Focus itself adds no
tracking. If a feedback link is set, it opens a separate page run by another service; no offer data is
added to the link.

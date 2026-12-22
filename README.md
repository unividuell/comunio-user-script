# comunio-user-script

A user script that brings back features of the old [Comunio](https://www.comunio.de) website after its relaunch.

## Features

### Straight to the news

Opening `https://www.comunio.de/` while logged in leads directly to the news instead of the landing page. Logged-out visitors still see the landing page, and an expired login leads back to it.

### Transfer times

Shows the time of immediate sales to the computer in the news again, as a prefix to the transfer line:

> HH:MM — *player* moves for *price* from *manager* to Computer.

The time comes from the `immediateTransferTime` field, which the Comunio API still delivers. The script reads along the news response the page loads anyway. It makes no requests of its own and needs no access to your login.

Purchases from the computer get no time: they are processed together at the nightly transfer time, which the news already shows in its header.

### All matches on the player page

Shows all matches of a player, including the season selector, directly in the match overview of the player page. The "show all matches" dialog is no longer needed.

The site renders the full match list only inside that dialog. The script opens it invisibly, copies its content onto the page and closes it again. Clicks on the copy are replayed on the real dialog, so match reports, match statistics and the season switch keep working.

### Price-performance chart on the player page

Adds the chart "market value vs. points per game" from [com-analytics.de](https://www.com-analytics.de/player_value) for the player's position to the player page, above the status card: at the top of the left column, or of the "Performance" tab in narrow windows. The current player is highlighted; hovering a point shows name, market value and points per game. Players above the trend line offer good value for money.

com-analytics.de leaves out injured players and players who played less than 50 % of the possible matches; for them the chart shows a note instead of a highlight.

### Price-performance on the transfer market

Shows for every player on the transfer market, both for sale and your own, how far they are above or below the com-analytics.de trend line of their position, in points per game:

- `▲ +1.2` above the line: scores more than expected for the market value
- `≈ +0.1` on the line: at most 0.25 points per game away from it
- `▼ −0.8` below the line: scores less than expected for the market value
- `–` not rated by com-analytics.de

Hovering the rating shows the actual and the expected points per game.

### Data from com-analytics.de

Chart and market ratings share one copy of the data. It is loaded without cookies and cached in the browser for one hour, across all tabs. After a failed request the script waits ten minutes before it tries again, and keeps using the older data meanwhile.

## Installation

1. Install a user script manager:
   - Chrome, Edge, Brave: [Tampermonkey](https://www.tampermonkey.net/). In recent Chrome versions, enable "Allow User Scripts" for the extension.
   - Firefox: [Violentmonkey](https://violentmonkey.github.io/)
2. Open the script's raw link; the manager offers to install it:
   [Install comunio.user.js](https://raw.githubusercontent.com/unividuell/comunio-user-script/main/dist/comunio.user.js)
3. Reload comunio.de.

The manager fetches updates from this repository automatically. On installation it asks to allow requests to `www.com-analytics.de`, which the price-performance features need.

## Development

Each feature lives in its own file; `build.js` bundles them into the one installable script.

```
src/
  meta.js                 user script metadata block (name, version, matches, ...)
  lib/
    page.js               helpers: page window, language prefix, page changes
    api.js                reads along the page's own API responses
    player-values.js      com-analytics.de data with a one-hour cache
  features/
    home-redirect.js      start page to news when logged in
    transfer-time.js      transfer times in the news
    all-matches.js        all matches on the player page
    player-value-chart.js price-performance chart on the player page
    market-value-rating.js price-performance on the transfer market
build.js                  bundles src/ into dist/comunio.user.js
dist/comunio.user.js      generated, installable script (committed, served via raw URL)
```

After changing anything in `src/`:

1. Bump `@version` in `src/meta.js`, otherwise user script managers do not pick up the update.
2. Run `npm run build` (or `node build.js`). No dependencies needed.
3. Commit `src/` and `dist/` together.

To add a feature, create a self-contained IIFE in `src/features/` and add its file name to `FEATURES` in `build.js`. The bundle wraps libraries and features in one scope, so features can use the helpers from `src/lib/` directly. It runs at `document-start`: wait for the DOM with `onDomReady` or `onPageChange` before touching it, and register `onApiResponse` listeners synchronously at start-up.

## License

[MIT](LICENSE)

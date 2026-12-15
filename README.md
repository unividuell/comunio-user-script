# comunio-user-script

A user script that brings back features of the old [Comunio](https://www.comunio.de) website after its relaunch.

## Features

### Transfer times

Shows the time of immediate sales to the computer in the news again, as a prefix to the transfer line:

> HH:MM — *player* moves for *price* from *manager* to Computer.

The time comes from the `immediateTransferTime` field, which the Comunio API still delivers. The script reads along the news response the page loads anyway. It makes no requests of its own and needs no access to your login.

Purchases from the computer get no time: they are processed together at the nightly transfer time, which the news already shows in its header.

### All matches on the player page

Shows all matches of a player, including the season selector, directly in the match overview of the player page. The "show all matches" dialog is no longer needed.

The site renders the full match list only inside that dialog. The script opens it invisibly, copies its content onto the page and closes it again. Clicks on the copy are replayed on the real dialog, so match reports, match statistics and the season switch keep working.

## Installation

1. Install a user script manager:
   - Chrome, Edge, Brave: [Tampermonkey](https://www.tampermonkey.net/). In recent Chrome versions, enable "Allow User Scripts" for the extension.
   - Firefox: [Violentmonkey](https://violentmonkey.github.io/)
2. Open the script's raw link; the manager offers to install it:
   [Install comunio.user.js](https://raw.githubusercontent.com/unividuell/comunio-user-script/main/dist/comunio.user.js)
3. Reload comunio.de.

The manager fetches updates from this repository automatically.

## Development

Each feature lives in its own file; `build.js` bundles them into the one installable script.

```
src/
  meta.js                 user script metadata block (name, version, matches, ...)
  features/
    transfer-time.js      transfer times in the news
    all-matches.js        all matches on the player page
build.js                  bundles src/ into dist/comunio.user.js
dist/comunio.user.js      generated, installable script (committed, served via raw URL)
```

After changing anything in `src/`:

1. Bump `@version` in `src/meta.js`, otherwise user script managers do not pick up the update.
2. Run `npm run build` (or `node build.js`). No dependencies needed.
3. Commit `src/` and `dist/` together.

To add a feature, create a self-contained IIFE in `src/features/` and add its file name to `FEATURES` in `build.js`. The bundle runs at `document-start`, so a feature that touches the DOM has to wait for `DOMContentLoaded` itself.

## License

[MIT](LICENSE)

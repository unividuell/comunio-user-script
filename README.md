# comunio-user-script

User scripts that bring back features of the old [Comunio](https://www.comunio.de) website after its relaunch.

## Scripts

### Transfer times

[`comunio-transfer-time.user.js`](comunio-transfer-time.user.js)

Shows the time of immediate sales to the computer in the news again, as a prefix to the transfer line:

> HH:MM — *player* moves for *price* from *manager* to Computer.

The time comes from the `immediateTransferTime` field, which the Comunio API still delivers. The script reads along the news response the page loads anyway. It makes no requests of its own and needs no access to your login.

Purchases from the computer get no time: they are processed together at the nightly transfer time, which the news already shows in its header.

### All matches on the player page

[`comunio-all-matches.user.js`](comunio-all-matches.user.js)

Shows all matches of a player, including the season selector, directly in the match overview of the player page. The "show all matches" dialog is no longer needed.

The site renders the full match list only inside that dialog. The script opens it invisibly, copies its content onto the page and closes it again. Clicks on the copy are replayed on the real dialog, so match reports, match statistics and the season switch keep working.

## Installation

1. Install a user script manager:
   - Chrome, Edge, Brave: [Tampermonkey](https://www.tampermonkey.net/). In recent Chrome versions, enable "Allow User Scripts" for the extension.
   - Firefox: [Violentmonkey](https://violentmonkey.github.io/)
2. Open a script's raw link; the manager offers to install it:
   - [Install comunio-transfer-time.user.js](https://raw.githubusercontent.com/unividuell/comunio-user-script/main/comunio-transfer-time.user.js)
   - [Install comunio-all-matches.user.js](https://raw.githubusercontent.com/unividuell/comunio-user-script/main/comunio-all-matches.user.js)
3. Reload comunio.de.

The manager fetches updates from this repository automatically.

## License

[MIT](LICENSE)

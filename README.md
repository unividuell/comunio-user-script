# comunio-user-script

User scripts that bring back features of the old [Comunio](https://www.comunio.de) website after its relaunch.

## Scripts

### Transfer times

[`comunio-transfer-time.user.js`](comunio-transfer-time.user.js)

Shows the time of immediate sales to the computer in the news again, as a prefix to the transfer line:

> HH:MM — *player* moves for *price* from *manager* to Computer.

The time comes from the `immediateTransferTime` field, which the Comunio API still delivers. The script reads along the news response the page loads anyway. It makes no requests of its own and needs no access to your login.

Purchases from the computer get no time: they are processed together at the nightly transfer time, which the news already shows in its header.

## Installation

1. Install a user script manager:
   - Chrome, Edge, Brave: [Tampermonkey](https://www.tampermonkey.net/). In recent Chrome versions, enable "Allow User Scripts" for the extension.
   - Firefox: [Violentmonkey](https://violentmonkey.github.io/)
2. Open the script's raw link; the manager offers to install it:
   [Install comunio-transfer-time.user.js](https://raw.githubusercontent.com/unividuell/comunio-user-script/main/comunio-transfer-time.user.js)
3. Reload the news page on comunio.de.

The manager fetches updates from this repository automatically.

## License

[MIT](LICENSE)

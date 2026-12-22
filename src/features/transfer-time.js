// Feature: transfer times
// Shows the time of immediate sales to the computer in the news again, as a
// prefix to the transfer line. The time comes from the immediateTransferTime
// field of the news API response, which the page loads anyway.

(function () {
  'use strict';

  const NEWS_URL = /api\.comunio\.de\/communities\/\d+\/users\/\d+\/news/;
  const BID_INFO = 'p[class*="main_bidInfo"]';
  const MARK = 'cuTransferTime';

  // Key "playerId|sellerId|price" -> "HH:MM"
  const times = new Map();

  const key = (playerId, sellerId, price) => `${playerId}|${sellerId}|${price}`;

  // Last number in the path:
  // "/bundesliga/<club>-<clubId>/<player>-<playerId>" -> playerId
  // "/game/info/user/<userId>" -> userId
  function parseId(href) {
    const m = href && href.split(/[?#]/)[0].match(/(\d+)\/?$/);
    return m ? m[1] : null;
  }

  function collect(json) {
    const groups = json && json.newsList && json.newsList.groups;
    if (!groups) return;
    for (const group of Object.values(groups)) {
      for (const entry of group.entries || []) {
        const msg = entry.message;
        if (!msg || typeof msg !== 'object') continue;
        for (const list of Object.values(msg)) {
          if (!Array.isArray(list)) continue;
          for (const t of list) {
            if (!t || !t.immediateTransferTime || !t.tradable) continue;
            times.set(key(t.tradable.id, t.from && t.from.id, t.price), t.immediateTransferTime);
          }
        }
      }
    }
    refresh();
  }

  function annotate() {
    if (!times.size) return;
    for (const p of document.querySelectorAll(BID_INFO)) {
      if (p.dataset[MARK]) continue;
      const links = [...p.querySelectorAll('a[href]')];
      const playerLink = links.find((a) => sitePath(a.getAttribute('href')).startsWith('/bundesliga/'));
      const sellerLink = links.find((a) => sitePath(a.getAttribute('href')).startsWith('/game/info/user/'));
      if (!playerLink || !sellerLink) continue;

      // Only sales to the computer have a time; all other rows find no match
      const priceSpan = playerLink.nextElementSibling;
      const price = priceSpan ? priceSpan.textContent.replace(/\D/g, '') : '';
      const time = times.get(key(
        parseId(playerLink.getAttribute('href')),
        parseId(sellerLink.getAttribute('href')),
        price,
      ));
      if (!time) continue;

      p.dataset[MARK] = '1';
      const span = document.createElement('span');
      span.className = 'cu-transfer-time';
      // Format: "HH:MM — <player> moves for …"
      span.textContent = `${time} — `;
      span.style.whiteSpace = 'nowrap';
      span.style.fontVariantNumeric = 'tabular-nums';
      p.insertBefore(span, p.firstChild);
    }
  }

  onApiResponse(NEWS_URL, collect);
  const refresh = onPageChange(annotate, 50);
})();

// ==UserScript==
// @name         Comunio: transfer times
// @namespace    https://github.com/unividuell/comunio-user-script
// @version      1.1.0
// @description  Shows the time of immediate sales to the computer in the Comunio news again.
// @license      MIT
// @homepageURL  https://github.com/unividuell/comunio-user-script
// @supportURL   https://github.com/unividuell/comunio-user-script/issues
// @updateURL    https://raw.githubusercontent.com/unividuell/comunio-user-script/main/comunio-transfer-time.user.js
// @downloadURL  https://raw.githubusercontent.com/unividuell/comunio-user-script/main/comunio-transfer-time.user.js
// @match        https://www.comunio.de/*
// @match        https://comunio.de/*
// @run-at       document-start
// @grant        none
// @inject-into  page
// ==/UserScript==

(function () {
  'use strict';

  // Key "playerId|sellerId|price" -> "HH:MM"
  const times = new Map();
  const NEWS_URL = /api\.comunio\.de\/communities\/\d+\/users\/\d+\/news/;
  const MARK = 'cuTransferTime';

  // ---------- 1. Read along the API's news responses ----------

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
    schedule();
  }

  function key(playerId, fromId, price) {
    return `${playerId}|${fromId}|${price}`;
  }

  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const p = origFetch.apply(this, arguments);
    try {
      const url = typeof input === 'string' ? input : input && input.url;
      if (url && NEWS_URL.test(url)) {
        p.then((res) => res.clone().json()).then(collect).catch(() => {});
      }
    } catch (e) { /* never break the page */ }
    return p;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    if (typeof url === 'string' && NEWS_URL.test(url)) {
      this.addEventListener('load', function () {
        try {
          const data = this.responseType === 'json' ? this.response
            : JSON.parse(this.responseText);
          collect(data);
        } catch (e) { /* ignore */ }
      });
    }
    return origOpen.apply(this, arguments);
  };

  // ---------- 2. Add the time to the transfer rows ----------

  // Last number in the path:
  // "/bundesliga/<club>-<clubId>/<player>-<playerId>" -> playerId
  // "/game/info/user/<userId>" -> userId
  function parseId(href) {
    const m = href && href.split(/[?#]/)[0].match(/(\d+)\/?$/);
    return m ? m[1] : null;
  }

  function annotate() {
    if (!times.size) return;
    const rows = document.querySelectorAll('p[class*="main_bidInfo"]');
    for (const p of rows) {
      if (p.dataset[MARK]) continue;
      const links = p.querySelectorAll('a[href]');
      const playerLink = [...links].find((a) => a.getAttribute('href').startsWith('/bundesliga/'));
      const fromLink = [...links].find((a) => a.getAttribute('href').startsWith('/game/info/user/'));
      if (!playerLink || !fromLink) continue;

      // Only sales to the computer have a time; all other rows find no match
      const playerId = parseId(playerLink.getAttribute('href'));
      const fromId = parseId(fromLink.getAttribute('href'));
      const priceSpan = playerLink.nextElementSibling;
      const price = priceSpan ? priceSpan.textContent.replace(/\D/g, '') : '';
      const time = times.get(key(playerId, fromId, price));
      if (!time) continue;

      p.dataset[MARK] = '1';
      const span = document.createElement('span');
      span.className = 'cu-transfer-time';
      // Format: "HH:MM — <player> moves for …"
      span.textContent = `${time} \u2014 `;
      span.style.whiteSpace = 'nowrap';
      span.style.fontVariantNumeric = 'tabular-nums';
      p.insertBefore(span, p.firstChild);
    }
  }

  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    // setTimeout instead of requestAnimationFrame: also runs in background tabs
    setTimeout(() => {
      pending = false;
      annotate();
    }, 50);
  }

  function startObserver() {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    schedule();
  }

  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver);
})();

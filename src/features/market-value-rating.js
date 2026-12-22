// Feature: price-performance on the transfer market
// Shows for every player on the transfer market how far they are above or
// below the com-analytics.de trend line, in points per game: "▲ +1.2" above,
// "≈ +0.1" on, "▼ −0.8" below the line. A dash marks players com-analytics.de
// does not rate. The rating sits below the points, on phones next to the owner
// or the name.

(function () {
  'use strict';

  const MARKET_PAGE = /^\/game\/market\/?$/;
  const CARD = '[class*="player_card_playerCard__"]';
  const NAME = 'a[class*="player_card_name"]';
  const POSITION = '[class*="player_position_playerPosition__"]';
  const POINTS = '[class*="player_card_totalPoints"]';
  // Phone layout: the points sit directly above the prices, without space below
  const COMPACT_POINTS = '[class*="player_card_statusAndPointsContainer"]';
  const OWNER_ROW = '[class*="player_card_thirdParagraphLeft"]';
  const NAME_ROW = '[class*="player_card_secondParagraphLeft"]';
  const BADGE = 'cu-mv-badge';
  // Up to this distance a player counts as being on the line; that is about a
  // quarter of all rated players
  const ON_LINE = 0.25;

  // UI texts follow the page language
  const TEXTS = {
    de: {
      above: 'über der Trendlinie', on: 'auf der Trendlinie', below: 'unter der Trendlinie',
      perGame: 'Punkte pro Spiel', expected: 'erwartet beim Marktwert',
      missing: 'Keine Bewertung: verletzt oder weniger als 50 % der möglichen Spiele absolviert.',
    },
    en: {
      above: 'above the trend line', on: 'on the trend line', below: 'below the trend line',
      perGame: 'points per game', expected: 'expected for the market value',
      missing: 'No rating: injured or played less than 50 % of the possible matches.',
    },
  };

  const style = document.createElement('style');
  style.textContent = `
    ${POINTS} > .${BADGE} { position: absolute; top: calc(100% + 3px); left: 50%; transform: translateX(-50%); }
    ${OWNER_ROW} > .${BADGE}, ${NAME_ROW} > .${BADGE} { flex-shrink: 0; align-self: center; margin-left: 8px; }
    .${BADGE} {
      font-size: 11px; line-height: 14px; font-weight: 700; white-space: nowrap;
      font-variant-numeric: tabular-nums; color: var(--color-font-secondary-in-dark, #CBCBCB);
    }
    [data-theme="light"] .${BADGE} { color: var(--color-font-secondary-in-light, #494A4B); }
    .${BADGE}[data-rating="above"] { color: var(--color-primary-lime, #A5F17C); }
    .${BADGE}[data-rating="below"] { color: #F2994A; }
    [data-theme="light"] .${BADGE}[data-rating="below"] { color: #B85C00; }
    .${BADGE}[data-rating="missing"] { opacity: 0.6; }
  `;

  function rate(data, type, name) {
    const line = data.lines[type];
    const entry = line && (data.values[type] || []).find((p) => p[2] === name);
    if (!entry) return { rating: 'missing' };
    const expected = playerValues.expected(line, entry[0]);
    const diff = entry[1] - expected;
    const rating = Math.abs(diff) <= ON_LINE ? 'on' : diff > 0 ? 'above' : 'below';
    return { rating, diff, points: entry[1], expected, marketValue: entry[0] };
  }

  function describe(result) {
    const lang = pageLanguage();
    const t = TEXTS[lang] || TEXTS.en;
    if (result.rating === 'missing') return { label: '\u2013', title: `${t.missing} (com-analytics.de)` };
    const signed = new Intl.NumberFormat(lang, {
      minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero',
    }).format(result.diff).replace('-', '\u2212');
    const two = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const symbol = { above: '\u25B2', on: '\u2248', below: '\u25BC' }[result.rating];
    return {
      label: `${symbol} ${signed}`,
      title: `${t[result.rating]}\n${two.format(result.points)} ${t.perGame}\n`
        + `${two.format(result.expected)} ${t.expected} ${new Intl.NumberFormat(lang).format(result.marketValue)}\n`
        + 'com-analytics.de',
    };
  }

  function render() {
    if (!MARKET_PAGE.test(sitePath(location.pathname))) return;
    const cards = document.querySelectorAll(CARD);
    if (!cards.length) return;
    const data = playerValues.get();
    if (data.state !== 'ready') return;

    for (const card of cards) {
      const points = card.querySelector(POINTS);
      const name = card.querySelector(NAME);
      const position = card.querySelector(POSITION);
      const type = position && (String(position.className).match(/(keeper|defender|midfielder|striker)Color/) || [])[1];
      if (!points || !name || !type) continue;

      // The own players on the market have no owner row
      const compact = points.closest(COMPACT_POINTS);
      const host = (compact && (card.querySelector(OWNER_ROW) || card.querySelector(NAME_ROW))) || points;

      // Rows are reused while scrolling and filtering: check who is shown
      const signature = [type, name.textContent.trim(), data.time, pageLanguage()].join('|');
      let badge = card.querySelector('.' + BADGE);
      if (badge && badge.parentElement === host && badge.dataset.signature === signature) continue;
      if (!badge) {
        badge = document.createElement('span');
        badge.className = BADGE;
      }
      if (badge.parentElement !== host) host.append(badge);
      // The site sets its font per element, not on the page
      badge.style.fontFamily = getComputedStyle(name).fontFamily;
      const result = rate(data, type, name.textContent.trim());
      const { label, title } = describe(result);
      badge.dataset.signature = signature;
      badge.dataset.rating = result.rating;
      badge.textContent = label;
      badge.title = title;
    }
  }

  onDomReady(() => document.head.appendChild(style));
  playerValues.onUpdate(onPageChange(render, 50));
})();

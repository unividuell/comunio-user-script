// Feature: price-performance chart on the player page
// Shows the chart "market value vs. points per game" from com-analytics.de for
// the player's position at the top of the player page's left column (above
// the status card) and highlights the current player.
//
// Data: the player_values and regression_lines variables embedded in
// https://www.com-analytics.de/player_value, loaded once per page session via
// GM_xmlhttpRequest without cookies. Players are matched by position and name,
// which com-analytics.de takes over from Comunio unchanged.

(function () {
  'use strict';

  const SOURCE_URL = 'https://www.com-analytics.de/player_value';
  const PLAYER_API = /api\.comunio\.de\/.*\/players\/\d+(?:[?#]|$)/;
  const PLAYER_PAGE = /^\/bundesliga\/[^/]+\/[^/]+-(\d+)\/?$/;
  const INFO_BOX = '[class*="player-info_infoContainer"]';
  const LEFT_COLUMN = '[class*="player-info_contentLeft"]';
  const BOX = 'cu-pv-box';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const LOG = '[comunio-user-script]';

  // UI texts follow the page language
  const TEXTS = {
    de: {
      title: 'Preis-Leistung',
      positions: { keeper: 'Torhüter', defender: 'Verteidiger', midfielder: 'Mittelfeld', striker: 'Sturm' },
      perGame: 'Punkte pro Spiel',
      loading: 'Lade Daten von com-analytics.de …',
      error: 'Die Daten von com-analytics.de konnten nicht geladen werden.',
      missing: 'fehlt im Diagramm: verletzt oder weniger als 50 % der möglichen Spiele absolviert.',
      caption: 'Marktwert gegen Punkte pro Spiel. Über der Trendlinie: gutes Preis-Leistungs-Verhältnis.',
    },
    en: {
      title: 'Price-performance',
      positions: { keeper: 'Goalkeepers', defender: 'Defenders', midfielder: 'Midfielders', striker: 'Strikers' },
      perGame: 'points per game',
      loading: 'Loading data from com-analytics.de …',
      error: 'Could not load the data from com-analytics.de.',
      missing: 'is missing from the chart: injured or played less than 50 % of the possible matches.',
      caption: 'Market value vs. points per game. Above the trend line: good value for money.',
    },
  };

  const lang = () => (document.documentElement.lang || 'de').slice(0, 2);
  const texts = () => TEXTS[lang()] || TEXTS.en;

  const style = document.createElement('style');
  style.textContent = `
    .${BOX} .cu-pv-headline { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .${BOX} .cu-pv-link { color: var(--color-primary-lime, #A5F17C); font-size: 12px; text-decoration: none; white-space: nowrap; }
    .${BOX} .cu-pv-body { position: relative; }
    .${BOX} .cu-pv-svg { display: block; overflow: visible; }
    .${BOX} .cu-pv-grid { stroke: currentColor; stroke-opacity: 0.12; }
    .${BOX} .cu-pv-tick { fill: currentColor; fill-opacity: 0.6; font-size: 10px; }
    .${BOX} .cu-pv-trend { stroke: currentColor; stroke-opacity: 0.5; stroke-width: 1.5; }
    .${BOX} .cu-pv-point { fill: transparent; stroke: currentColor; stroke-opacity: 0.5; stroke-width: 1.5; }
    .${BOX} .cu-pv-point:hover { stroke-opacity: 1; stroke-width: 2.5; }
    .${BOX} .cu-pv-current, .${BOX} .cu-pv-current:hover {
      fill: var(--color-primary-lime, #A5F17C); stroke: var(--color-primary-lime, #A5F17C); stroke-opacity: 1;
    }
    .${BOX} .cu-pv-label { fill: var(--color-primary-lime, #A5F17C); font-size: 12px; font-weight: 700; }
    .${BOX} .cu-pv-tip {
      position: absolute; z-index: 5; pointer-events: none; white-space: pre-line;
      transform: translate(-50%, calc(-100% - 10px)); padding: 6px 8px; border-radius: 6px;
      background: var(--color-bg-secondary, #262626); font-size: 12px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
    }
    .${BOX} .cu-pv-note { font-size: 12px; opacity: 0.7; margin-top: 8px; }
  `;

  // ---------- Data ----------

  // playerId -> { name, type } from the page's own player API responses
  const players = new Map();
  // { values: { keeper: [[marketValue, pointsPerGame, name], ...], ... },
  //   lines: { keeper: { slope, y_intercept }, ... } } once loaded
  let data = null;
  let loading = false;
  let failed = false;

  onApiResponse(PLAYER_API, (player) => {
    if (!player || !player.playerId || !player.type) return;
    players.set(String(player.playerId), { name: String(player.name).trim(), type: player.type });
    refresh();
  });

  function gmRequest(details) {
    if (typeof GM_xmlhttpRequest === 'function') return GM_xmlhttpRequest(details);
    if (typeof GM !== 'undefined' && GM.xmlHttpRequest) return GM.xmlHttpRequest(details);
    throw new Error('GM_xmlhttpRequest is not available');
  }

  // The page embeds both variables as single-line JSON literals
  function extractVar(html, name) {
    const m = html.match(new RegExp(`var\\s+${name}\\s*=\\s*(\\{[^\\n]*\\});`));
    return m ? JSON.parse(m[1]) : null;
  }

  function loadData() {
    if (data || loading || failed) return;
    loading = true;
    const done = (result) => {
      loading = false;
      if (result) data = result;
      else failed = true;
      refresh();
    };
    try {
      gmRequest({
        method: 'GET',
        url: SOURCE_URL,
        anonymous: true,
        timeout: 15000,
        onload: (res) => {
          try {
            const values = res.status === 200 && extractVar(res.responseText, 'player_values');
            const lines = values && extractVar(res.responseText, 'regression_lines');
            if (!values || !lines) throw new Error(`Unexpected response from ${SOURCE_URL}`);
            // Some names carry trailing spaces
            for (const list of Object.values(values)) {
              for (const p of list) p[2] = String(p[2]).trim();
            }
            done({ values, lines });
          } catch (e) {
            console.error(LOG, e);
            done(null);
          }
        },
        onerror: () => done(null),
        ontimeout: () => done(null),
      });
    } catch (e) {
      console.error(LOG, e);
      done(null);
    }
  }

  // ---------- Chart ----------

  function svg(tag, attrs, content) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    if (content !== undefined) el.textContent = content;
    return el;
  }

  // Round tick values covering min..max, always including 0
  function niceTicks(min, max, count = 5) {
    const low = Math.min(0, min);
    const raw = (max - low) / count;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / pow;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
    const ticks = [];
    for (let i = Math.floor(low / step); ticks.length === 0 || ticks[ticks.length - 1] < max; i++) {
      ticks.push(i * step);
    }
    return ticks;
  }

  function drawChart(body, list, line, current) {
    const t = texts();
    const numbers = new Intl.NumberFormat(lang());
    const compact = new Intl.NumberFormat(lang(), { notation: 'compact', maximumFractionDigits: 1 });
    const decimals = new Intl.NumberFormat(lang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    body.textContent = '';
    const width = Math.max(280, body.clientWidth);
    const height = Math.round(Math.min(320, Math.max(220, width * 0.55)));
    const m = { top: 12, right: 16, bottom: 28, left: 32 };
    const w = width - m.left - m.right;
    const h = height - m.top - m.bottom;

    // The trend line uses market values in millions
    const trendAt = (x) => line.y_intercept + line.slope * (x / 1e6);
    // Points per game can be negative, so the y axis may start below 0
    const xTicks = niceTicks(0, Math.max(...list.map((p) => p[0])) * 1.03);
    const xMax = xTicks[xTicks.length - 1];
    const yTicks = niceTicks(
      Math.min(...list.map((p) => p[1])),
      Math.max(...list.map((p) => p[1]), trendAt(xMax)) * 1.05,
    );
    const yMin = yTicks[0];
    const yMax = yTicks[yTicks.length - 1];
    const sx = (x) => m.left + (x / xMax) * w;
    const sy = (y) => m.top + h - ((y - yMin) / (yMax - yMin)) * h;

    const chart = svg('svg', { class: 'cu-pv-svg', width, height, viewBox: `0 0 ${width} ${height}` });
    for (const y of yTicks) {
      chart.append(svg('line', { class: 'cu-pv-grid', x1: m.left, x2: m.left + w, y1: sy(y), y2: sy(y) }));
      chart.append(svg('text', {
        class: 'cu-pv-tick', x: m.left - 6, y: sy(y), 'text-anchor': 'end', 'dominant-baseline': 'middle',
      }, numbers.format(y)));
    }
    for (const x of xTicks) {
      chart.append(svg('line', { class: 'cu-pv-grid', x1: sx(x), x2: sx(x), y1: m.top, y2: m.top + h }));
      chart.append(svg('text', {
        class: 'cu-pv-tick', x: sx(x), y: m.top + h + 16, 'text-anchor': 'middle',
      }, x === 0 ? '0' : compact.format(x)));
    }
    chart.append(svg('line', {
      class: 'cu-pv-trend', x1: sx(0), y1: sy(trendAt(0)), x2: sx(xMax), y2: sy(trendAt(xMax)),
    }));

    const tip = document.createElement('div');
    tip.className = 'cu-pv-tip';
    tip.hidden = true;
    const showTip = (p) => {
      tip.textContent = `${p[2]}\n${numbers.format(p[0])}\n${decimals.format(p[1])} ${t.perGame}`;
      tip.style.left = `${sx(p[0])}px`;
      tip.style.top = `${sy(p[1])}px`;
      tip.hidden = false;
    };

    // Draw the current player last, so it lies on top
    const isCurrent = (p) => !!current && p[2] === current.name;
    for (const p of [...list].sort((a, b) => isCurrent(a) - isCurrent(b))) {
      const point = svg('circle', {
        class: isCurrent(p) ? 'cu-pv-point cu-pv-current' : 'cu-pv-point',
        cx: sx(p[0]), cy: sy(p[1]), r: isCurrent(p) ? 6 : 3.5,
      });
      point.addEventListener('mouseenter', () => showTip(p));
      point.addEventListener('mouseleave', () => { tip.hidden = true; });
      point.addEventListener('click', () => showTip(p));
      chart.append(point);
    }

    const entry = list.find(isCurrent);
    if (entry) {
      const right = sx(entry[0]) < m.left + w * 0.7;
      chart.append(svg('text', {
        class: 'cu-pv-label', x: sx(entry[0]) + (right ? 10 : -10), y: sy(entry[1]) - 8,
        'text-anchor': right ? 'start' : 'end',
      }, entry[2]));
    }

    body.append(chart, tip);
    const note = document.createElement('div');
    note.className = 'cu-pv-note';
    note.textContent = entry || !current ? t.caption : `${current.name} ${t.missing}`;
    body.append(note);
  }

  // ---------- Box on the player page ----------

  function render() {
    const page = location.pathname.match(PLAYER_PAGE);
    const existing = document.querySelector('.' + BOX);
    const column = page && document.querySelector(LEFT_COLUMN);
    const cards = column ? [...column.children].filter((el) => el.matches(INFO_BOX) && !el.classList.contains(BOX)) : [];
    if (!cards.length) {
      if (existing && !page) existing.remove();
      return;
    }

    loadData();
    const player = players.get(page[1]);
    const t = texts();
    const state = failed ? 'error' : !data ? 'loading' : player ? 'chart' : 'none';
    const signature = [page[1], state, lang()].join('|');
    if (existing && existing.dataset.signature === signature && column.firstElementChild === existing) return;
    if (state === 'none') {
      // Position unknown: nothing to show
      if (existing) existing.remove();
      return;
    }

    // Borrow the classes all cards of the left column share (the status card
    // has extra ones), so the box looks like its neighbours
    const heading = cards[0].querySelector('h3');
    const shared = [...cards[0].classList].filter((cls) => cards.every((card) => card.classList.contains(cls)));
    const box = document.createElement('div');
    box.className = [...shared, BOX].join(' ');
    box.dataset.signature = signature;
    // The site sets its font per element, not on the page: take the heading's
    if (heading) box.style.fontFamily = getComputedStyle(heading).fontFamily;

    const headline = document.createElement('div');
    headline.className = `${heading ? heading.parentElement.className : ''} cu-pv-headline`;
    const title = document.createElement('h3');
    title.className = heading ? heading.className : '';
    title.textContent = player ? `${t.title}: ${t.positions[player.type] || player.type}` : t.title;
    const link = document.createElement('a');
    link.className = 'cu-pv-link';
    link.href = SOURCE_URL;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'com-analytics.de';
    headline.append(title, link);

    const body = document.createElement('div');
    body.className = 'cu-pv-body';
    box.append(headline, body);
    if (existing) existing.remove();
    column.prepend(box);

    if (state !== 'chart') {
      body.className += ' cu-pv-note';
      body.textContent = state === 'error' ? t.error : t.loading;
      return;
    }

    const list = data.values[player.type] || [];
    const line = data.lines[player.type];
    if (!list.length || !line) {
      body.className += ' cu-pv-note';
      body.textContent = t.error;
      return;
    }
    const draw = () => drawChart(body, list, line, player);
    draw();

    // Redraw when the column width changes noticeably
    let lastWidth = body.clientWidth;
    const observer = new ResizeObserver(() => {
      if (!body.isConnected) {
        observer.disconnect();
        return;
      }
      if (Math.abs(body.clientWidth - lastWidth) < 20) return;
      lastWidth = body.clientWidth;
      draw();
    });
    observer.observe(body);
  }

  onDomReady(() => document.head.appendChild(style));
  const refresh = onPageChange(render);
})();

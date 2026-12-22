// Price-performance data from com-analytics.de: market value and points per
// game of the players of each position, plus the trend line of the position.
//
// The data is embedded in the page SOURCE_URL as the variables player_values
// and regression_lines. It is loaded via GM_xmlhttpRequest without cookies and
// cached in the browser, shared by all tabs, to keep the load on that site
// low: at most one request per hour, and a pause after a failed one.
// Players are identified by position and name, which com-analytics.de takes
// over from Comunio unchanged. It leaves out injured players and those who
// played less than 50 % of the possible matches.

const playerValues = (function () {
  const SOURCE_URL = 'https://www.com-analytics.de/player_value';
  const CACHE_KEY = 'cu-player-values';
  const MAX_AGE = 60 * 60 * 1000;
  const RETRY_AFTER = 10 * 60 * 1000;
  const LOG = '[comunio-user-script]';

  // { time, failedAt, values: { keeper: [[marketValue, pointsPerGame, name], ...], ... },
  //   lines: { keeper: { slope, y_intercept }, ... } }
  let cache = {};
  let loading = false;
  const listeners = [];
  const notify = () => listeners.forEach((listener) => listener());

  const within = (time, duration) => {
    const age = Date.now() - time;
    return age >= 0 && age < duration;
  };

  function readCache() {
    try {
      const stored = JSON.parse(localStorage.getItem(CACHE_KEY));
      if (stored && ((stored.values && stored.lines) || stored.failedAt)) cache = stored;
    } catch (e) { /* no or broken cache: load again */ }
  }

  function writeCache(entry) {
    cache = entry;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
    } catch (e) { /* storage full or blocked: keep it in memory */ }
  }

  // The page embeds both variables as single-line JSON literals
  function extractVar(html, name) {
    const m = html.match(new RegExp(`var\\s+${name}\\s*=\\s*(\\{[^\\n]*\\});`));
    return m ? JSON.parse(m[1]) : null;
  }

  function parse(html) {
    const values = extractVar(html, 'player_values');
    const lines = extractVar(html, 'regression_lines');
    if (!values || !lines) throw new Error(`Unexpected response from ${SOURCE_URL}`);
    // Some names carry trailing spaces
    for (const list of Object.values(values)) {
      for (const p of list) p[2] = String(p[2]).trim();
    }
    return { values, lines };
  }

  function gmRequest(details) {
    if (typeof GM_xmlhttpRequest === 'function') return GM_xmlhttpRequest(details);
    if (typeof GM !== 'undefined' && GM.xmlHttpRequest) return GM.xmlHttpRequest(details);
    throw new Error('GM_xmlhttpRequest is not available');
  }

  function load() {
    loading = true;
    const finish = (entry) => {
      loading = false;
      writeCache(entry);
      notify();
    };
    const fail = (error) => {
      console.error(LOG, 'Could not load', SOURCE_URL, error);
      // Keep outdated data, it is better than none
      finish({ ...cache, failedAt: Date.now() });
    };
    try {
      gmRequest({
        method: 'GET',
        url: SOURCE_URL,
        anonymous: true,
        timeout: 15000,
        onload: (res) => {
          let entry;
          try {
            if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
            entry = { time: Date.now(), ...parse(res.responseText) };
          } catch (e) {
            fail(e);
            return;
          }
          finish(entry);
        },
        onerror: fail,
        ontimeout: () => fail('timeout'),
      });
    } catch (e) {
      fail(e);
    }
  }

  // Returns { state: 'loading' | 'ready' | 'error', time, values, lines } and
  // loads the data if needed. Listeners are told when that has finished.
  function get() {
    const settled = () => within(cache.time, MAX_AGE) || within(cache.failedAt, RETRY_AFTER);
    if (!settled() && !loading) {
      // Another tab may have loaded it meanwhile
      readCache();
      if (!settled() && !document.hidden) load();
    }
    const state = cache.values && cache.lines ? 'ready' : within(cache.failedAt, RETRY_AFTER) ? 'error' : 'loading';
    return { state, time: cache.time, values: cache.values, lines: cache.lines };
  }

  // Hidden tabs do not load anything: catch up when they are shown
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) notify();
  });

  // Points per game the trend line expects for a market value (line: per million)
  const expected = (line, marketValue) => line.y_intercept + line.slope * (marketValue / 1e6);

  return { SOURCE_URL, get, expected, onUpdate: (listener) => listeners.push(listener) };
})();

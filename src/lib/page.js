// The page's own window. With granted GM functions the script may run in a
// sandbox whose `window` is a wrapper; patches must go to the real one.
const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

// Path without the language prefix: "/en/game/news" -> "/game/news"
const sitePath = (path) => path.replace(/^\/[a-z]{2}(?=\/|$)/, '') || '/';

// Language of the page, e.g. "de" or "en"
const pageLanguage = () => (document.documentElement.lang || 'de').slice(0, 2);

function onDomReady(fn) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fn, { once: true });
  } else {
    fn();
  }
}

// Runs fn at most once per delay, however often it is asked to
function debounce(fn, delay) {
  let timer = null;
  return function () {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      fn();
    }, delay);
  };
}

// Resolves once nothing was added to or removed from the page for `quiet` ms,
// at the latest after `timeout` ms
function pageSettled(quiet = 500, timeout = 3000) {
  return new Promise((resolve) => {
    let timer = null;
    const done = () => {
      observer.disconnect();
      clearTimeout(timer);
      clearTimeout(limit);
      resolve();
    };
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(done, quiet);
    };
    const observer = new MutationObserver(restart);
    const limit = setTimeout(done, timeout);
    observer.observe(document.body, { childList: true, subtree: true });
    restart();
  });
}

// Calls fn whenever the page content changes (debounced), and once right away.
// Changed links count too: the site reuses list rows for other players.
function onPageChange(fn, delay = 200) {
  const run = debounce(fn, delay);
  onDomReady(() => {
    new MutationObserver(run).observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['href'],
    });
    run();
  });
  return run;
}

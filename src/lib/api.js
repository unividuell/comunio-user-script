// Reads along the responses of the page's own requests to api.comunio.de,
// both fetch and XMLHttpRequest. Listeners must be registered synchronously
// at start-up, which runs at document-start, before the page's first request.

const apiListeners = [];

function onApiResponse(pattern, callback) {
  apiListeners.push({ pattern, callback });
}

function wantsApiUrl(url) {
  return apiListeners.some((listener) => listener.pattern.test(url));
}

function dispatchApiResponse(url, data) {
  for (const { pattern, callback } of apiListeners) {
    if (!pattern.test(url)) continue;
    try {
      callback(data, url);
    } catch (e) {
      console.error('[comunio-user-script]', e);
    }
  }
}

(function hookApi() {
  const origFetch = pageWindow.fetch;
  pageWindow.fetch = function (input) {
    const promise = origFetch.apply(this, arguments);
    try {
      const url = String(typeof input === 'object' && input && input.url ? input.url : input);
      if (wantsApiUrl(url)) {
        promise
          .then((res) => res.clone().json())
          .then((data) => dispatchApiResponse(url, data))
          .catch(() => {});
      }
    } catch (e) { /* never break the page */ }
    return promise;
  };

  const origOpen = pageWindow.XMLHttpRequest.prototype.open;
  pageWindow.XMLHttpRequest.prototype.open = function (method, url) {
    const target = String(url);
    if (wantsApiUrl(target)) {
      this.addEventListener('load', function () {
        try {
          const data = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
          dispatchApiResponse(target, data);
        } catch (e) { /* not JSON: ignore */ }
      });
    }
    return origOpen.apply(this, arguments);
  };
})();

// Feature: go straight to the news
// Opening the start page while logged in leads to the news instead of the
// landing page. Only acts when the page is loaded, not on navigation within
// the site.

(function () {
  'use strict';

  const NEWS_PATH = '/game/news';
  const NEWS_PAGE = /^\/(?:[a-z]{2}\/)?game\/news\/?$/;
  // "/" or a language start page such as "/en"
  const START_PAGE = /^\/(?:[a-z]{2}\/?)?$/;
  const REDIRECTED = 'cu-home-redirected';
  // Fired by the site when it drops the stored login
  const LOGIN_DROPPED = 'comunio-auth-storage-cleared';

  // Storage access can throw, e.g. when the browser blocks site data
  try {
    if (START_PAGE.test(location.pathname)) {
      // Leave links with parameters alone, they may serve a purpose of their own
      if (location.search || location.hash) return;
      // The site restores the session from these tokens and needs both
      if (!localStorage.getItem('access_token') || !localStorage.getItem('refresh_token')) return;
      sessionStorage.setItem(REDIRECTED, '1');
      // replace() keeps the start page out of the history, so "back" works
      location.replace(NEWS_PATH);
      return;
    }

    if (!sessionStorage.getItem(REDIRECTED)) return;
    sessionStorage.removeItem(REDIRECTED);
    if (!NEWS_PAGE.test(location.pathname)) return;
    // Expired login: the site removes the tokens but stays on an empty news
    // page. Return to the start page with its login; without tokens it is not
    // redirected again. On a regular logout the site leaves the news itself.
    pageWindow.addEventListener(LOGIN_DROPPED, () => {
      setTimeout(() => {
        if (NEWS_PAGE.test(location.pathname)) location.replace('/');
      }, 500);
    }, { once: true });
  } catch (e) {
    console.error('[comunio-user-script]', e);
  }
})();

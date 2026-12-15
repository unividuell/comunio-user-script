// ==UserScript==
// @name         Comunio: all matches on player page
// @namespace    https://github.com/unividuell/comunio-user-script
// @version      1.0.0
// @description  Shows all matches of a player directly on the player page instead of behind the "show all matches" dialog.
// @license      MIT
// @homepageURL  https://github.com/unividuell/comunio-user-script
// @supportURL   https://github.com/unividuell/comunio-user-script/issues
// @updateURL    https://raw.githubusercontent.com/unividuell/comunio-user-script/main/comunio-all-matches.user.js
// @downloadURL  https://raw.githubusercontent.com/unividuell/comunio-user-script/main/comunio-all-matches.user.js
// @match        https://www.comunio.de/*
// @match        https://comunio.de/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

// How it works: the site renders the full match list only inside a dialog.
// The script opens that dialog invisibly, copies its content onto the page
// and closes it again. Clicks on the copy are replayed on the real dialog,
// so match reports, match statistics and the season switch keep working.

(function () {
  'use strict';

  // Class names carry a build hash suffix, so match on their stable prefix.
  const SHOW_BUTTON = '[class*="player-info_showAllMatchdaysStatsButton"]';
  const INFO_BOX = '[class*="player-info_infoContainer"]';
  const STATS_CONTAINER = '[class*="player_match_statistics-component_matchStatisticsContainer"]';
  const MODAL_STATS = STATS_CONTAINER + '[class*="withinModal"]';
  const MATCH_LIST = '[class*="player_match_statistics-component_matchStatistics__"]';
  const CLOSE_BUTTON = '[class*="closeButtonContainer"]';
  const SEASON = '[class*="pastSeasonsSelection__"]';
  const MODAL_CONTENT = '.ReactModal__Content';
  const CLICKABLE = 'a[href], [role="button"], [tabindex]';

  const MIRROR = 'cu-am-mirror';
  const HIDE = 'cu-am-hide-dialog';

  // seasonIndex: season selected in the copy (0 = current season)
  const state = { seasonIndex: 0, busy: false };

  const style = document.createElement('style');
  style.textContent = `
    html.${HIDE} .ReactModal__Overlay:has(${MODAL_STATS}) { display: none !important; }
    .${MIRROR} [class*="matchStatisticsHeadline"] { display: none !important; }
    .${MIRROR} ${MATCH_LIST} { max-height: none !important; overflow: visible !important; }
  `;
  document.head.appendChild(style);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function waitFor(fn, timeout = 3000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const value = fn();
      if (value) return value;
      await sleep(50);
    }
    return null;
  }

  const isActive = (el) => !!el && /active/i.test(el.className);
  const modalStats = () => document.querySelector(MODAL_STATS);

  // ---------- Invisible dialog ----------
  // The dialog may re-mount its content right after opening, so never keep a
  // reference to it across waits: always look it up again via modalStats().

  const seasons = () => {
    const container = modalStats();
    return container ? [...container.querySelectorAll(SEASON)] : [];
  };

  // Resolves once the dialog content exists, has its list filled in and has
  // stopped being replaced.
  async function settledDialog(timeout = 3000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const container = modalStats();
      const list = container && container.querySelector(MATCH_LIST);
      if (list && list.children.length) {
        await sleep(150);
        if (modalStats() === container) return container;
      } else {
        await sleep(50);
      }
    }
    return modalStats();
  }

  async function selectSeason(index) {
    const season = seasons()[index];
    if (!season || isActive(season)) return;
    season.click();
    await waitFor(() => isActive(seasons()[index]));
    await settledDialog();
  }

  async function openDialog(seasonIndex) {
    const button = document.querySelector(SHOW_BUTTON);
    if (!button) return false;
    document.documentElement.classList.add(HIDE);
    button.click();
    if (!(await waitFor(modalStats)) || !(await settledDialog())) {
      await closeDialog();
      return false;
    }
    if (seasonIndex > 0) await selectSeason(seasonIndex);
    return true;
  }

  async function closeDialog() {
    const container = modalStats();
    if (container) {
      const close = container.querySelector(CLOSE_BUTTON);
      if (close) close.click();
      await waitFor(() => !modalStats(), 2000);
    }
    document.documentElement.classList.remove(HIDE);
  }

  // ---------- Copy of the dialog content ----------

  function snapshot(container) {
    const copy = container.cloneNode(true);
    // Drop the modal-only classes so the copy takes the page's inline styling
    for (const el of [copy, ...copy.querySelectorAll('[class*="withinModal"]')]) {
      for (const cls of [...el.classList]) {
        if (cls.includes('withinModal')) el.classList.remove(cls);
      }
    }
    copy.classList.add(MIRROR);
    copy.dataset.path = location.pathname;
    return copy;
  }

  async function render() {
    if (state.busy) return;
    const button = document.querySelector(SHOW_BUTTON);
    const box = button && button.closest(INFO_BOX);
    if (!box) return;
    const existing = box.querySelector('.' + MIRROR);
    if (existing && existing.dataset.path === location.pathname) return;
    const inline = [...box.querySelectorAll(STATS_CONTAINER)].find((el) => !el.classList.contains(MIRROR));
    if (!inline) return;

    state.busy = true;
    try {
      // A freshly shown player page always starts with the current season
      state.seasonIndex = 0;
      if (!(await openDialog(state.seasonIndex))) return;
      const container = modalStats();
      const copy = container && snapshot(container);
      await closeDialog();
      if (!copy) return;
      if (existing) existing.replaceWith(copy);
      else inline.after(copy);
      inline.style.display = 'none';
      button.style.display = 'none';
    } finally {
      state.busy = false;
    }
  }

  // ---------- Replay clicks on the real dialog ----------

  function pathOf(el, root) {
    const path = [];
    while (el && el !== root) {
      path.unshift([...el.parentElement.children].indexOf(el));
      el = el.parentElement;
    }
    return path;
  }

  function resolve(path, root) {
    let el = root;
    for (const index of path) {
      el = el && el.children[index];
    }
    return el || null;
  }

  async function onClick(event) {
    const mirror = event.target.closest && event.target.closest('.' + MIRROR);
    if (!mirror) return;
    const target = event.target.closest(CLICKABLE);
    if (!target || !mirror.contains(target)) return;
    event.preventDefault();
    event.stopPropagation();
    // Wait for a running build or replay instead of dropping the click
    if (state.busy && !(await waitFor(() => !state.busy, 5000))) return;
    // The copy was replaced meanwhile (e.g. season switch): the click is stale
    if (!mirror.isConnected) return;

    state.busy = true;
    try {
      const seasonIndex = [...mirror.querySelectorAll(SEASON)].indexOf(target);
      const path = pathOf(target, mirror);
      if (!(await openDialog(state.seasonIndex))) return;

      if (seasonIndex >= 0) {
        // Season switch: update the copy with the newly selected season
        await selectSeason(seasonIndex);
        const container = modalStats();
        if (container) {
          state.seasonIndex = seasonIndex;
          mirror.replaceWith(snapshot(container));
        }
        await closeDialog();
        return;
      }

      const real = modalStats() && resolve(path, modalStats());
      if (!real) {
        await closeDialog();
        return;
      }

      // Anything else opens a match report (navigation) or a statistics dialog
      const href = location.href;
      const dialogs = document.querySelectorAll(MODAL_CONTENT).length;
      real.click();
      await waitFor(() => location.href !== href
        || document.querySelectorAll(MODAL_CONTENT).length > dialogs
        || !modalStats(), 2000);
      await closeDialog();
    } finally {
      state.busy = false;
    }
  }

  document.addEventListener('click', onClick, true);

  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      render();
    }, 200);
  }

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  schedule();
})();

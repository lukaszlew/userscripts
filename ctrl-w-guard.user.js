// ==UserScript==
// @name         Ctrl+W guard: no double close
// @namespace    ctrl-w-guard
// @version      1.0
// @description  If a tab is closed within a moment of becoming the active tab (Ctrl+W pressed twice fast, or held down), Chrome asks "Leave site?" instead of closing it. Enter closes it anyway.
// @author       Lukasz Lew
// @match        *://*/*
// @run-at       document-start
// @noframes
// @grant        none
// @homepageURL  https://github.com/lukaszlew/userscripts
// @downloadURL  https://raw.githubusercontent.com/lukaszlew/userscripts/main/ctrl-w-guard.user.js
// @updateURL    https://raw.githubusercontent.com/lukaszlew/userscripts/main/ctrl-w-guard.user.js
// ==/UserScript==

// Why it works this way:
//   Chrome never lets a page see or cancel Ctrl+W, and a page cannot tell whether
//   its tab is pinned. What a page can do is ask Chrome to confirm leaving
//   (the beforeunload prompt). So: when this tab becomes the active one, it is
//   guarded for GUARD_MS. A close in that window gets the prompt; a close later
//   goes through as usual. The second Ctrl+W of a fast pair lands in that window,
//   because the tab it hits only just became active when the first one closed.
//
// Limits:
//   - Chrome shows the prompt only on a page you have clicked or typed in at some
//     point. A pinned tab that was just restored and never touched is not covered.
//   - A click or key press in the tab ends the guard early, so a link clicked or a
//     reload right after switching to the tab does not get the prompt.
//   - To guard only some sites (your pinned ones), replace the @match line above.

(function () {
  'use strict';

  const GUARD_MS = 1500;

  let activeSince = document.visibilityState === 'visible' ? Date.now() : null;

  function onShown() {
    activeSince = document.visibilityState === 'visible' ? Date.now() : null;
  }
  document.addEventListener('visibilitychange', onShown, true);
  window.addEventListener('pageshow', onShown, true);

  function endGuard(e) {
    // Ctrl/Cmd combos (Ctrl+W itself, should Chrome ever pass it on) and bare modifiers don't count.
    if (e.type === 'keydown' && (e.ctrlKey || e.metaKey || ['Control', 'Meta', 'Shift', 'Alt'].includes(e.key))) return;
    activeSince = null;
  }
  window.addEventListener('pointerdown', endGuard, true);
  window.addEventListener('keydown', endGuard, true);

  window.addEventListener('beforeunload', (e) => {
    if (activeSince === null || Date.now() - activeSince > GUARD_MS) return;
    e.preventDefault();
    e.returnValue = '';
  }, true);
})();

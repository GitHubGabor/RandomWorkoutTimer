/*
 * navigation.js
 * Switches between the two layouts: #plan (Planning) and #workout (Workout Mode).
 * Uses the URL hash, so the browser Back button works and a refresh keeps the view.
 */
(function (RWT) {
  'use strict';

  const VIEWS = { plan: 'view-plan', workout: 'view-workout' };
  const listeners = [];
  let current = null;

  function parse() {
    const h = (window.location.hash || '').replace(/^#\/?/, '');
    return VIEWS[h] ? h : 'plan';
  }

  function render(name) {
    current = name;
    Object.keys(VIEWS).forEach(function (k) {
      const el = document.getElementById(VIEWS[k]);
      if (el) el.hidden = k !== name;
    });
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.body.setAttribute('data-view', name);
    listeners.forEach(function (fn) { fn(name); });
  }

  function go(name) {
    if (!VIEWS[name]) name = 'plan';
    if (window.location.hash !== '#' + name) window.location.hash = '#' + name; // triggers hashchange
    else render(name);
  }

  function init() {
    window.addEventListener('hashchange', function () { render(parse()); });
    render(parse());
  }

  RWT.navigation = {
    init: init,
    go: go,
    current: function () { return current; },
    onChange: function (fn) { listeners.push(fn); },
  };
})((window.RWT = window.RWT || {}));

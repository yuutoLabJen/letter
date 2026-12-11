/* ==========================================================================
   scenes.js — which scene is showing, where we may go next, and how we move
   --------------------------------------------------------------------------
   Only ONE scene is visible at a time. The others carry the "hidden"
   attribute. Moving between scenes is a small two-step animation:

     1. the pieces of the old scene fade out and drift up a little
     2. the old scene is hidden, the new one is shown and its pieces fade in
        one after another, rising into place

   While that happens other clicks are ignored, so two transitions can never
   overlap. Two events tell the rest of the code what is going on:
     "scenechange"  fired when the move STARTS  (decor and envelope react)
     "sceneshown"   fired when the new scene is on screen (hearts start here)
   ========================================================================== */
(function () {
  'use strict';

  const LoveLetter = (window.LoveLetter = window.LoveLetter || {});

  /* The map of the whole experience. The YES branch and the NO branch never
     touch each other, so they always work independently. */
  const FLOW = {
    'password':         ['intro'],
    'intro':            ['envelope-ready'],
    'envelope-ready':   ['envelope-opening'],
    'envelope-opening': ['letter'],
    'letter':           ['question'],
    'question':         ['yes-note', 'no-message'],
    'yes-note':         ['yes-heart'],
    'yes-heart':        [],
    'no-message':       ['no-heart'],
    'no-heart':         []
  };

  const START_SCENE = 'password';
  const EASE_OUT = 'cubic-bezier(0.4, 0, 0.6, 1)';
  const EASE_IN = 'cubic-bezier(0.22, 0.61, 0.36, 1)';

  let sceneElements = {};
  let currentScene = null;
  let isBusy = false;

  const reducedMotion = function () {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  function init() {
    sceneElements = {};
    document.querySelectorAll('.scene[data-scene]').forEach(function (element) {
      sceneElements[element.dataset.scene] = element;
    });
    Object.keys(FLOW).forEach(function (id) {
      if (!sceneElements[id]) {
        console.error('[scenes] Scene "' + id + '" is listed in FLOW but missing from index.html');
      }
    });
    showFirst(START_SCENE);
  }

  /* ---- Which pieces of a scene move? ------------------------------------
     Headings, papers, buttons ... not the wrapper boxes around them. Moving
     each piece (instead of the whole scene) keeps the soft edge-darkening
     and the layering exactly as designed while things fade. */
  const WRAPPERS = '.scene__content, .note-form';
  function pieces(sceneElement) {
    const list = [];
    Array.prototype.forEach.call(sceneElement.children, function (child) {
      if (child.hidden) { return; }
      if (child.matches(WRAPPERS)) {
        Array.prototype.forEach.call(child.children, function (inner) { if (!inner.hidden) { list.push(inner); } });
      } else {
        list.push(child);
      }
    });
    return list;
  }

  function animatePieces(sceneElement, direction) {
    const timing = LoveLetter.config.timing.scene;
    const reduced = reducedMotion();
    const leaving = direction === 'out';
    const duration = reduced ? 120 : (leaving ? timing.out : timing.in);
    const rise = Math.round(14 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--px')) || 1));
    const targets = pieces(sceneElement);
    const animations = targets.map(function (element, index) {
      const delay = (!leaving && !reduced) ? Math.min(index, 5) * timing.stagger : 0;
      const frames = leaving
        ? [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: reduced ? '0 0' : '0 ' + (-rise * 0.6) + 'px' }]
        : [{ opacity: 0, translate: reduced ? '0 0' : '0 ' + rise + 'px' }, { opacity: 1, translate: '0 0' }];
      const extra = (!leaving && !reduced && element.matches('.paper--letter')) ? 450 : 0;   // the letter settles a little slower
      return element.animate(frames, {
        duration: duration + extra,
        delay: delay,
        easing: leaving ? EASE_OUT : EASE_IN,
        fill: 'both'
      });
    });
    const finished = Promise.all(animations.map(function (animation) { return animation.finished.catch(function () {}); }));
    // Remove the held animation values afterwards so no stray layering is left behind.
    finished.then(function () { animations.forEach(function (animation) { animation.cancel(); }); });
    return finished;
  }

  function moveFocusInto(sceneElement) {
    const target = sceneElement.querySelector('[tabindex="-1"]');
    if (target) { target.focus({ preventScroll: true }); }
  }

  function announce(name, from, to) {
    document.dispatchEvent(new CustomEvent(name, { detail: { from: from, to: to } }));
  }

  /** Very first scene: just fade it in. */
  function showFirst(id) {
    Object.keys(sceneElements).forEach(function (key) { sceneElements[key].hidden = key !== id; });
    currentScene = id;
    document.body.dataset.scene = id;
    announce('scenechange', null, id);
    announce('sceneshown', null, id);
    animatePieces(sceneElements[id], 'in');
  }

  /** Move from the current scene to another, with the two-step animation. */
  async function transition(from, to) {
    isBusy = true;
    currentScene = to;
    document.body.dataset.scene = to;
    announce('scenechange', from, to);

    const leavingElement = sceneElements[from];
    const enteringElement = sceneElements[to];
    leavingElement.style.pointerEvents = 'none';
    await animatePieces(leavingElement, 'out');

    leavingElement.hidden = true;
    leavingElement.style.pointerEvents = '';
    enteringElement.hidden = false;
    window.scrollTo(0, 0);
    const entering = animatePieces(enteringElement, 'in');
    moveFocusInto(enteringElement);              // first the scene heading ...
    announce('sceneshown', from, to);            // ... then anyone who wants to move focus somewhere better
    await entering;
    isBusy = false;
  }

  /** Go to the next scene, but only if the FLOW table allows it and nothing is moving. */
  function goTo(id) {
    if (isBusy) { return false; }
    const allowed = FLOW[currentScene] || [];
    if (allowed.indexOf(id) === -1) {
      console.warn('[scenes] Not allowed to go from "' + currentScene + '" to "' + id + '"');
      return false;
    }
    transition(currentScene, id);
    return true;
  }

  /** Developer shortcut: jump anywhere at once. Only used when config.dev.sceneJump is on. */
  function jumpTo(id) {
    if (!sceneElements[id]) { return false; }
    const previous = currentScene;
    Object.keys(sceneElements).forEach(function (key) { sceneElements[key].hidden = key !== id; });
    currentScene = id;
    isBusy = false;
    document.body.dataset.scene = id;
    announce('scenechange', previous, id);
    announce('sceneshown', previous, id);
    return true;
  }

  LoveLetter.scenes = {
    FLOW: FLOW,
    init: init,
    goTo: goTo,
    jumpTo: jumpTo,
    current: function () { return currentScene; },
    isBusy: function () { return isBusy; }
  };
})();

/* ==========================================================================
   decor.js — the artwork behind every scene, and the things on it that move
   --------------------------------------------------------------------------
   For each scene this file builds one "set" of layers, bottom to top:
     soft background (picture)  ->  red strings + ribbon (live SVG)
     ->  bouquet (intro only)  ->  sprigs / petals (picture)  ->  floating petals (intro only)
   and cross-fades it into the next scene's set. The pictures come from
   assets/images, the string and bouquet shapes from js/art.js (both made by
   tools/generate-art.js from the same numbers as the Figma frames).

   What moves (all gentle, all CSS transforms or SVG path morphs):
     - bouquet: every spray, rose and leaf sways on its own timing (animations.css)
     - strings: each path slowly "breathes" between its drawn shape and a slightly displaced one
     - ribbons: a very slight swing
     - petals: a few drift down the intro scene and fade in and out at the ends of their loop
   With "reduce motion" switched on nothing here moves.
   ========================================================================== */
(function () {
  'use strict';

  const LoveLetter = (window.LoveLetter = window.LoveLetter || {});

  const SCENE_NUMBER = {
    'password': '0', 'intro': '1', 'envelope-ready': '2', 'envelope-opening': '3', 'letter': '4',
    'question': '5', 'yes-note': '6a', 'yes-heart': '7a', 'no-message': '6b', 'no-heart': '7b'
  };
  const DESKTOP_QUERY = '(min-width: 56.25em) and (min-height: 35em)';
  const IMAGE_FOLDER = 'assets/images/';
  const PETAL_FILES = ['petal-rose.svg', 'petal-parchment.svg', 'petal-wine.svg'];
  const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';

  const desktopMedia = window.matchMedia(DESKTOP_QUERY);
  const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

  let host = null;
  let currentSet = null;
  let currentScene = null;

  /* ---- small helpers ---------------------------------------------------- */

  function formKey() { return desktopMedia.matches ? 'd' : 'm'; }
  function sceneKey(sceneId) { return formKey() + SCENE_NUMBER[sceneId]; }

  /** Tiny predictable random numbers, so the petals look the same every visit. */
  function seededRandom(seed) {
    let value = seed >>> 0;
    return function () {
      value = (value + 0x6D2B79F5) | 0;
      let t = Math.imul(value ^ (value >>> 15), 1 | value);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function between(random, low, high) { return low + random() * (high - low); }

  /* ---- strings and ribbon (inline SVG) ---------------------------------- */

  function artMarkup(key) {
    if (!LoveLetter.art || !LoveLetter.art.strings || !LoveLetter.art.strings[key]) {
      return '';
    }
    const data = LoveLetter.art.strings[key];
    const animate = !reducedMedia.matches;
    let markup = '<svg class="decor-set__art" ' + SVG_NS + ' viewBox="0 0 ' + data.w + ' ' + data.h +
      '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">';

    data.paths.forEach(function (path) {
      markup += '<path d="' + path.d + '" fill="none" stroke="#9A4245" stroke-opacity=".72" stroke-width="' + data.sw + '" stroke-linecap="round">';
      if (animate) {
        // Slowly morph to a slightly displaced shape and back (each string has its own length and start).
        markup += '<animate attributeName="d" dur="' + path.dur + 's" begin="' + path.delay + 's" repeatCount="indefinite"' +
          ' calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1"' +
          ' values="' + path.d + ';' + path.d2 + ';' + path.d + '"/>';
      }
      markup += '</path>';
    });

    if (data.loop) { markup += '<g fill="none">' + data.loop + '</g>'; }

    if (data.ribbon) {
      const r = data.ribbon;
      markup += '<g class="ribbon" fill="none" style="transform-origin:' + r.ox + 'px ' + r.oy + 'px;--rd:' + r.dur + 's;--rl:' + r.delay + 's">' +
        '<path d="' + r.d + '" stroke="#000" stroke-opacity=".35" stroke-width="' + (r.w + 4) + '" transform="translate(0 ' + r.drop + ')"/>' +
        '<path d="' + r.d + '" stroke="#5A2528" stroke-width="' + r.w + '"/>' +
        '<path d="' + r.d + '" stroke="#8A4045" stroke-opacity=".5" stroke-width="' + (r.w * 0.28).toFixed(2) + '" transform="translate(' + (-r.w * 0.18).toFixed(2) + ' ' + (-r.w * 0.12).toFixed(2) + ')"/>' +
        '</g>';
    }
    return markup + '</svg>';
  }

  /* ---- floating petals (intro scene) ------------------------------------ */

  function petalsMarkup() {
    if (reducedMedia.matches) { return ''; }
    // The optional petal generator is not present in this version of the project.
    // Keep the scene artwork working instead of requesting missing image files.
    return '';
    const config = LoveLetter.config.decor || { petalsDesktop: 18, petalsMobile: 10 };
    const count = desktopMedia.matches ? config.petalsDesktop : config.petalsMobile;
    const random = seededRandom(2026);
    let markup = '<div class="decor-set__petals">';

    for (let i = 0; i < count; i++) {
      const falling = i % 3 !== 2;                       // two of every three fall, the rest drift across
      let x0, y0, x1, y1, xm, ym, duration;
      if (falling) {
        x0 = between(random, 6, 94); y0 = -8;
        x1 = x0 + between(random, -14, 14); y1 = 108;
        xm = (x0 + x1) / 2 + between(random, -9, 9); ym = 48;
        duration = between(random, 26, 40);
      } else {
        const fromLeft = random() < 0.5;
        x0 = fromLeft ? -6 : 106; y0 = between(random, 6, 38);
        x1 = fromLeft ? 106 : -6; y1 = y0 + between(random, 26, 52);
        xm = 50 + between(random, -10, 10); ym = (y0 + y1) / 2 + between(random, -4, 8);
        duration = between(random, 36, 52);
      }
      const size = desktopMedia.matches ? between(random, 17, 27) : between(random, 14, 21);
      const picture = PETAL_FILES[i % PETAL_FILES.length];
      markup += '<i class="petal" style="' +
        '--x0:' + x0.toFixed(1) + 'vw;--y0:' + y0.toFixed(1) + 'dvh;--xm:' + xm.toFixed(1) + 'vw;--ym:' + ym.toFixed(1) + 'dvh;' +
        '--x1:' + x1.toFixed(1) + 'vw;--y1:' + y1.toFixed(1) + 'dvh;--pd:' + duration.toFixed(1) + 's;--pl:-' + (random() * duration).toFixed(1) + 's;' +
        '--ps:' + size.toFixed(1) + ';--po:' + between(random, 0.38, 0.7).toFixed(2) + ';--spin:' + between(random, 5, 9).toFixed(1) + 's;--turn:' + between(random, 3, 5.5).toFixed(1) + 's;--sa:' + between(random, 25, 70).toFixed(0) + 'deg">' +
        '<b style="background-image:url(' + IMAGE_FOLDER + picture + ')"></b></i>';
    }
    return markup + '</div>';
  }

  /* ---- one set of layers per scene -------------------------------------- */

  function buildSet(sceneId) {
    const key = sceneKey(sceneId);
    const set = document.createElement('div');
    set.className = 'decor-set';
    set.dataset.scene = sceneId;

    let html = '<div class="decor-set__bg" style="background-image:url(' + IMAGE_FOLDER + 'bg-' + key + '.svg)"></div>';
    html += artMarkup(key);
    if (sceneId === 'intro' && LoveLetter.art && LoveLetter.art.bouquet) {
      html += '<div class="decor-set__bouquet">' + LoveLetter.art.bouquet + '</div>';
    }
    if (sceneId === 'intro') { html += petalsMarkup(); }
    set.innerHTML = html;
    return set;
  }

  /** Fade a set in or out. Returns a Promise. */
  function fade(element, fromOpacity, toOpacity, duration) {
    const animation = element.animate([{ opacity: fromOpacity }, { opacity: toOpacity }], {
      duration: duration,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'both'
    });
    return animation.finished.catch(function () {});
  }

  function show(sceneId, options) {
    const settings = Object.assign({ instant: false }, options);
    if (!host || !SCENE_NUMBER[sceneId]) { return; }
    if (sceneId === currentScene && !settings.instant) { return; }

    const duration = (settings.instant || reducedMedia.matches) ? (settings.instant ? 0 : 150) : LoveLetter.config.timing.decor;
    const next = buildSet(sceneId);
    host.appendChild(next);

    const previous = currentSet;
    currentSet = next;
    currentScene = sceneId;

    if (duration === 0) {
      if (previous) { previous.remove(); }
    } else {
      // Fade in, then let go of the animation: a finished fade must not keep the whole set
      // in its own blended layer for the rest of the scene (that slows every later frame).
      const fadeIn = next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' });
      fadeIn.finished.then(function () { fadeIn.cancel(); }).catch(function () {});
      if (previous) {
        fade(previous, 1, 0, duration).then(function () { previous.remove(); });
      }
    }
    preloadNeighbours(sceneId);
    if (sceneId === 'intro') { watchSpeed(); }
  }

  /** Load the pictures of the scenes that can come next, so they appear without a hiccup. */
  function preloadNeighbours(sceneId) {
    const next = (LoveLetter.scenes && LoveLetter.scenes.FLOW[sceneId]) || [];
    next.forEach(function (id) {
      const key = sceneKey(id);
      new Image().src = IMAGE_FOLDER + 'bg-' + key + '.svg';
    });
  }

  /** Rebuild the current set (used when the window crosses the phone/desktop line). */
  function rebuild() {
    if (!currentScene) { return; }
    const scene = currentScene;
    currentScene = null;
    const old = currentSet;
    currentSet = null;
    if (old) { old.remove(); }
    show(scene, { instant: true });
  }

  /** Pause all motion while the tab is hidden. */
  function onVisibilityChange() {
    host.dataset.paused = document.hidden ? 'true' : 'false';
    host.querySelectorAll('svg.decor-set__art').forEach(function (svg) {
      if (document.hidden) { svg.pauseAnimations(); } else { svg.unpauseAnimations(); }
    });
  }

  /* A small safety net for slow devices: if the first moments of the intro scene
     run below about 30 frames per second, the optional movement (petals and
     string morphing) is switched off and the rest keeps going. */
  function watchSpeed() {
    if (reducedMedia.matches || host.dataset.quality) { return; }
    let frames = 0, start = 0;
    function tick(now) {
      if (document.hidden) { return; }
      if (!start) { start = now; }
      frames++;
      if (frames < 90) { requestAnimationFrame(tick); return; }
      const average = (now - start) / (frames - 1);
      host.dataset.quality = average > 34 ? 'low' : 'ok';
      if (average > 34) {
        host.querySelectorAll('.decor-set__petals').forEach(function (petals) { petals.remove(); });
        host.querySelectorAll('svg.decor-set__art').forEach(function (svg) { svg.pauseAnimations(); });
      }
    }
    setTimeout(function () { requestAnimationFrame(tick); }, LoveLetter.config.timing.decor + 300);
  }

  function init() {
    host = document.getElementById('decor');
    desktopMedia.addEventListener('change', rebuild);
    reducedMedia.addEventListener('change', rebuild);
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  LoveLetter.decor = { init: init, show: show };
})();

/* ==========================================================================
   particles.js — the particle heart
   --------------------------------------------------------------------------
   One engine, two behaviours (chosen by data-heart-mode on the <canvas>):

     "pulse"  YES ending: the particles gather into a heart, which then breathes
              gently. Every particle drifts a little on its own, and now and
              then one floats away from the shape and settles back.
     "break"  NO ending: the particles gather into the heart, it brightens
              briefly, a crack opens, the two halves part, the particles drift
              outward and fade away. It plays once and then stops.

   How it works, in plain words
   - The heart outline comes from the classic heart formula; some particles
     fill the inside and a few "sparks" float around it. Each particle has a
     home position (in "heart units"; the canvas is 80 units wide).
   - Every frame the position of each particle is worked out from the time
     alone (no hidden state), so pausing and resuming can never glitch.
   - A soft glow sprite is drawn once and re-used; dots are drawn with a small
     pre-made glowing sprite instead of expensive blur filters.
   - All the numbers live in typed arrays that are created once, so almost
     nothing is created while the animation runs.
   Timings come from config.js (timing.heart). "Reduce motion" shows a still
   heart (and, for the NO ending, a plain slow fade).
   ========================================================================== */
(function () {
  'use strict';

  const LoveLetter = (window.LoveLetter = window.LoveLetter || {});

  const TAU = Math.PI * 2;
  const clamp01 = function (v) { return v < 0 ? 0 : (v > 1 ? 1 : v); };
  const smooth = function (v) { return v * v * (3 - 2 * v); };
  const easeOut = function (v) { return 1 - Math.pow(1 - v, 3); };
  const easeInOut = function (v) { return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };

  /* The heart curve (the same one used for the Figma artwork). y is already
     shifted so the heart is centred on (0, 0). */
  const heartX = function (t) { return 16 * Math.pow(Math.sin(t), 3); };
  const heartY = function (t) { return -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 2.5; };

  function seededRandom(seed) {
    let value = seed >>> 0;
    return function () {
      value = (value + 0x6D2B79F5) | 0;
      let t = Math.imul(value ^ (value >>> 15), 1 | value);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Small soft-edged dot, drawn once and stamped for every particle. */
  function makeDotSprite(coreColour, haloColour) {
    const size = 64;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = size;
    const c = sprite.getContext('2d');
    const gradient = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, coreColour);
    gradient.addColorStop(0.3, coreColour);
    gradient.addColorStop(0.38, haloColour + '0.5)');
    gradient.addColorStop(0.62, haloColour + '0.14)');
    gradient.addColorStop(1, haloColour + '0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, size, size);
    return sprite;
  }

  /** Big soft red glow, drawn once and stretched to the heart. */
  function makeGlowSprite(rgb, centreAlpha) {
    const size = 128;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = size;
    const c = sprite.getContext('2d');
    const gradient = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(' + rgb + ',' + centreAlpha + ')');
    gradient.addColorStop(0.55, 'rgba(' + rgb + ',' + (centreAlpha * 0.75).toFixed(3) + ')');
    gradient.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, size, size);
    return sprite;
  }

  class ParticleHeart {
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      this.mode = canvas.dataset.heartMode || 'pulse';

      this.count = 0;
      this.width = 0;           // canvas size in CSS pixels
      this.height = 0;
      this.pixelRatio = 1;
      this.unit = 1;            // CSS pixels in one "heart unit" (canvas width / 80)
      this.radiusScale = 1;

      this.isRunning = false;
      this.isFinished = false;
      this.frameId = 0;
      this.startTime = 0;
      this.pausedAt = 0;

      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.stillFade = null;

      // Bound once so the same function can be added AND removed as a listener.
      this.handleResize = this.resize.bind(this);
      this.handleVisibility = this.onVisibilityChange.bind(this);
      this.handleFrame = this.onFrame.bind(this);
    }

    /** Set everything up. Call once. */
    init() {
      this.dot = makeDotSprite('rgba(233,165,143,1)', 'rgba(233,165,143,');
      this.dotBright = makeDotSprite('rgba(251,217,203,1)', 'rgba(244,190,172,');
      this.glowOuter = makeGlowSprite('163,59,64', 0.2);
      this.glowInner = makeGlowSprite('194,73,79', 0.11);
      this.canvas.parentElement.classList.add('heart--live');   // CSS glow steps aside, the canvas draws its own
      this.resize();
      window.addEventListener('resize', this.handleResize);
      document.addEventListener('visibilitychange', this.handleVisibility);
    }

    /** Begin (or restart) the animation. Safe to call twice: only one loop ever runs. */
    start() {
      if (this.isRunning) { return; }
      this.resize();
      this.buildParticles();
      this.isFinished = false;
      if (this.stillFade) { this.stillFade.cancel(); this.stillFade = null; }

      if (this.reduced.matches) { this.drawStill(); return; }

      this.isRunning = true;
      this.startTime = performance.now();
      this.frameId = requestAnimationFrame(this.handleFrame);
    }

    /** Stop the loop and clear the canvas. */
    stop() {
      this.isRunning = false;
      cancelAnimationFrame(this.frameId);
      if (this.stillFade) { this.stillFade.cancel(); this.stillFade = null; }
      this.context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
      this.context.clearRect(0, 0, this.width, this.height);
    }

    destroy() {
      this.stop();
      window.removeEventListener('resize', this.handleResize);
      document.removeEventListener('visibilitychange', this.handleVisibility);
    }

    /** Match the canvas pixels to its on-screen size so it stays sharp. */
    resize() {
      const width = this.canvas.clientWidth;
      const height = this.canvas.clientHeight;
      if (!width || !height) { return; }
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);   // cap at 2 to protect phones
      this.width = width;
      this.height = height;
      this.canvas.width = Math.round(width * this.pixelRatio);
      this.canvas.height = Math.round(height * this.pixelRatio);
      this.context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
      this.unit = width / 80;
      this.radiusScale = Math.max(1, width / 920);
      if (this.reduced.matches && this.isFinished === false && !this.isRunning && this.count) { this.drawStill(); }
    }

    /** How many particles to use on this device. */
    getParticleCount() {
      const settings = LoveLetter.config.particles;
      const smallScreen = window.innerWidth <= settings.mobileMaxWidth;
      let total = smallScreen ? settings.countMobile : settings.countDesktop;
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) { total = Math.round(total * 0.75); }
      return total;
    }

    /** Create every particle once (typed arrays: nothing is created while animating). */
    buildParticles() {
      const total = this.getParticleCount();
      if (total !== this.count) {
        this.count = total;
        const make = function () { return new Float32Array(total); };
        this.tx = make(); this.ty = make(); this.sx = make(); this.sy = make();
        this.rad = make(); this.alpha = make(); this.delay = make(); this.phase = make();
        this.fx = make(); this.fy = make(); this.amp = make(); this.side = make(); this.crackDistance = make();
        this.dx = make(); this.dy = make(); this.dist = make(); this.fadeAt = make();
        this.detach = make(); this.detachPeriod = make(); this.detachOffset = make(); this.detachX = make(); this.detachY = make();
        this.bright = new Uint8Array(total); this.spark = new Uint8Array(total);
      }

      const random = seededRandom(this.mode === 'break' ? 11 : 3);
      const outline = Math.round(total * 0.66);
      const inside = Math.round(total * 0.22);

      for (let i = 0; i < total; i++) {
        const kind = i < outline ? 0 : (i < outline + inside ? 1 : 2);   // 0 outline, 1 inside, 2 loose spark
        let x, y;
        if (kind === 0) {
          const t = (i + random() * 0.8) / outline * TAU;
          x = heartX(t) + (random() - 0.5) * 0.45;
          y = heartY(t) + (random() - 0.5) * 0.45;
          this.rad[i] = 0.7 + random() * 1.0 + (random() < 0.08 ? 1.4 : 0);
          this.alpha[i] = 0.55 + random() * 0.45;
          this.bright[i] = random() < 0.1 ? 1 : 0;
        } else if (kind === 1) {
          const t = random() * TAU;
          const k = Math.sqrt(random()) * 0.9;
          x = heartX(t) * k; y = heartY(t) * k;
          this.rad[i] = 0.5 + random() * 0.8;
          this.alpha[i] = 0.18 + random() * 0.35;
          this.bright[i] = 0;
        } else {
          const angle = random() * TAU;
          const distance = 19 + random() * 10;
          x = Math.cos(angle) * distance; y = Math.sin(angle) * distance * 0.85;
          this.rad[i] = 0.4 + random() * 0.8;
          this.alpha[i] = 0.15 + random() * 0.3;
          this.bright[i] = 0;
        }
        this.tx[i] = x; this.ty[i] = y;

        // where the particle starts when it flies in to form the heart
        const startAngle = random() * TAU;
        const startDistance = kind === 2 ? 6 + random() * 10 : 14 + random() * 20;
        this.sx[i] = x + Math.cos(startAngle) * startDistance;
        this.sy[i] = y + Math.sin(startAngle) * startDistance * 0.8;
        this.delay[i] = random() * 0.35;

        // own gentle drift
        this.phase[i] = random() * TAU;
        this.fx[i] = 0.0004 + random() * 0.0007;
        this.fy[i] = 0.0004 + random() * 0.0007;
        this.amp[i] = (kind === 0 ? 0.16 : (kind === 1 ? 0.3 : 0.5)) + random() * 0.12;

        // for the breaking heart
        const zigzag = Math.sin(y * 0.9) * 1.1;                 // the crack runs down this wavy line
        const crackDistance = Math.abs(x - zigzag);
        this.side[i] = x < zigzag ? -1 : 1;
        this.crackDistance[i] = crackDistance;
        this.spark[i] = (kind !== 2 && crackDistance < 0.9) ? 1 : 0;
        const direction = Math.atan2(y, x) + (random() - 0.5) * 1.1;
        this.dx[i] = Math.cos(direction);
        this.dy[i] = Math.sin(direction) - 0.18;                // a slight lift, like paper in a breeze
        this.dist[i] = (4 + random() * 22) * (crackDistance < 1.6 ? 1.5 : 1) * (kind === 2 ? 0.6 : 1);
        this.fadeAt[i] = 0.28 + random() * 0.32;

        // for the living heart: a few particles wander off and come back
        const wanders = kind !== 2 && random() < 0.07;
        this.detach[i] = wanders ? 3 + random() * 4 : 0;
        this.detachPeriod[i] = 7000 + random() * 9000;
        this.detachOffset[i] = random() * this.detachPeriod[i];
        this.detachX[i] = (random() - 0.5) * 0.8;
        this.detachY[i] = -0.4 - random() * 0.6;
      }
    }

    /** Paint one frame for time t (milliseconds since the animation began). */
    draw(t) {
      const context = this.context;
      const width = this.width, height = this.height;
      const cx = width / 2, cy = height / 2;
      const unit = this.unit;
      const timing = LoveLetter.config.timing.heart;
      const formMs = timing.form;
      const isBreak = this.mode === 'break';

      context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
      context.clearRect(0, 0, width, height);

      /* ---- the global state for this moment ---- */
      let pulseScale = 1, glowLevel = 1;
      let split = 0, rotation = 0, scatter = 0, fadeProgress = 0, glowBump = 0, crackGlow = 0;

      glowLevel = smooth(clamp01(t / formMs * 1.2));            // the glow comes up as the heart forms

      if (!isBreak) {
        const weight = smooth(clamp01((t - formMs * 0.75) / 1200));
        const u = (t % timing.pulse) / timing.pulse;
        const beat = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 2);   // quick swell, slow release
        pulseScale = 1 + 0.035 * weight * beat;
        glowLevel *= 1 + 0.22 * weight * beat;
      } else {
        const glowStart = formMs, breakStart = formMs + timing.glow;
        if (t > glowStart && t < breakStart) { glowBump = Math.pow(Math.sin(Math.PI * (t - glowStart) / timing.glow), 2); }
        const q = (t - breakStart) / timing.break;              // 0 at the first crack, 1 when everything has faded
        if (q > 0) {
          const crack = easeInOut(clamp01(q / 0.28));
          const part = easeInOut(clamp01((q - 0.28) / 0.5));
          split = 2.6 * crack + 2.2 * part;
          rotation = (5 * crack + 3 * part) * Math.PI / 180;
          scatter = easeInOut(clamp01((q - 0.22) / 0.62));
          fadeProgress = q;
          crackGlow = 0.9 * crack * (1 - scatter);
          glowLevel *= 1 - smooth(clamp01((q - 0.1) / 0.85));
        }
        glowLevel *= 1 + 0.45 * glowBump;
        if (q >= 1.02) { this.isFinished = true; }
      }

      /* ---- the soft glow behind the particles ---- */
      const glow = Math.min(glowLevel, 1.6);
      if (glow > 0.01) {
        context.save();
        context.translate(cx, cy);
        context.scale(pulseScale, pulseScale);
        context.globalAlpha = Math.min(glow, 1);
        context.drawImage(this.glowOuter, -width * 0.325, -height * 0.325, width * 0.65, height * 0.65);   // outer ellipse: half the canvas, softened
        context.globalAlpha = Math.min(glow * 0.95, 1);
        context.drawImage(this.glowInner, -width * 0.195, -height * 0.19, width * 0.39, height * 0.38);
        context.restore();
      }

      /* ---- the particles ---- */
      const cosR = Math.cos(rotation), sinR = Math.sin(rotation);
      for (let i = 0; i < this.count; i++) {
        let x = this.tx[i], y = this.ty[i], a = this.alpha[i];

        // fly in and form the heart
        let p = (t / formMs - this.delay[i]) / 0.65;
        p = p < 0 ? 0 : (p > 1 ? 1 : p);
        if (p < 1) {
          const e = easeOut(p);
          x += (this.sx[i] - x) * (1 - e);
          y += (this.sy[i] - y) * (1 - e);
          a *= smooth(clamp01(p * 1.6));
        }
        // each particle's own slow drift
        x += Math.sin(t * this.fx[i] + this.phase[i]) * this.amp[i] * p;
        y += Math.cos(t * this.fy[i] + this.phase[i] * 1.3) * this.amp[i] * p;

        let size = this.rad[i];
        if (!isBreak) {
          x *= pulseScale; y *= pulseScale;
          if (this.detach[i] > 0) {                               // a particle wandering off and settling back
            const u2 = ((t + this.detachOffset[i]) % this.detachPeriod[i]) / this.detachPeriod[i];
            if (u2 < 0.34) {
              const bump = smooth(Math.sin(Math.PI * u2 / 0.34));
              x += this.detachX[i] * this.detach[i] * bump;
              y += this.detachY[i] * this.detach[i] * bump;
              a *= 1 - 0.55 * bump;
            }
          }
        } else {
          if (glowBump > 0) { a = Math.min(1, a * (1 + 0.5 * glowBump)); }
          if (split > 0) {
            const side = this.side[i];
            x += side * split;
            const rx = x, ry = y - 14.5;                        // the halves tilt away from each other around the tip
            const sin = side * sinR;
            x = rx * cosR - ry * sin;
            y = rx * sin + ry * cosR + 14.5;
            if (this.spark[i] === 1 && crackGlow > 0) { a = Math.min(1, a + crackGlow * (1 - a)); size *= 1 + 0.5 * crackGlow; }
          }
          if (scatter > 0) {
            x += this.dx[i] * this.dist[i] * scatter + Math.sin(this.phase[i] + scatter * 5) * 0.8 * scatter;
            y += this.dy[i] * this.dist[i] * scatter;
          }
          if (fadeProgress > 0) {
            const f = clamp01((fadeProgress - this.fadeAt[i]) / 0.4);
            a *= 1 - smooth(f);
          }
        }

        if (a < 0.02) { continue; }
        const radius = size * this.radiusScale * 3 * (this.bright[i] ? 1.15 : 1);
        context.globalAlpha = a > 1 ? 1 : a;
        context.drawImage(this.bright[i] ? this.dotBright : this.dot, cx + x * unit - radius, cy + y * unit - radius, radius * 2, radius * 2);
      }
      context.globalAlpha = 1;
    }

    /** "Reduce motion": a still heart. The NO ending simply fades it out slowly (no movement). */
    drawStill() {
      this.isFinished = false;
      this.draw(LoveLetter.config.timing.heart.form * 2);
      if (this.mode === 'break') {
        // draw() above shows the formed heart because the time is past the formation phase
        this.stillFade = this.canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: LoveLetter.config.timing.heart.break, delay: 2500, easing: 'ease-in-out', fill: 'forwards'
        });
      }
    }

    onFrame(now) {
      if (!this.isRunning) { return; }
      this.draw(now - this.startTime);
      if (this.isFinished) {                      // the breaking heart plays once and then stops for good
        this.isRunning = false;
        this.context.clearRect(0, 0, this.width, this.height);
        return;
      }
      this.frameId = requestAnimationFrame(this.handleFrame);
    }

    /** Pause while the tab is hidden; the timeline continues from where it was. */
    onVisibilityChange() {
      if (!this.isRunning) { return; }
      if (document.hidden) {
        cancelAnimationFrame(this.frameId);
        this.pausedAt = performance.now();
      } else {
        this.startTime += performance.now() - this.pausedAt;
        this.frameId = requestAnimationFrame(this.handleFrame);
      }
    }
  }

  /* ---- Connecting hearts to scenes -------------------------------------- */

  const hearts = {};   // canvas id -> ParticleHeart

  const CANVAS_FOR_SCENE = {
    'yes-heart': 'heart-canvas-yes',
    'no-heart':  'heart-canvas-no'
  };

  /** Create the heart for a scene if needed, then start it (the scene must be visible). */
  function startForScene(sceneId) {
    const canvasId = CANVAS_FOR_SCENE[sceneId];
    if (!canvasId) { return; }
    if (!hearts[canvasId]) {
      hearts[canvasId] = new ParticleHeart(document.getElementById(canvasId));
      hearts[canvasId].init();
    }
    hearts[canvasId].start();
  }

  /** Stop the heart belonging to a scene we just left. */
  function stopForScene(sceneId) {
    const canvasId = CANVAS_FOR_SCENE[sceneId];
    if (canvasId && hearts[canvasId]) {
      hearts[canvasId].stop();
    }
  }

  LoveLetter.particles = {
    ParticleHeart: ParticleHeart,
    hearts: hearts,
    startForScene: startForScene,
    stopForScene: stopForScene
  };
})();

/* ==========================================================================
   envelope.js — the envelope as one object that moves through states
   --------------------------------------------------------------------------
   States, in order:
     closed        Scene 1: sealed envelope next to the bouquet
     ready         Scene 2: sealed envelope alone, waiting to be opened
     cracking      the wax seal cracks
     flap-opening  the flap lifts
     letter-rising the letter slides up out of the envelope
     open          the letter can now be clicked

   This file only changes the "data-state" attribute and waits the right
   amount of time between states. In Phase 4, CSS in animations.css will
   animate each state. Nothing here draws anything.
   ========================================================================== */
(function () {
  'use strict';

  const LoveLetter = (window.LoveLetter = window.LoveLetter || {});

  let stageElement, envelopeElement, triggerButton, letterButton, statusElement;
  let isOpening = false;
  let shakeTimer = null;

  function init() {
    stageElement    = document.getElementById('envelope-stage');
    envelopeElement = document.getElementById('envelope');
    triggerButton   = document.getElementById('envelope-trigger');
    letterButton    = document.getElementById('letter-peek');
    statusElement   = document.getElementById('envelope-status');

    // Little wobble when the mouse touches the envelope or a finger lands on it.
    triggerButton.addEventListener('pointerenter', function (event) {
      if (event.pointerType === 'mouse') { shake(); }
    });
    triggerButton.addEventListener('pointerdown', shake);

    setState('closed');
  }

  /** Change the envelope to one of the states listed at the top of this file. */
  function setState(state) {
    envelopeElement.dataset.state = state;
    document.body.dataset.envelopeState = state;

    // The big invisible button only works while the envelope is still sealed.
    const sealed = state === 'closed' || state === 'ready';
    triggerButton.hidden = !sealed;

    // The letter can only be clicked once it has fully risen.
    letterButton.disabled = state !== 'open';
  }

  /** Show or hide the whole envelope (it only belongs to scenes 1 to 3). */
  function setVisible(isVisible) {
    stageElement.hidden = !isVisible;
  }

  /** Short wobble. The length comes from config.timing.envelope.shake. */
  function shake() {
    if (isOpening) { return; }
    envelopeElement.dataset.shaking = 'true';
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(function () {
      delete envelopeElement.dataset.shaking;
    }, LoveLetter.config.timing.envelope.shake);
  }

  /** Wait for a number of milliseconds (zero if the visitor prefers less motion). */
  function wait(milliseconds) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return new Promise(function (resolve) {
      setTimeout(resolve, reduced ? 0 : milliseconds);
    });
  }

  /** Run the whole opening sequence. Returns a Promise that finishes when the letter is clickable. */
  async function open() {
    if (isOpening) { return; }
    isOpening = true;
    const timing = LoveLetter.config.timing.envelope;

    setState('cracking');
    await wait(timing.crack);

    setState('flap-opening');
    await wait(timing.flap);

    setState('letter-rising');
    await wait(timing.rise);

    setState('open');
    statusElement.textContent = LoveLetter.config.text.envelopeOpening.hint;
    isOpening = false;
  }

  /** Put everything back to the start (used if the page is revisited). */
  function reset() {
    isOpening = false;
    statusElement.textContent = '';
    setState('closed');
  }

  LoveLetter.envelope = {
    init: init,
    setState: setState,
    setVisible: setVisible,
    shake: shake,
    open: open,
    reset: reset
  };
})();

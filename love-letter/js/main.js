/* ==========================================================================
   main.js — starts everything and connects buttons to scenes
   --------------------------------------------------------------------------
   Read this file top to bottom to follow the whole experience:
     password -> intro -> envelope -> letter -> question
                                                  |-> YES: note -> pulsing heart
                                                  '-> NO : message -> breaking heart
   ========================================================================== */
(function () {
  'use strict';

  const LoveLetter = window.LoveLetter;
  const config = LoveLetter.config;
  const text = config.text;

  // Things we need to remember while the visitor moves through the scenes.
  const state = {
    noteDelivered: false     // true only if the server confirmed receiving the YES answer
  };

  const byId = function (id) { return document.getElementById(id); };

  /* ======================================================================
     1. FILL IN TEXT FROM config.js
     ====================================================================== */

  /** Turn "yesNote.heading" into the matching value inside config.text. */
  function lookupText(path) {
    return path.split('.').reduce(function (object, key) {
      return object ? object[key] : undefined;
    }, text);
  }

  /** Every element with data-text="group.key" gets its sentence from config.js. */
  function applyConfigText() {
    document.querySelectorAll('[data-text]').forEach(function (element) {
      const value = lookupText(element.dataset.text);
      if (typeof value === 'string') {
        element.textContent = value;
      } else {
        console.warn('[main] No text found in config for: ' + element.dataset.text);
      }
    });

    byId('envelope-trigger').setAttribute('aria-label', text.envelopeReady.triggerLabel);
    byId('letter-peek').setAttribute('aria-label', text.envelopeOpening.letterLabel);
    byId('note-input').placeholder = text.yesNote.placeholder;
  }

  /** Build the letter from config.letter. */
  function renderLetter() {
    const letter = config.letter;
    byId('letter-salutation').textContent = letter.salutation;
    byId('letter-closing').textContent = letter.closing;
    byId('letter-signature').textContent = letter.signature;

    const body = byId('letter-body');
    body.textContent = '';
    letter.paragraphs.forEach(function (paragraphText) {
      const paragraph = document.createElement('p');
      paragraph.textContent = paragraphText;
      body.appendChild(paragraph);
    });
  }

  /* ======================================================================
     2. PASSWORD (Scene 0)
     Remember: this is a gate, not security. See the note in config.js.
     ====================================================================== */

  function normalisePassword(value) {
    const trimmed = value.trim();
    return config.password.caseSensitive ? trimmed : trimmed.toLowerCase();
  }

  /** Turn text into a SHA-256 fingerprint (a long string of letters and numbers). */
  async function sha256Hex(value) {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map(function (byte) { return byte.toString(16).padStart(2, '0'); })
      .join('');
  }

  /** Handy in the browser console:  await LoveLetter.hashPassword('my secret') */
  LoveLetter.hashPassword = async function (value) {
    const hash = await sha256Hex(normalisePassword(value));
    console.log(hash);
    return hash;
  };

  function showPasswordError(message) {
    const error = byId('password-error');
    error.textContent = message;
    error.hidden = false;
    byId('password-input').setAttribute('aria-invalid', 'true');
  }

  function clearPasswordError() {
    byId('password-error').hidden = true;
    byId('password-input').removeAttribute('aria-invalid');
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    const input = byId('password-input');

    if (!input.value.trim()) {
      showPasswordError(text.password.errorEmpty);
      return;
    }

    let isCorrect;
    try {
      isCorrect = (await sha256Hex(normalisePassword(input.value))) === config.password.sha256;
    } catch (error) {
      // crypto.subtle only exists on https:// pages and on localhost.
      showPasswordError(text.password.errorUnavailable);
      return;
    }

    if (isCorrect) {
      clearPasswordError();
      input.value = '';
      LoveLetter.scenes.goTo('intro');
    } else {
      showPasswordError(text.password.errorWrong);
      input.select();
    }
  }

  function setupPassword() {
    const input = byId('password-input');
    const toggle = byId('password-toggle');

    byId('password-form').addEventListener('submit', handlePasswordSubmit);
    input.addEventListener('input', clearPasswordError);

    // Show / hide the typed password.
    toggle.addEventListener('click', function () {
      const willShow = input.type === 'password';
      input.type = willShow ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', String(willShow));
      toggle.setAttribute('aria-label', willShow ? text.password.hideLabel : text.password.showLabel);
    });
    toggle.setAttribute('aria-label', text.password.showLabel);
  }

  /* ======================================================================
     3. ENVELOPE (Scenes 1, 2 and 3)
     ====================================================================== */

  function setupEnvelope() {
    const trigger = byId('envelope-trigger');
    const letterButton = byId('letter-peek');
    const openingHint = byId('opening-hint');

    // One click goes intro -> ready, the next click opens the envelope.
    trigger.addEventListener('click', async function () {
      const scene = LoveLetter.scenes.current();

      if (scene === 'intro') {
        LoveLetter.scenes.goTo('envelope-ready');
      } else if (scene === 'envelope-ready') {
        if (LoveLetter.scenes.goTo('envelope-opening')) {
          // The envelope starts opening at once, while the scene changes around it.
          await LoveLetter.envelope.open();
          openingHint.hidden = false;
          letterButton.focus({ preventScroll: true });
        }
      }
    });

    // The risen letter leads to the reading scene.
    letterButton.addEventListener('click', function () {
      LoveLetter.scenes.goTo('letter');
    });
  }

  /* ======================================================================
     4. LETTER (Scene 4) AND QUESTION (Scene 5)
     ====================================================================== */

  function setupLetterAndQuestion() {
    byId('letter-continue').addEventListener('click', function () {
      LoveLetter.scenes.goTo('question');
    });

    byId('answer-yes').addEventListener('click', function () {
      LoveLetter.scenes.goTo('yes-note');
    });

    byId('answer-no').addEventListener('click', function () {
      // goTo() only succeeds once, so a double-click cannot record the answer twice.
      if (!LoveLetter.scenes.goTo('no-message')) { return; }
      // Tell Discord in the background; the visitor does not have to wait.
      LoveLetter.discord.sendResponse({ answer: 'NO', note: '' }).then(function (result) {
        if (!result.ok) { console.info('[main] NO answer was not sent: ' + result.reason); }
      });
    });
  }

  /* ======================================================================
     5. YES BRANCH — optional note (Scene 6A)
     ====================================================================== */

  function setupNote() {
    const form = byId('note-form');
    const input = byId('note-input');
    const counter = byId('note-counter');
    const status = byId('note-status');
    const sendButton = byId('note-send');
    const skipButton = byId('note-skip');
    const continueAnyway = byId('note-continue-anyway');
    const maxLength = config.note.maxLength;

    input.maxLength = maxLength;

    function updateCounter() {
      counter.textContent = input.value.length + ' / ' + maxLength;
    }
    updateCounter();
    input.addEventListener('input', updateCounter);

    let isSending = false;   // true from the click until the request has finished

    function setBusy(isBusy) {
      sendButton.disabled = isBusy;
      skipButton.disabled = isBusy;
      continueAnyway.disabled = isBusy;
      input.readOnly = isBusy;
    }

    /** Send the YES answer (with or without a note). Only move on if it really arrived. */
    async function submitYes(noteText) {
      if (isSending) { return; }   // already sending: ignore extra clicks / Enter presses
      isSending = true;
      setBusy(true);
      status.classList.remove('form-message--error');
      status.textContent = text.yesNote.sending;

      const result = await LoveLetter.discord.sendResponse({ answer: 'YES', note: noteText });

      if (result.ok) {
        // Discord confirmed it: show the success message for a moment, then the heart.
        // The buttons stay disabled during this pause.
        state.noteDelivered = true;
        status.textContent = text.yesNote.sent;
        setTimeout(function () { LoveLetter.scenes.goTo('yes-heart'); }, config.timing.noteSentPause);
      } else {
        console.info('[main] YES answer was not sent: ' + result.reason);
        status.classList.add('form-message--error');
        status.textContent = text.yesNote.error;
        continueAnyway.hidden = false;
        isSending = false;
        setBusy(false);
      }
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      submitYes(LoveLetter.discord.cleanNote(input.value));
    });

    skipButton.addEventListener('click', function () {
      submitYes('');
    });

    // Escape hatch if the server cannot be reached: the heart still plays,
    // but the "delivered" line will NOT be shown.
    continueAnyway.addEventListener('click', function () {
      state.noteDelivered = false;
      LoveLetter.scenes.goTo('yes-heart');
    });
  }

  /* ======================================================================
     6. NO BRANCH — message (Scene 6B)
     ====================================================================== */

  function setupNoMessage() {
    byId('no-continue').addEventListener('click', function () {
      LoveLetter.scenes.goTo('no-heart');
    });
  }

  /* ======================================================================
     7. REACTING TO SCENE CHANGES
     scenes.js announces two things: "scenechange" (a move has STARTED) and
     "sceneshown" (the new scene is now on screen). The artwork and the
     envelope react at the start, so they glide along with the fade; the
     particle hearts wait until their scene is visible.
     ====================================================================== */

  const ENVELOPE_SCENES = ['intro', 'envelope-ready', 'envelope-opening'];

  function handleSceneChange(event) {
    const from = event.detail.from;
    const to = event.detail.to;

    LoveLetter.decor.show(to);                                 // artwork cross-fades to the next scene's set

    // Envelope: visible only in scenes 1 to 3; it glides between them (CSS), fades away afterwards.
    LoveLetter.envelope.setVisible(ENVELOPE_SCENES.indexOf(to) !== -1);
    if (to === 'intro') { LoveLetter.envelope.setState('closed'); }
    if (to === 'envelope-ready') { LoveLetter.envelope.setState('ready'); }
    if (to === 'envelope-opening') { byId('opening-hint').hidden = true; }

    // Stop the heart we are leaving right away.
    if (from) { LoveLetter.particles.stopForScene(from); }

    // The "delivered" line is only shown if sending really worked.
    if (to === 'yes-heart') {
      byId('yes-delivery-status').textContent = state.noteDelivered ? text.yesHeart.delivered : '';
    }
  }

  function handleSceneShown(event) {
    const to = event.detail.to;
    LoveLetter.particles.startForScene(to);                    // its canvas has a size now
    // Keyboard users land on the envelope itself, so Enter opens it.
    if (to === 'envelope-ready') { byId('envelope-trigger').focus({ preventScroll: true }); }
  }

  /** Developer shortcut (needs config.dev.sceneJump = true):  index.html?scene=letter */
  function jumpToSceneFromUrl() {
    if (!config.dev.sceneJump) { return; }
    const sceneId = new URLSearchParams(window.location.search).get('scene');
    if (!sceneId || !LoveLetter.scenes.FLOW[sceneId]) { return; }

    LoveLetter.scenes.jumpTo(sceneId);
    if (sceneId === 'envelope-opening') {
      LoveLetter.envelope.setState('open');
      byId('opening-hint').hidden = false;
    }
  }

  /* ======================================================================
     START
     ====================================================================== */

  function start() {
    applyConfigText();
    renderLetter();

    LoveLetter.envelope.init();
    LoveLetter.decor.init();
    document.addEventListener('scenechange', handleSceneChange);   // listen BEFORE the first scene shows
    document.addEventListener('sceneshown', handleSceneShown);
    LoveLetter.scenes.init();

    setupPassword();
    setupEnvelope();
    setupLetterAndQuestion();
    setupNote();
    setupNoMessage();

    jumpToSceneFromUrl();
  }

  start();
})();

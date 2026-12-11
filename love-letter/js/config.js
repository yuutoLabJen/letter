/* ==========================================================================
   config.js — EVERYTHING YOU MAY WANT TO EDIT LIVES IN THIS FILE
   --------------------------------------------------------------------------
   1. password   -> the gate in front of the letter (see the warning below)
   2. letter     -> the letter text (temporary letter for Shane for now)
   3. text       -> every other visible sentence on the site
   4. note / api -> note length limit and the Discord webhook address
   5. timing     -> animation durations (used in Phase 4)
   6. particles  -> particle counts for the heart (used in Phase 4)
   7. dev        -> developer switches (leave off when you publish)

   All the other JavaScript files read their values from here, so you never
   have to hunt through the code to change a sentence.
   ========================================================================== */
(function () {
  'use strict';

  // One shared object that all our scripts attach themselves to.
  const LoveLetter = (window.LoveLetter = window.LoveLetter || {});

  LoveLetter.config = {

    /* ---------------------------------------------------------------------
       1. PASSWORD
       ---------------------------------------------------------------------
       IMPORTANT: this is only a "polite gate", NOT real security.
       Anyone can open the browser's developer tools, read this file, and
       skip the password screen. We store a SHA-256 *hash* instead of the
       plain password so it is not readable at a glance, but a determined
       person can still bypass it.

       If you need real protection, the password must be checked on a server
       (for example inside the Cloudflare Worker) and the letter text must
       only be sent after the check succeeds. That is a later phase.

       The placeholder password is:  open-me
       To make your own hash, open the page, open the browser console and run:
           await LoveLetter.hashPassword('your password here')
       then paste the result below.
       --------------------------------------------------------------------- */
    password: {
      sha256: '763e627d9849d59292c7d2491619806d532b7577828af984df844d01c3ddbccf',
      caseSensitive: false   // false = "Open-Me" and "open-me" both work
    },

    /* ---------------------------------------------------------------------
       2. THE LETTER  (temporary text — change it any time)
       --------------------------------------------------------------------- */
    letter: {
      // THE LETTER: from Eli, to Shane (edit freely; this is the only place the letter lives).
      recipientName: 'Shane',    // also shown as "Name" in the Discord message
      salutation: 'Dear Shane,',
      paragraphs: [
        'Uhm, Eli nga pala, I just want to be honest with you. These past few months talaga mayroong nag b-bother sa isipan ko na ayaw ko sabihin pero at the same time gusto ko sabihin para mawala na sa isipan ko, at eto na nga I\u2019ve come to conclude and come to sate that I\u2019ve liked you for the past few months talaga since the day that I met you, and I think na it\u2019s about time that I let you know. That I like your personality, your humor, the way you make me laugh, the way na maasar ka, and the way na mapikon ka honestly, your overall cuteness. And there\u2019s just something about you that makes me want to know you more.',
        'I\u2019m not just interested in having this temporary thing with you. If there\u2019s a chance for us to become something more, I\u2019m willing to commit and take things seriously. I want to get to know you better and show you that my intentions are genuine.',
        'And I don\u2019t expect you to feel the same way, but I wanted you to know how I feel.'
        // Add or remove paragraphs by adding or removing lines. Keep a comma after each one except the last.
      ],
      closing: 'Sincerely,',
      signature: 'Eli'
    },

    /* ---------------------------------------------------------------------
       3. OTHER TEXT
       Each value is shown wherever the HTML has data-text="group.key".
       NOTE: the closing lines for the YES and NO endings are placeholders
       taken from the Figma design. Change them to whatever you like.
       --------------------------------------------------------------------- */
    text: {
      password: {
        kicker: 'A letter for you',
        heading: 'Enter the password to continue',
        label: 'Password',
        submit: 'Continue',
        showLabel: 'Show password',
        hideLabel: 'Hide password',
        errorEmpty: 'Please type the password first.',
        errorWrong: 'That\u2019s not quite right. Try again?',
        errorUnavailable: 'This browser can\u2019t check the password here. Try opening the page over https or from localhost.'
      },
      intro: {
        headline: 'There\u2019s something I\u2019d like you to read.',
        hint: 'Tap the envelope to open'
      },
      envelopeReady: {
        hint: 'Break the seal to open',
        triggerLabel: 'Open the envelope'
      },
      envelopeOpening: {
        hint: 'Tap the letter to read it',
        letterLabel: 'Read the letter'
      },
      letter: {
        continue: 'Continue'
      },
      question: {
        heading: 'Do I have a chance?',
        yes: 'Yes',
        no: 'No'
      },
      yesNote: {
        heading: 'Thank you.',
        prompt: 'Would you leave a little note for me?',
        optional: 'Optional',
        placeholder: 'Write whatever you\u2019d like\u2026',
        send: 'Send message',
        skip: 'Skip',
        sending: 'Sending\u2026',
        sent: '\u2726 Sent with love. \ud83d\udc8c',     // shown only after Discord confirms
        error:'Your note couldn\u2019t be sent. Please try again.',
        continueAnyway: 'Continue without sending'
      },
      yesHeart: {
        closing: 'Thank you for giving me a chance.',   // placeholder
        delivered: 'Your note has been delivered.'      // only shown if sending worked
      },
      noMessage: {
        heading: 'Thank you for being honest with me.',
        body: 'I appreciate you taking the time to read this. Whatever your answer, I\u2019m glad I got to share what I feel.',
        continue: 'Continue'
      },
      noHeart: {
        closing: 'Thank you for reading.'                // placeholder
      }
    },

    /* ---------------------------------------------------------------------
       4. NOTE AND DISCORD
       The answer and note are posted straight to this Discord webhook (same
       webhook as the old Letter_4_U.html). Remember: anything in this file
       can be read by anyone who opens the page's developer tools, so treat
       the webhook address as "semi-public". If it ever gets abused, delete
       the webhook in Discord (Channel settings > Integrations) and paste a
       new address here.
       If webhookUrl is empty, sending shows an honest error, never a fake success.
       --------------------------------------------------------------------- */
    note: {
      maxLength: 500
    },
    api: {
      webhookUrl: 'https://discord.com/api/webhooks/1503334876080902155/YKsExZOnT8JCLTnQBULiSF8CZ_Gm31MaaoIrwmXMcyNmoWMniLmOVr1saYva0nn4zqUZ',
      timeoutMs: 8000
    },

    /* ---------------------------------------------------------------------
       5. TIMING (milliseconds) — used by the animations in Phase 4
       --------------------------------------------------------------------- */
    timing: {
      scene: {
        in: 600,
        out: 420,
        stagger: 70
      },
      decor: 500,
      noteSentPause: 1500,   // how long "Sent with love" stays visible before the heart scene
      envelope: {
        shake: 450,          // little wobble on hover / tap
        crack: 500,          // wax seal cracks
        flap: 800,           // flap lifts open
        rise: 900            // letter slides up out of the envelope
      },
      heart: {
        form: 1400,          // time for particles to gather into the heart
        glow: 800,           // brief glow before the NO heart breaks
        pulse: 1600,         // one heartbeat (YES ending)
        break: 3500          // the whole breaking sequence, plays once (NO ending)
      }
    },

    /* ---------------------------------------------------------------------
       6. PARTICLES — fewer particles on small screens keeps phones smooth
       --------------------------------------------------------------------- */
    particles: {
      countDesktop: 520,
      countMobile: 320,
      mobileMaxWidth: 640    // screens narrower than this count as "mobile"
    },
    decor: {
      petalsDesktop: 18,
      petalsMobile: 10
    },

    /* ---------------------------------------------------------------------
       7. DEVELOPER SWITCHES
       sceneJump: true lets you open index.html?scene=letter to jump straight
       to a scene while you style it. Turn it OFF before you publish.
       --------------------------------------------------------------------- */
    dev: {
      sceneJump: false
    }
  };
})();

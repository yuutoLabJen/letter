/* ==========================================================================
   discord.js — sends the answer (and optional note) straight to your Discord
   webhook, exactly like sendNote() in the old Letter_4_U.html.
   --------------------------------------------------------------------------
   The webhook address lives in config.js (api.webhookUrl). This file builds
   the same "New Love Letter Response" embed as the old page and POSTs it with
   a plain fetch().

   sendResponse() always returns { ok: true } or { ok: false, reason: "..." }.
   It never throws, and it only says ok:true when Discord really replied with
   a success status (204 No Content), so the page can never show a false
   "sent" message.
   ========================================================================== */
(function () {
  'use strict';

  const LoveLetter = (window.LoveLetter = window.LoveLetter || {});

  /** Tidy a note: trim, remove odd control characters, cut to the maximum length. */
  function cleanNote(rawText) {
    const maxLength = LoveLetter.config.note.maxLength;
    return String(rawText || '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim()
      .slice(0, maxLength);
  }

  /** The Discord message — same layout, emoji and colours as Letter_4_U.html. */
  function buildPayload(choice, note) {
    const recipient = LoveLetter.config.letter.recipientName;

    return {
      embeds: [{
        title: '💌 New Love Letter Response',
        color: choice === 'YES' ? 0xd63355 : 0x6b4b5c,
        fields: [
          { name: '👤 Name',   value: recipient || 'Unknown',  inline: false },
          { name: '❤️ Choice', value: choice,                  inline: true },
          { name: '📝 Note',   value: note || 'No note left',  inline: false }
        ],
        footer: { text: new Date().toLocaleString() }
      }]
    };
  }

  /**
   * @param {{answer: 'YES'|'NO', note?: string}} response
   * @returns {Promise<{ok: boolean, reason?: string}>}
   */
  async function sendResponse(response) {
    const settings = LoveLetter.config.api;

    if (response.answer !== 'YES' && response.answer !== 'NO') {
      return { ok: false, reason: 'invalid-answer' };
    }
    if (!settings.webhookUrl) {
      return { ok: false, reason: 'not-configured' };
    }

    const payload = buildPayload(response.answer, cleanNote(response.note));

    // Give up after a few seconds instead of waiting forever.
    const controller = new AbortController();
    const timeoutId = setTimeout(function () { controller.abort(); }, settings.timeoutMs);

    try {
      const reply = await fetch(settings.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      // Discord answers 204 (or 200) when the message was accepted.
      return reply.ok ? { ok: true } : { ok: false, reason: 'discord-error-' + reply.status };
    } catch (error) {
      return { ok: false, reason: error.name === 'AbortError' ? 'timeout' : 'network-error' };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  LoveLetter.discord = {
    cleanNote: cleanNote,
    sendResponse: sendResponse
  };
})();

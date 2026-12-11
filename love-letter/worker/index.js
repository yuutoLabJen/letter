/* ==========================================================================
   worker/index.js — Cloudflare Worker (PLACEHOLDER, built in a later phase)
   --------------------------------------------------------------------------
   Its future job: receive { answer, note, submittedAt } from the website,
   check it, and forward it to Discord using a secret webhook address that is
   stored in Cloudflare (never in the website files). It can also check the
   password on the server if real protection is needed.

   Until then it simply answers "not implemented", so nothing can be sent by
   accident and the website shows an honest error.
   ========================================================================== */
export default {
  async fetch() {
    return new Response(JSON.stringify({ error: 'Not implemented yet' }), {
      status: 501,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

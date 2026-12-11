# Love Letter website

Plain HTML, CSS and JavaScript. No frameworks, no build step.

## Run it
- Quick: double-click `index.html`.
- Better: in VS Code install "Live Server", right-click `index.html` -> "Open with Live Server".
- Or from a terminal inside this folder: `python3 -m http.server 8000`, then open http://localhost:8000

Placeholder password: `open-me`

## Where things are
| File | Purpose |
|---|---|
| `index.html` | All ten scenes, the decor containers, the shared envelope and the two heart canvases |
| `js/config.js` | **Everything you edit**: password hash, letter text, all other sentences, note limit, server address, timings |
| `js/scenes.js` | Shows one scene at a time; the `FLOW` table says which scene may lead to which |
| `js/main.js` | Start-up, password check, and the click handlers for every button |
| `js/envelope.js` | The envelope's states (closed, ready, cracking, flap, rising, open) and opening sequence |
| `js/particles.js` | Particle-heart lifecycle (canvas size, one loop, pause when hidden). Drawing is Phase 4 |
| `js/discord.js` | Sends the answer and note straight to your Discord webhook (address is in `config.js`) |
| `worker/index.js` | Unused placeholder for a Cloudflare Worker (not needed right now) |
| `css/style.css` | Design tokens, base rules, shared pieces and the **phone** layout (Figma M-frames) |
| `css/animations.css` | Button hover feedback now; all real motion is Phase 4. Reduced-motion rule active |
| `css/responsive.css` | The **desktop** layout (Figma D-frames), from 900 px wide and 560 px tall |
| `assets/images/` | The artwork (SVG): scene backgrounds, paper, bouquet, envelope, icons, heart previews |
| `assets/fonts/` | Empty: fonts load from Google Fonts for now (see the note inside) |
| `tools/generate-art.js` | Optional. Regenerates every SVG in `assets/images/` from the Figma numbers (`node tools/generate-art.js`) |

## Scenes
Main: `password` -> `intro` -> `envelope-ready` -> `envelope-opening` -> `letter` -> `question`
YES: `yes-note` -> `yes-heart`  |  NO: `no-message` -> `no-heart`

## Reminders
- The frontend password check is a polite gate, not security (see `config.js`).
- The Discord webhook address now lives in `config.js` (`api.webhookUrl`), so anyone who opens the page's developer tools can read it. If it is ever abused, delete that webhook in Discord and paste a new one.

## Changing the letter
Open `js/config.js` and edit the `letter` block: `salutation`, the list of `paragraphs`
(one string per paragraph) and `signature`. Nothing else needs touching. The paper grows
to fit longer text and the page scrolls if needed.

## How sizing works
Every size in the CSS is written as `calc(N * var(--px))`, where N is the size in the Figma
frame. `--px` is 1px on a screen that matches the frame and scales smoothly on others
(see the comment at the top of `css/style.css`).

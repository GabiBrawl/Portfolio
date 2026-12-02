# Portfolio tools

Tools live here, separate from project posts. `registry.js` provides the shared registry, and `tools.css` styles the shared forms and results using the portfolio design tokens.

Each tool gets a folder with its UI module and calculation logic. Register `{ title, description, render, mount, getShareState }` in `window.portfolioTools` under a stable URL name. `render()` returns markup and `mount(container)` attaches local interactions. A tool that starts timers, media streams, or document-level listeners can return a cleanup function from `mount()`. The app calls it before replacing the view. Bind local listeners within the rendered workspace so they leave with the view.

Set `pageClass: 'compact-tool-page'` to use the compact title and Share row. Inside `tool-workspace`, use `tool-toolbar` and `tool-footer` for the horizontal bars. A `tool-grid` with two `tool-pane` children provides the split layout and stacks on narrow screens. Use `tool-pane-title` for pane headings and `tool-form`, `tool-button`, and `tool-control` for inputs and actions.

`window.copyToolText(text, status, fallbackField)` handles clipboard feedback and selects fallback text when needed. `window.downloadToolBlob(blob, filename)` starts a file download and revokes its temporary URL.

The app also supplies a Share tool button. `getShareState()` returns a small object of URL-safe input values; `readToolState()` reads them from the link fragment. Tool modules validate values before restoring them. Share uses the native browser sheet when available, clipboard otherwise, and selectable text as a final fallback. Generating or typing does not rewrite browser history. The URL retains `?tools=name`, with shared state in the fragment.

Load new modules after the registry and before `assets/js/app.js` in `index.html`, and add their assets to `MANAGED_URLS` in `sw.js` for offline caching. The app builds the tools list from the registry and renders `?tools=name` without a refresh.

Subnet calculator checks: `node --test tools/subnet/calculator.test.js`.

The color palette generator lives in `palette/` and opens at `?tools=palette`. It supports direct color edits, automatic locking, lock-aware generation, a bounded undo history, presets, previews, and hex/CSS/JSON exports. Its pure color functions are in `generator.js`, its UI is in `index.js`, and its swatch styles are in `palette.css`. Checks: `node --test tools/palette/generator.test.js`.

The text generator lives in `text/` and opens at `?tools=text`. The earlier `?tools=gothic` URL remains an alias. Eighteen styles appear as live, filterable previews with independent copy controls. Mathematical alphabet exceptions use Unicode's legacy Letterlike Symbols mappings. Checks: `node --test tools/text/generator.test.js`.

The QR scanner lives in `qr/` and opens at `?tools=qr`. It scans webcam frames or local image files in the browser. Its bundled jsQR decoder is distributed under Apache-2.0; see `qr/JSQR-LICENSE.txt`.

The QR generator lives in `qr-generator/` and opens at `?tools=qr-generator`. It creates downloadable PNG and SVG codes locally for text, Wi-Fi, email, phone, SMS, contacts, and locations with the bundled Project Nayuki QR Code generator (MIT).

Audio Check lives in `sweep/` and opens at `?tools=sweep`. It generates continuous frequency sweeps (20 Hz–20 kHz) with customizable waveforms (sine, triangle, square, sawtooth), logarithmic (exponential) or linear progression curves, acoustic band classification, musical pitch estimation, volume gain with dBFS scaling, hearing safety notices, and uncompressed 16-bit PCM WAV audio export. Its pure synthesis, math, and validation functions are in `generator.js`, its UI and audio controller are in `index.js`, and its styling is in `sweep.css`. Checks: `node --test tools/sweep/generator.test.js`.

The TOTP generator lives in `totp/` and opens at `?tools=totp`. It generates RFC 6238-compatible 6- or 8-digit codes from Base32 secrets or standard `otpauth://` URIs, using the browser's Web Crypto API. Secrets remain in memory only and are never added to share links. Checks: `node --test tools/totp/generator.test.js`.

The Hash Generator opens at `?tools=hash`. It uses Web Crypto to calculate SHA-1, SHA-256, SHA-384, and SHA-512 checksums for text and local files. Checks: `node --test tools/hash/generator.test.js`.

The world clock lives in `world-clock/` and opens at `?tools=world-clock`. It shows a large live clock, lets users add and select IANA time zones, and syncs against UTCtime with a device-clock fallback.

The 3D Model Viewer lives in `model-viewer/` and opens at `?tools=model-viewer`. It renders STL, OBJ geometry, PLY meshes and point clouds, and self-contained GLB/glTF with WebGL 2. The viewer lazy-loads the bundled Three.js r187 renderer, OrbitControls, and format loaders. See `model-viewer/THREE-LICENSE.txt` for the upstream license.

The subnet calculator accepts CIDR prefixes and contiguous dotted-decimal masks. Its host-count helper chooses a conventional subnet with reserved network and broadcast addresses; /31 and /32 remain available through direct input.

Peer-to-Peer File Share opens at `?tools=peer-share`. Quick rooms use the bundled Trystero Nostr transport for signaling with an optional room password. The host can set a limit of 2 to 25 people, including themselves, and change it while the room is open. Manual pairing exchanges compressed offer and answer codes by text or QR image and uses STUN only when requested. Participants can chat and send files directly to connected peers. Chat history stays in the open page. A WebRTC data channel carries each file after the receiver accepts. The receiver saves to a chosen folder or to temporary disk-backed browser storage for download. If both storage paths are unavailable, the in-memory fallback supports up to 256 MiB. See `peer-share/RELAY-LICENSES.txt` for vendored dependencies. Checks: `node --test tools/peer-share/transfer.test.mjs`.

Static project pages are generated into `project-pages/{slug}/` from `posts/index.json` and `posts/post{id}.json` with `node scripts/generate-project-pages.mjs`. Static tool pages and the tools directory hub are generated into `tool-pages/` from `scripts/tool-seo-catalog.mjs` with `node scripts/generate-tool-pages.mjs`, mounting each tool interactively on its canonical URL without redirecting. Keep `sitemap.xml` in sync with `node scripts/generate-sitemap.mjs`.

Design references: [Coolors generator workflow](https://coolors-help.zendesk.com/hc/en-us/articles/360010581980-Generate-a-palette), [Calculator.net subnet inputs](https://www.calculator.net/ip-subnet-calculator.html), [Unicode character mappings](https://www.unicode.org/charts/PDF/U1D400.pdf), and [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share).

The Text Converter opens at `?tools=base64` and updates results as you type. Checks: `node --test tools/base64/transforms.test.js`.

Text Encryption opens at `?tools=encryption`. AES-256-GCM ciphertext uses the versioned `aes256gcm-v1:` format with PBKDF2-SHA-256 (600,000 iterations), a random 16-byte salt, and a random 12-byte nonce. Triple DES, Rabbit, and RC4 use the CryptoJS salted format with the bundled CryptoJS 4.2.0 library. See `encryption/CRYPTOJS-LICENSE.txt`. Share links include settings only. Checks: `node --test tools/encryption/encryption.test.js`.

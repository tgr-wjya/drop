const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%231a1816' stroke='%23d9a441' stroke-width='2'/%3E%3Crect x='9' y='14' width='14' height='11' rx='2.5' fill='none' stroke='%23f2eee8' stroke-width='2'/%3E%3Cpath d='M12 14v-3a4 4 0 0 1 8 0v3' fill='none' stroke='%23d9a441' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='16' cy='19.5' r='1.5' fill='%23d9a441'/%3E%3C/svg%3E";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <meta name="referrer" content="no-referrer" />
  <meta name="description" content="Encrypted temporary notes and live multi-device scratchpad. Encrypted locally in your browser with AES-256-GCM; keys stay in the URL fragment." />
  <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #121110;
      --surface: #1a1816;
      --surface-elevated: #211e1b;
      --well: #151311;
      --border: #2f2b26;
      --border-strong: #49423a;

      --ink: #f2eee8;
      --ink-secondary: #cbc3b8;
      --ink-muted: #9e9589;

      --accent: #d9a441;
      --accent-hover: #e6b455;
      --accent-ink: #17130c;
      --accent-soft: rgba(217, 164, 65, 0.14);
      --accent-border: rgba(217, 164, 65, 0.42);

      --live: #4cc38a;
      --live-soft: rgba(76, 195, 138, 0.13);
      --live-border: rgba(76, 195, 138, 0.38);

      --burn: #e26d63;
      --burn-soft: rgba(226, 109, 99, 0.14);
      --burn-border: rgba(226, 109, 99, 0.44);

      --font-sans: "Inter", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --font-mono: "IBM Plex Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    *, *::before, *::after { box-sizing: border-box; }

    html {
      background-color: var(--bg);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 16px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
      accent-color: var(--accent);
    }

    body {
      margin: 0;
      min-block-size: 100svh;
      background-color: var(--bg);
      background-image: radial-gradient(
        ellipse 75% 42% at 50% -10%,
        rgba(217, 164, 65, 0.08),
        transparent 72%
      );
      color: var(--ink);
    }

    ::selection {
      background: var(--accent);
      color: var(--accent-ink);
    }

    .mono {
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
    }

    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; text-underline-offset: 0.2em; }

    :where(a, button, input, select, textarea, [tabindex]):focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
      border-radius: 3px;
    }

    .skip-link {
      position: absolute;
      inset-inline-start: -9999px;
      top: 12px;
      z-index: 100;
      padding: 10px 16px;
      border-radius: 6px;
      background: var(--accent);
      color: var(--accent-ink);
      font-weight: 600;
      font-size: 0.875rem;
    }
    .skip-link:focus-visible {
      inset-inline-start: 12px;
      text-decoration: none;
    }

    .sr-only {
      position: absolute;
      clip-path: inset(50%);
      overflow: hidden;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      border: 0;
      white-space: nowrap;
    }

    .wrap {
      max-inline-size: 780px;
      margin-inline: auto;
      padding: 24px 20px 56px;
      min-block-size: 100svh;
      display: flex;
      flex-direction: column;
    }

    /* Header */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding-block-end: 18px;
      border-block-end: 1px solid var(--border);
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 600;
      font-size: 0.9375rem;
      letter-spacing: -0.01em;
      color: var(--ink);
    }
    .brand:hover { text-decoration: none; color: var(--accent); }

    .brand-mark {
      inline-size: 24px;
      block-size: 24px;
      flex-shrink: 0;
    }

    .top-nav {
      display: flex;
      align-items: center;
      gap: 18px;
      font-size: 0.875rem;
    }
    .top-nav a { color: var(--ink-muted); }
    .top-nav a:hover { color: var(--ink); text-decoration: none; }

    main {
      flex: 1;
      padding-block: 34px 28px;
    }

    h1 {
      margin: 0 0 8px;
      font-size: clamp(1.65rem, 3.8vw, 2.2rem);
      line-height: 1.18;
      letter-spacing: -0.028em;
      font-weight: 700;
      text-wrap: balance;
      color: var(--ink);
    }

    .lead {
      margin: 0 0 24px;
      color: var(--ink-secondary);
      font-size: 0.96875rem;
      max-inline-size: 62ch;
      text-wrap: pretty;
    }

    .inline-code {
      font-family: var(--font-mono);
      font-size: 0.875em;
      padding: 1px 6px;
      border-radius: 4px;
      background: var(--surface-elevated);
      border: 1px solid var(--border);
      color: var(--accent);
    }

    /* Unified Cipher Composer Desk */
    .desk-card {
      border-radius: 12px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      overflow: hidden;
      transition: border-color 140ms ease;
    }
    .desk-card:focus-within {
      border-color: var(--accent-border);
    }

    .desk-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 11px 16px;
      background: var(--well);
      border-block-end: 1px solid var(--border);
      font-size: 0.8125rem;
    }

    .desk-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 12px;
      color: var(--ink-secondary);
    }

    .lock-icon {
      inline-size: 15px;
      block-size: 15px;
      color: var(--accent);
      flex-shrink: 0;
    }

    .byte-meter {
      color: var(--ink-muted);
      font-size: 0.78125rem;
    }
    .byte-meter.is-warn { color: var(--accent); }
    .byte-meter.is-over { color: var(--burn); font-weight: 600; }

    .editor {
      display: block;
      inline-size: 100%;
      min-block-size: 260px;
      padding: 16px 18px;
      border: 0;
      background: transparent;
      color: var(--ink);
      font-family: var(--font-mono);
      font-size: max(1rem, 0.9375rem);
      line-height: 1.62;
      resize: vertical;
    }
    .editor:focus { outline: none; }
    .editor::placeholder { color: var(--ink-muted); opacity: 0.65; }
    .editor[readonly] {
      background: rgba(21, 19, 17, 0.35);
      color: var(--ink);
    }

    /* Control Dock inside Composer */
    .desk-dock {
      padding: 14px 16px;
      background: var(--well);
      border-block-start: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .dock-row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 14px 16px;
    }

    .dock-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 14px 18px;
    }

    .seg-group {
      border: 0;
      margin: 0;
      padding: 0;
    }
    .seg-legend {
      padding: 0;
      margin-block-end: 6px;
      font-size: 0.75rem;
      font-weight: 500;
      color: var(--ink-muted);
    }

    .seg-track {
      display: inline-flex;
      padding: 3px;
      border-radius: 8px;
      background: var(--surface);
      border: 1px solid var(--border);
      gap: 2px;
    }

    .seg-opt {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-block-size: 36px;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--ink-muted);
      cursor: pointer;
      user-select: none;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .seg-opt:hover { color: var(--ink); }

    .seg-opt input {
      position: absolute;
      inset: 0;
      opacity: 0;
      margin: 0;
      cursor: pointer;
    }
    .seg-opt:has(input:checked) {
      background: var(--surface-elevated);
      color: var(--ink);
      box-shadow: inset 0 0 0 1px var(--border-strong);
    }
    .seg-opt.opt-burn:has(input:checked) {
      background: var(--burn-soft);
      color: #f4aca5;
      box-shadow: inset 0 0 0 1px var(--burn-border);
    }
    .seg-opt.opt-live:has(input:checked) {
      background: var(--live-soft);
      color: #8ee2b9;
      box-shadow: inset 0 0 0 1px var(--live-border);
    }
    .seg-opt:has(input:focus-visible) {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }

    .dock-hint {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--ink-muted);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px 12px;
    }

    .kbd-hint {
      font-size: 0.75rem;
      color: var(--ink-muted);
      opacity: 0.85;
    }

    /* Buttons */
    .btn-primary {
      min-block-size: 44px;
      padding: 0 20px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: var(--accent);
      color: var(--accent-ink);
      font: inherit;
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 140ms ease, opacity 140ms ease;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-primary:disabled { opacity: 0.6; cursor: wait; }

    .btn-secondary {
      min-block-size: 38px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid var(--border-strong);
      background: var(--surface-elevated);
      color: var(--ink);
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: border-color 120ms ease, background-color 120ms ease;
    }
    .btn-secondary:hover {
      border-color: var(--accent-border);
      background: #282420;
      text-decoration: none;
    }

    .btn-danger {
      min-block-size: 38px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid var(--burn-border);
      background: var(--burn-soft);
      color: #f4aca5;
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 120ms ease;
    }
    .btn-danger:hover { background: rgba(226, 109, 99, 0.24); }
    .btn-danger.is-armed {
      background: var(--burn);
      color: #190d0c;
      font-weight: 600;
    }
    .btn-danger:disabled { opacity: 0.55; cursor: wait; }

    /* Status Banners */
    .status-banner {
      margin-block-start: 16px;
      padding: 12px 15px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      border-inline-start: 3px solid var(--accent);
      background: var(--surface);
      color: var(--ink-secondary);
      font-size: 0.875rem;
    }
    .status-good {
      border-color: var(--live-border);
      border-inline-start-color: var(--live);
      background: var(--live-soft);
      color: #b7eed2;
    }
    .status-error {
      border-color: var(--burn-border);
      border-inline-start-color: var(--burn);
      background: var(--burn-soft);
      color: #fbd0cb;
    }

    /* Split-Key Share Capsule */
    .result-box {
      margin-block-start: 20px;
      padding: 18px 20px;
      border-radius: 12px;
      border: 1px solid var(--accent-border);
      background: var(--surface);
    }

    .result-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }

    .result-title {
      margin: 0;
      font-size: 0.96875rem;
      font-weight: 600;
      color: var(--ink);
    }

    .result-sub {
      margin: 4px 0 0;
      font-size: 0.84375rem;
      color: var(--ink-muted);
    }

    .share-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-block-start: 12px;
    }

    .share-input {
      flex: 1 1 280px;
      min-block-size: 42px;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid var(--border-strong);
      background: var(--well);
      color: var(--ink);
      font-size: 0.84375rem;
    }

    .key-split {
      margin-block-start: 12px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 8px;
    }

    .key-part {
      padding: 9px 12px;
      border-radius: 8px;
      background: var(--well);
      border: 1px solid var(--border);
    }
    .key-part-secret {
      border-color: var(--accent-border);
      background: rgba(217, 164, 65, 0.06);
    }
    .key-part-label {
      display: block;
      font-size: 0.72rem;
      color: var(--ink-muted);
      margin-block-end: 2px;
    }
    .key-part-val {
      font-size: 0.8125rem;
      color: var(--ink-secondary);
      word-break: break-all;
    }
    .key-part-secret .key-part-val { color: var(--accent); }

    /* Quiet architecture summary */
    .facts-grid {
      margin: 34px 0 0;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 1px;
      background: var(--border);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
    }

    .fact-cell {
      background: var(--surface);
      padding: 15px 16px;
    }
    .fact-cell dt {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--ink);
    }
    .fact-cell dd {
      margin: 4px 0 0;
      font-size: 0.8125rem;
      line-height: 1.5;
      color: var(--ink-muted);
    }

    /* Burn Gate */
    .gate-box {
      margin-block-start: 20px;
      padding: 26px 24px;
      border-radius: 12px;
      border: 1px solid var(--burn-border);
      background: var(--surface);
    }

    .gate-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 4px 11px;
      border-radius: 999px;
      background: var(--burn-soft);
      border: 1px solid var(--burn-border);
      color: #f4aca5;
      font-size: 0.78125rem;
      font-weight: 600;
      margin-block-end: 12px;
    }

    .gate-title {
      margin: 0 0 6px;
      font-size: 1.15rem;
      font-weight: 600;
      color: var(--ink);
    }

    .gate-copy {
      margin: 0 0 18px;
      color: var(--ink-secondary);
      font-size: 0.9375rem;
      max-inline-size: 54ch;
    }

    .view-heading {
      margin-block-end: 18px;
    }

    /* View / Scratchpad Controls */
    .view-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 11px 16px;
      background: var(--well);
      border-block-start: 1px solid var(--border);
    }

    .pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      font-size: 0.75rem;
      font-weight: 500;
      color: var(--ink-secondary);
    }
    .pill-live {
      border-color: var(--live-border);
      background: var(--live-soft);
      color: #9be8c3;
    }
    .pill-burn {
      border-color: var(--burn-border);
      background: var(--burn-soft);
      color: #f4aca5;
    }
    .pill-dot {
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: currentColor;
    }

    .actions-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    footer {
      margin-block-start: auto;
      padding-block-start: 20px;
      border-block-start: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 16px;
      font-size: 0.8125rem;
      color: var(--ink-muted);
    }

    @media (max-width: 600px) {
      .wrap { padding: 18px 16px 40px; }
      main { padding-block: 24px 20px; }
      .dock-row { flex-direction: column; align-items: stretch; }
      .btn-primary { inline-size: 100%; }
      .editor { min-block-size: 220px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        transition-duration: 0.01ms !important;
        animation-duration: 0.01ms !important;
      }
    }

    @media (forced-colors: active) {
      .desk-card,
      .seg-track,
      .result-box,
      .gate-box,
      .facts-grid,
      .pill,
      .status-banner {
        border: 1px solid CanvasText;
      }
    }
  </style>
</head>
<body>
  <a href="#main-content" class="skip-link">Skip to content</a>

  <div class="wrap">
    <header class="topbar">
      <a href="/" class="brand mono">
        <svg class="brand-mark" viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="26" height="26" rx="6" fill="var(--surface-elevated)" stroke="var(--accent-border)" stroke-width="1.5"/>
          <rect x="7.5" y="12.5" width="13" height="9.5" rx="2" stroke="var(--ink)" stroke-width="1.6"/>
          <path d="M10.5 12.5V10a3.5 3.5 0 0 1 7 0v2.5" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round"/>
          <circle cx="14" cy="17.2" r="1.4" fill="var(--accent)"/>
        </svg>
        <span>drop.tegarwk.dev</span>
      </a>
      <nav aria-label="Primary" class="top-nav">
        <a href="/">New drop</a>
        <a href="https://github.com/tgr-wjya/drop">GitHub</a>
        <a href="https://tegarwk.dev/">tegarwk.dev</a>
      </nav>
    </header>

    <main id="main-content">
      ${bodyHtml}
    </main>

    <footer>
      <span>AES-256-GCM in browser, Cloudflare Durable Objects</span>
      <span>made with ◉‿◉</span>
    </footer>
  </div>
  <script src="/app.js" defer></script>
</body>
</html>`;
}

export function renderCreatePage(): string {
  return layout(
    "drop.tegarwk.dev — Encrypted temporary drop",
    `
    <h1>Encrypted temporary drop.</h1>
    <p class="lead">
      Paste a snippet, note, or token to move across devices. Your browser encrypts it locally and keeps the key after <code class="inline-code">#</code> so the server never sees plaintext.
    </p>

    <form id="create-form" class="desk-card">
      <div class="desk-bar">
        <div class="desk-meta">
          <svg class="lock-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" stroke-width="1.4"/>
            <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
          <span>Local AES-256-GCM</span>
        </div>
        <span id="byte-counter" class="byte-meter mono" aria-live="off">0 B / 48 KB</span>
      </div>

      <label for="drop-text" class="sr-only">Encrypted note text</label>
      <textarea
        id="drop-text"
        name="text"
        class="editor"
        placeholder="Paste code, a command, a link, or a private note..."
        required
      ></textarea>

      <div class="desk-dock">
        <div class="dock-row">
          <div class="dock-controls">
            <fieldset class="seg-group">
              <legend class="seg-legend">Mode</legend>
              <div class="seg-track">
                <label class="seg-opt">
                  <input type="radio" name="drop-mode" value="timed" checked />
                  <span>Timed</span>
                </label>
                <label class="seg-opt opt-burn">
                  <input type="radio" name="drop-mode" value="burn" />
                  <span>Burn once</span>
                </label>
                <label class="seg-opt opt-live">
                  <input type="radio" name="drop-mode" value="live" />
                  <span>Live sync</span>
                </label>
              </div>
            </fieldset>

            <fieldset class="seg-group">
              <legend class="seg-legend">Expires after</legend>
              <div class="seg-track">
                <label class="seg-opt">
                  <input type="radio" name="drop-ttl" value="600" />
                  <span class="mono">10m</span>
                </label>
                <label class="seg-opt">
                  <input type="radio" name="drop-ttl" value="3600" checked />
                  <span class="mono">1h</span>
                </label>
                <label class="seg-opt">
                  <input type="radio" name="drop-ttl" value="86400" />
                  <span class="mono">24h</span>
                </label>
              </div>
            </fieldset>
          </div>

          <button id="create-btn" type="submit" class="btn-primary">Encrypt &amp; create link</button>
        </div>

        <p class="dock-hint">
          <span id="mode-hint">Readable by anyone with the full link until the timer expires.</span>
          <span class="kbd-hint mono">Ctrl/Cmd + Enter</span>
        </p>
      </div>
    </form>

    <div id="create-status" role="status" aria-live="polite" class="status-banner" hidden></div>

    <section id="result-box" class="result-box" aria-labelledby="result-heading" hidden>
      <div class="result-head">
        <div>
          <h2 id="result-heading" class="result-title">Your private link is ready</h2>
          <p class="result-sub">Share the full URL — without the fragment after #, nobody can decrypt it.</p>
        </div>
        <button id="reset-drop-btn" type="button" class="btn-secondary">Create another</button>
      </div>

      <div class="share-row">
        <label for="share-url" class="sr-only">Encrypted share URL</label>
        <input id="share-url" type="text" readonly class="share-input mono" />
        <button id="copy-link-btn" type="button" class="btn-primary">Copy link</button>
        <a id="open-link" href="/" class="btn-secondary">Open drop</a>
      </div>

      <div class="key-split">
        <div class="key-part">
          <span class="key-part-label">Stored on Cloudflare (ciphertext only)</span>
          <span id="split-path" class="key-part-val mono"></span>
        </div>
        <div class="key-part key-part-secret">
          <span class="key-part-label">Stays in your link (never sent over HTTP)</span>
          <span id="split-key" class="key-part-val mono"></span>
        </div>
      </div>
    </section>

    <dl class="facts-grid" aria-label="How drop works">
      <div class="fact-cell">
        <dt>Zero-knowledge encryption</dt>
        <dd>Web Crypto generates a 256-bit AES-GCM key locally. The key lives only in the URL fragment.</dd>
      </div>
      <div class="fact-cell">
        <dt>Scheduled auto-erase</dt>
        <dd>Each drop runs in an isolated Durable Object with an alarm that wipes storage when time runs out.</dd>
      </div>
      <div class="fact-cell">
        <dt>Encrypted live scratchpad</dt>
        <dd>Live sync links your laptop and phone over WebSockets while every edit stays end-to-end encrypted.</dd>
      </div>
    </dl>
    `,
  );
}

export function renderDropPage(dropId: string): string {
  return layout(
    "Encrypted drop — drop.tegarwk.dev",
    `
    <div id="drop-view" data-drop-id="${escapeHtml(dropId)}">
      <h1 class="view-heading">Encrypted drop</h1>
      <div id="view-status" role="status" aria-live="polite" class="status-banner" hidden></div>

      <section id="burn-gate" class="gate-box" aria-labelledby="burn-heading" hidden>
        <span class="gate-badge">
          <span class="pill-dot" aria-hidden="true"></span>
          <span>Burn after reading</span>
        </span>
        <h2 id="burn-heading" class="gate-title">Reveal this one-time note?</h2>
        <p class="gate-copy">
          Decrypting this drop displays the text in your browser and immediately erases the encrypted copy from Cloudflare so it cannot be opened again.
        </p>
        <button id="reveal-btn" type="button" class="btn-primary">Reveal &amp; erase note</button>
      </section>

      <section id="content-box" class="desk-card" aria-label="Decrypted drop" hidden>
        <div class="desk-bar">
          <div class="pills">
            <span id="mode-pill" class="pill">Encrypted drop</span>
            <span id="peers-pill" class="pill pill-live" hidden></span>
            <span id="sync-pill" class="pill" hidden></span>
          </div>
          <div class="pills">
            <span id="view-size" class="byte-meter mono"></span>
            <span id="timer-pill" class="pill mono"></span>
          </div>
        </div>

        <label for="note-content" class="sr-only">Decrypted note text</label>
        <textarea id="note-content" class="editor" readonly></textarea>

        <div class="view-toolbar">
          <div class="actions-row">
            <button id="copy-note-btn" type="button" class="btn-primary">Copy text</button>
            <button id="copy-current-url-btn" type="button" class="btn-secondary">Copy link</button>
          </div>
          <button id="delete-now-btn" type="button" class="btn-danger">Delete now</button>
        </div>
      </section>
    </div>
    `,
  );
}

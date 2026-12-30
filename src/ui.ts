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
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #0e1116;
      --panel: #161b22;
      --panel-alt: #12171e;
      --border: #262e38;
      --border-strong: #374250;
      --ink: #e6edf3;
      --muted: #8b949e;
      --good: #3fb950;
      --good-bg: rgba(63, 185, 80, 0.12);
      --risk: #f85149;
      --risk-bg: rgba(248, 81, 73, 0.14);
      --accent: #58a6ff;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 15px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }

    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-variant-numeric: tabular-nums;
    }

    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    :where(a, button, input, select, textarea):focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .wrap {
      max-width: 720px;
      margin: 0 auto;
      padding: 28px 20px 56px;
    }

    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 18px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 28px;
    }

    .brand { font-weight: 600; font-size: 15px; color: var(--ink); }
    nav { display: flex; gap: 16px; font-size: 13px; }
    nav a { color: var(--muted); }
    nav a:hover { color: var(--ink); }

    h1 {
      margin: 0 0 8px;
      font-size: 26px;
      line-height: 1.25;
      letter-spacing: -0.02em;
    }

    .lead {
      margin: 0 0 22px;
      color: var(--muted);
      max-width: 60ch;
    }

    .editor {
      width: 100%;
      min-height: 220px;
      padding: 14px;
      border-radius: 8px;
      border: 1px solid var(--border-strong);
      background: var(--panel);
      color: var(--ink);
      font-size: 14px;
      line-height: 1.55;
      resize: vertical;
    }

    .controls {
      margin-top: 14px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .options {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px;
      font-size: 13.5px;
      color: var(--ink);
    }

    .field-inline {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      cursor: pointer;
    }

    select {
      min-height: 36px;
      padding: 6px 10px;
      border-radius: 6px;
      border: 1px solid var(--border-strong);
      background: var(--panel);
      color: var(--ink);
      font-size: 13.5px;
    }

    .btn-primary {
      min-height: 40px;
      padding: 9px 18px;
      border-radius: 6px;
      border: 1px solid #388bfd;
      background: #1f6feb;
      color: #ffffff;
      font-weight: 500;
      font-size: 14px;
      cursor: pointer;
    }
    .btn-primary:hover { background: #2c7bf0; }
    .btn-primary:disabled { opacity: 0.6; cursor: wait; }

    .btn-secondary {
      min-height: 36px;
      padding: 7px 13px;
      border-radius: 6px;
      border: 1px solid var(--border-strong);
      background: var(--panel);
      color: var(--ink);
      font-size: 13px;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
    }
    .btn-secondary:hover { background: #1e2530; text-decoration: none; }

    .btn-danger {
      min-height: 36px;
      padding: 7px 13px;
      border-radius: 6px;
      border: 1px solid rgba(248, 81, 73, 0.45);
      background: var(--risk-bg);
      color: #ffa198;
      font-size: 13px;
      cursor: pointer;
    }
    .btn-danger:hover { background: rgba(248, 81, 73, 0.22); }

    .status-banner {
      margin-top: 16px;
      padding: 11px 14px;
      border-radius: 6px;
      border: 1px solid var(--border-strong);
      background: var(--panel);
      font-size: 14px;
    }
    .status-good { border-color: rgba(63, 185, 80, 0.45); background: var(--good-bg); color: #7ee787; }
    .status-error { border-color: rgba(248, 81, 73, 0.5); background: var(--risk-bg); color: #ffdcd7; }

    .result-box, .gate-box, .how-box {
      margin-top: 20px;
      padding: 16px 18px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--panel);
    }

    .share-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
    }

    .share-input {
      flex: 1 1 260px;
      min-height: 38px;
      padding: 8px 12px;
      border-radius: 6px;
      border: 1px solid var(--border-strong);
      background: var(--bg);
      color: var(--ink);
      font-size: 13px;
    }

    .meta-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }

    .pills { display: flex; flex-wrap: wrap; gap: 8px; }
    .pill {
      padding: 3px 10px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: var(--panel-alt);
      font-size: 12px;
      color: var(--muted);
    }

    .actions-row { display: flex; flex-wrap: wrap; gap: 8px; }

    .how-box h2 { margin: 0 0 8px; font-size: 14px; }
    .how-box ul { margin: 0; padding-left: 18px; color: var(--muted); font-size: 13.5px; }
    .how-box li { margin-top: 4px; }

    footer {
      margin-top: 36px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 13px;
      color: var(--muted);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
    }

    @media (forced-colors: active) {
      .editor, .result-box, .gate-box, .how-box, .pill { border: 1px solid CanvasText; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <a href="/" class="brand mono">drop.tegarwk.dev</a>
      <nav aria-label="Primary">
        <a href="/">New drop</a>
        <a href="https://github.com/tgr-wjya/drop">GitHub</a>
        <a href="https://tegarwk.dev/">tegarwk.dev</a>
      </nav>
    </header>

    <main>
      ${bodyHtml}
    </main>

    <footer>
      <span>AES-256-GCM in browser · Cloudflare Durable Objects</span>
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
      Paste a snippet, note, or link to share across devices. Your browser encrypts it before sending — the decryption key stays after the <code class="mono">#</code> in the link, so the server never sees what you wrote.
    </p>

    <form id="create-form">
      <label for="drop-text" class="sr-only">Note text</label>
      <textarea
        id="drop-text"
        class="editor mono"
        placeholder="Paste code, a command, or a note..."
        required
      ></textarea>

      <div class="controls">
        <div class="options">
          <label class="field-inline" for="drop-ttl">
            <span>Expires</span>
            <select id="drop-ttl">
              <option value="600">10 minutes</option>
              <option value="3600" selected>1 hour</option>
              <option value="86400">24 hours</option>
            </select>
          </label>

          <label class="field-inline">
            <input id="drop-burn" type="checkbox" />
            <span>Burn after reading</span>
          </label>

          <label class="field-inline">
            <input id="drop-live" type="checkbox" />
            <span>Live sync (multi-device)</span>
          </label>
        </div>

        <button id="create-btn" type="submit" class="btn-primary">Encrypt &amp; create link</button>
      </div>
    </form>

    <div id="create-status" role="status" aria-live="polite" class="status-banner" hidden></div>

    <section id="result-box" class="result-box" aria-label="Encrypted share link" hidden>
      <strong>Your private link is ready</strong>
      <p class="lead" style="margin: 4px 0 0; font-size: 13px;">
        Anyone with this full URL can decrypt the note until it expires.
      </p>
      <div class="share-row">
        <label for="share-url" class="sr-only">Share URL</label>
        <input id="share-url" type="text" readonly class="share-input mono" />
        <button id="copy-link-btn" type="button" class="btn-secondary">Copy link</button>
        <a id="open-link" href="/" class="btn-secondary">Open</a>
      </div>
    </section>

    <section class="how-box" aria-labelledby="how-heading">
      <h2 id="how-heading">How it works</h2>
      <ul>
        <li><strong>End-to-end encrypted:</strong> AES-256-GCM runs in your browser. The key in <code class="mono">#...</code> is never sent over HTTP.</li>
        <li><strong>Auto-erased:</strong> Each drop lives in its own Cloudflare Durable Object with a scheduled alarm that wipes storage when time runs out.</li>
        <li><strong>Live sync mode:</strong> Connects multiple devices over encrypted WebSockets so edits appear instantly on your laptop and phone.</li>
      </ul>
    </section>
    `,
  );
}

export function renderDropPage(dropId: string): string {
  return layout(
    "Encrypted drop — drop.tegarwk.dev",
    `
    <div id="drop-view" data-drop-id="${escapeHtml(dropId)}">
      <h1>Encrypted drop</h1>
      <div id="view-status" role="status" aria-live="polite" class="status-banner" hidden></div>

      <section id="burn-gate" class="gate-box" hidden>
        <strong>One-time secret note</strong>
        <p class="lead" style="margin: 6px 0 14px; font-size: 14px;">
          This note is set to burn after reading. Click below to decrypt it once and erase it from the server permanently.
        </p>
        <button id="reveal-btn" type="button" class="btn-primary">Reveal &amp; erase note</button>
      </section>

      <section id="content-box" hidden>
        <div class="meta-bar">
          <div class="pills">
            <span id="mode-pill" class="pill">Encrypted drop</span>
            <span id="timer-pill" class="pill mono"></span>
            <span id="peers-pill" class="pill" hidden></span>
          </div>
          <div class="actions-row">
            <button id="copy-note-btn" type="button" class="btn-secondary">Copy text</button>
            <button id="copy-current-url-btn" type="button" class="btn-secondary">Copy link</button>
            <button id="delete-now-btn" type="button" class="btn-danger">Delete now</button>
          </div>
        </div>

        <label for="note-content" class="sr-only">Decrypted note text</label>
        <textarea id="note-content" class="editor mono" readonly></textarea>
      </section>
    </div>
    `,
  );
}

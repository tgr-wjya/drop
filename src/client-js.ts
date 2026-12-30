/**
 * Browser client module served at /app.js under strict CSP (script-src 'self').
 * Handles local AES-256-GCM encryption/decryption using the URL #fragment key
 * and real-time Durable Objects WebSocket sync for live scratchpads.
 */
export const CLIENT_JS = `"use strict";
(() => {
  const MAX_TEXT_BYTES = 48000;

  function bytesToB64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  }

  function b64UrlToBytes(str) {
    const padded = str.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(str.length / 4) * 4, "=");
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function generateKey() {
    const raw = new Uint8Array(32);
    crypto.getRandomValues(raw);
    return bytesToB64Url(raw);
  }

  async function importKey(b64Key, usage) {
    return crypto.subtle.importKey("raw", b64UrlToBytes(b64Key), "AES-GCM", false, [usage]);
  }

  async function encryptText(text, b64Key) {
    const key = await importKey(b64Key, "encrypt");
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
    return { ciphertext: bytesToB64Url(new Uint8Array(buf)), iv: bytesToB64Url(iv) };
  }

  async function decryptText(ciphertext, iv, b64Key) {
    const key = await importKey(b64Key, "decrypt");
    const buf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64UrlToBytes(iv) },
      key,
      b64UrlToBytes(ciphertext)
    );
    return new TextDecoder().decode(buf);
  }

  function formatRemaining(expiresAt) {
    const diffSec = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
    if (diffSec <= 0) return "Expired";
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    if (hrs > 0) return hrs + "h " + mins + "m left";
    if (mins > 0) return mins + "m " + secs + "s left";
    return secs + "s left";
  }

  function setStatus(el, msg, kind) {
    if (!el) return;
    el.textContent = msg;
    el.className = "status-banner" + (kind ? " status-" + kind : "");
    el.hidden = !msg;
  }

  // ---- CREATE PAGE ----
  const createForm = document.getElementById("create-form");
  if (createForm) {
    const textEl = document.getElementById("drop-text");
    const ttlEl = document.getElementById("drop-ttl");
    const burnEl = document.getElementById("drop-burn");
    const liveEl = document.getElementById("drop-live");
    const submitBtn = document.getElementById("create-btn");
    const statusEl = document.getElementById("create-status");
    const resultBox = document.getElementById("result-box");
    const shareInput = document.getElementById("share-url");
    const copyBtn = document.getElementById("copy-link-btn");
    const openLink = document.getElementById("open-link");

    // Live sync and burn-after-read are mutually exclusive
    liveEl?.addEventListener("change", () => {
      if (liveEl.checked && burnEl) {
        burnEl.checked = false;
        burnEl.disabled = true;
      } else if (burnEl) {
        burnEl.disabled = false;
      }
    });

    copyBtn?.addEventListener("click", async () => {
      if (!shareInput?.value) return;
      try {
        await navigator.clipboard.writeText(shareInput.value);
        copyBtn.textContent = "Copied";
        setTimeout(() => { copyBtn.textContent = "Copy link"; }, 1800);
      } catch {
        shareInput.select();
      }
    });

    createForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = textEl?.value ?? "";
      if (!text.trim()) {
        setStatus(statusEl, "Write or paste something first.", "error");
        return;
      }
      if (new TextEncoder().encode(text).length > MAX_TEXT_BYTES) {
        setStatus(statusEl, "Note is too large (maximum 48 KB).", "error");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Encrypting...";
      setStatus(statusEl, "", "");

      try {
        const key = await generateKey();
        const { ciphertext, iv } = await encryptText(text, key);
        const res = await fetch("/api/drops", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ciphertext,
            iv,
            ttlSeconds: Number(ttlEl?.value || 3600),
            burnAfterRead: Boolean(burnEl?.checked && !liveEl?.checked),
            liveSync: Boolean(liveEl?.checked),
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not save encrypted drop.");
        }

        const url = window.location.origin + "/d/" + data.id + "#" + key;
        if (shareInput) shareInput.value = url;
        if (openLink) openLink.href = url;
        if (resultBox) resultBox.hidden = false;

        if (data.liveSync) {
          window.location.href = url;
          return;
        }

        setStatus(statusEl, "Encrypted locally and saved. Share the link below.", "good");
      } catch (err) {
        setStatus(statusEl, err instanceof Error ? err.message : "Encryption failed.", "error");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Encrypt & create link";
      }
    });
  }

  // ---- VIEW / LIVE SCRATCHPAD PAGE ----
  const viewRoot = document.getElementById("drop-view");
  if (viewRoot) {
    const dropId = viewRoot.dataset.dropId;
    const key = window.location.hash.replace(/^#/, "").trim();
    const statusEl = document.getElementById("view-status");
    const gateBox = document.getElementById("burn-gate");
    const revealBtn = document.getElementById("reveal-btn");
    const contentBox = document.getElementById("content-box");
    const noteEl = document.getElementById("note-content");
    const modePill = document.getElementById("mode-pill");
    const timerPill = document.getElementById("timer-pill");
    const peersPill = document.getElementById("peers-pill");
    const copyNoteBtn = document.getElementById("copy-note-btn");
    const copyUrlBtn = document.getElementById("copy-current-url-btn");
    const deleteBtn = document.getElementById("delete-now-btn");

    let expiresAt = 0;
    let timerHandle = 0;
    let ws = null;
    let pushTimer = 0;
    let applyingRemote = false;

    function startCountdown(ts) {
      expiresAt = ts;
      if (timerHandle) clearInterval(timerHandle);
      const tick = () => {
        if (timerPill) timerPill.textContent = formatRemaining(expiresAt);
      };
      tick();
      timerHandle = setInterval(tick, 1000);
    }

    copyNoteBtn?.addEventListener("click", async () => {
      if (!noteEl) return;
      try {
        await navigator.clipboard.writeText(noteEl.value);
        copyNoteBtn.textContent = "Copied";
        setTimeout(() => { copyNoteBtn.textContent = "Copy text"; }, 1800);
      } catch {
        noteEl.select();
      }
    });

    copyUrlBtn?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        copyUrlBtn.textContent = "Link copied";
        setTimeout(() => { copyUrlBtn.textContent = "Copy link"; }, 1800);
      } catch {
        // Ignore clipboard errors
      }
    });

    deleteBtn?.addEventListener("click", async () => {
      deleteBtn.disabled = true;
      try {
        await fetch("/api/drops/" + encodeURIComponent(dropId), { method: "DELETE" });
        if (ws) ws.close();
        if (contentBox) contentBox.hidden = true;
        if (gateBox) gateBox.hidden = true;
        setStatus(statusEl, "Deleted permanently from Cloudflare.", "good");
      } catch {
        setStatus(statusEl, "Could not delete drop right now.", "error");
        deleteBtn.disabled = false;
      }
    });

    async function revealAndDecrypt() {
      setStatus(statusEl, "Decrypting in your browser...", "");
      const res = await fetch("/api/drops/" + encodeURIComponent(dropId) + "/read", { method: "POST" });
      if (res.status === 404) {
        if (gateBox) gateBox.hidden = true;
        setStatus(statusEl, "This drop does not exist, already expired, or was burned after reading.", "error");
        return;
      }
      if (!res.ok) {
        setStatus(statusEl, "Failed to load encrypted note.", "error");
        return;
      }

      const payload = await res.json();
      try {
        const plain = await decryptText(payload.ciphertext, payload.iv, key);
        if (gateBox) gateBox.hidden = true;
        if (contentBox) contentBox.hidden = false;
        if (noteEl) {
          noteEl.value = plain;
          noteEl.readOnly = !payload.liveSync;
        }
        if (modePill) {
          modePill.textContent = payload.burned
            ? "Burned from server"
            : payload.liveSync
              ? "Live encrypted sync"
              : "Timed encrypted drop";
        }
        if (payload.burned && deleteBtn) deleteBtn.hidden = true;
        if (payload.expiresAt) startCountdown(payload.expiresAt);
        setStatus(
          statusEl,
          payload.burned
            ? "Decrypted locally. The server copy has been permanently erased."
            : "",
          payload.burned ? "good" : ""
        );
      } catch {
        setStatus(statusEl, "Decryption failed — the secret key in the URL link is missing or invalid.", "error");
      }
    }

    function connectLiveSync() {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = proto + "//" + window.location.host + "/api/drops/" + encodeURIComponent(dropId) + "/ws";
      ws = new WebSocket(wsUrl);

      ws.addEventListener("message", async (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (typeof msg.peers === "number" && peersPill) {
            peersPill.hidden = false;
            peersPill.textContent = msg.peers + (msg.peers === 1 ? " device connected" : " devices connected");
          }
          if (msg.type === "snapshot" || msg.type === "update") {
            const plain = await decryptText(msg.ciphertext, msg.iv, key);
            if (contentBox) contentBox.hidden = false;
            if (modePill) modePill.textContent = "Live encrypted sync";
            if (msg.expiresAt) startCountdown(msg.expiresAt);
            if (noteEl) {
              noteEl.readOnly = false;
              if (noteEl.value !== plain) {
                applyingRemote = true;
                noteEl.value = plain;
                applyingRemote = false;
              }
            }
            setStatus(statusEl, "", "");
          } else if (msg.type === "expired" || msg.type === "deleted") {
            if (noteEl) noteEl.readOnly = true;
            setStatus(
              statusEl,
              msg.type === "expired"
                ? "This scratchpad expired and was wiped from Cloudflare."
                : "This scratchpad was deleted.",
              "error"
            );
          }
        } catch {
          setStatus(statusEl, "Could not decrypt live update — check your URL key.", "error");
        }
      });

      ws.addEventListener("close", () => {
        if (peersPill && !statusEl?.textContent) {
          peersPill.textContent = "Disconnected";
        }
      });

      noteEl?.addEventListener("input", () => {
        if (applyingRemote || !ws || ws.readyState !== WebSocket.OPEN) return;
        if (pushTimer) clearTimeout(pushTimer);
        pushTimer = setTimeout(async () => {
          const current = noteEl.value;
          if (new TextEncoder().encode(current).length > MAX_TEXT_BYTES) {
            setStatus(statusEl, "Note exceeds 48 KB limit.", "error");
            return;
          }
          try {
            const { ciphertext, iv } = await encryptText(current, key);
            ws.send(JSON.stringify({ type: "update", ciphertext, iv }));
          } catch {
            setStatus(statusEl, "Failed to encrypt update.", "error");
          }
        }, 180);
      });
    }

    async function initView() {
      if (!key) {
        setStatus(statusEl, "Missing decryption key after '#' in the URL. Ask the sender for the full link.", "error");
        return;
      }

      const res = await fetch("/api/drops/" + encodeURIComponent(dropId) + "/meta");
      if (!res.ok) {
        setStatus(statusEl, "Could not check drop status.", "error");
        return;
      }
      const meta = await res.json();
      if (!meta.exists) {
        setStatus(statusEl, "This drop does not exist, already expired, or was burned after reading.", "error");
        return;
      }

      if (meta.liveSync) {
        connectLiveSync();
      } else if (meta.burnAfterRead) {
        if (gateBox) gateBox.hidden = false;
        revealBtn?.addEventListener("click", () => {
          revealBtn.disabled = true;
          revealAndDecrypt();
        });
      } else {
        revealAndDecrypt();
      }
    }

    initView();
  }
})();
`;

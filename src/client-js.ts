/**
 * Browser client module served at /app.js under strict CSP (script-src 'self').
 * Handles local AES-256-GCM encryption/decryption using the URL #fragment key
 * and real-time Durable Objects WebSocket sync for live scratchpads.
 */
export const CLIENT_JS = `"use strict";
(() => {
  const MAX_TEXT_BYTES = 48000;
  const encoder = new TextEncoder();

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

  function formatBytes(byteLen) {
    if (byteLen < 1024) return byteLen + " B";
    return (byteLen / 1024).toFixed(1) + " KB";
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
    const data = encoder.encode(text);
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

  function setPill(el, text, variant) {
    if (!el) return;
    el.textContent = "";
    if (variant === "live" || variant === "burn") {
      const dot = document.createElement("span");
      dot.className = "pill-dot";
      dot.setAttribute("aria-hidden", "true");
      el.appendChild(dot);
    }
    const label = document.createElement("span");
    label.textContent = text;
    el.appendChild(label);
    el.className = "pill" + (variant ? " pill-" + variant : "");
  }

  // ---- CREATE PAGE ----
  const createForm = document.getElementById("create-form");
  if (createForm) {
    const textEl = document.getElementById("drop-text");
    const byteCounter = document.getElementById("byte-counter");
    const modeHint = document.getElementById("mode-hint");
    const submitBtn = document.getElementById("create-btn");
    const statusEl = document.getElementById("create-status");
    const resultBox = document.getElementById("result-box");
    const shareInput = document.getElementById("share-url");
    const splitPath = document.getElementById("split-path");
    const splitKey = document.getElementById("split-key");
    const copyBtn = document.getElementById("copy-link-btn");
    const openLink = document.getElementById("open-link");
    const resetBtn = document.getElementById("reset-drop-btn");

    const modeMeta = {
      timed: {
        hint: "Readable by anyone with the full link until the timer expires.",
        cta: "Encrypt & create link",
      },
      burn: {
        hint: "Erased from Cloudflare the moment it is revealed once. Safe against chat preview bots.",
        cta: "Encrypt one-time link",
      },
      live: {
        hint: "Opens an encrypted WebSocket scratchpad synced live across all devices holding the link.",
        cta: "Open live scratchpad",
      },
    };

    function selectedMode() {
      const checked = createForm.querySelector('input[name="drop-mode"]:checked');
      return checked ? checked.value : "timed";
    }

    function selectedTtl() {
      const checked = createForm.querySelector('input[name="drop-ttl"]:checked');
      return Number(checked ? checked.value : 3600);
    }

    function updateModeUI() {
      const info = modeMeta[selectedMode()] || modeMeta.timed;
      if (modeHint) modeHint.textContent = info.hint;
      if (submitBtn && !submitBtn.disabled) submitBtn.textContent = info.cta;
    }

    function updateByteCounter() {
      if (!byteCounter || !textEl) return;
      const bytes = encoder.encode(textEl.value).length;
      byteCounter.textContent = formatBytes(bytes) + " / 48 KB";
      byteCounter.className =
        "byte-meter mono" +
        (bytes > MAX_TEXT_BYTES ? " is-over" : bytes > MAX_TEXT_BYTES * 0.85 ? " is-warn" : "");
      if (bytes <= MAX_TEXT_BYTES && statusEl?.classList.contains("status-error")) {
        setStatus(statusEl, "", "");
      }
    }

    createForm.addEventListener("change", (e) => {
      if (e.target && e.target.name === "drop-mode") updateModeUI();
    });

    textEl?.addEventListener("input", updateByteCounter);

    textEl?.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        createForm.requestSubmit();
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

    resetBtn?.addEventListener("click", () => {
      if (textEl) {
        textEl.value = "";
        textEl.focus();
      }
      updateByteCounter();
      if (resultBox) resultBox.hidden = true;
      setStatus(statusEl, "", "");
    });

    updateModeUI();
    updateByteCounter();

    createForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = textEl?.value ?? "";
      if (!text.trim()) {
        setStatus(statusEl, "Paste or write a note before encrypting.", "error");
        textEl?.focus();
        return;
      }
      if (encoder.encode(text).length > MAX_TEXT_BYTES) {
        setStatus(statusEl, "Note exceeds the 48 KB limit. Trim the text and try again.", "error");
        textEl?.focus();
        return;
      }

      const mode = selectedMode();
      const burnAfterRead = mode === "burn";
      const liveSync = mode === "live";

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
            ttlSeconds: selectedTtl(),
            burnAfterRead,
            liveSync,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not save encrypted drop.");
        }

        const pathPart = "/d/" + data.id;
        const url = window.location.origin + pathPart + "#" + key;

        if (data.liveSync) {
          window.location.href = url;
          return;
        }

        if (shareInput) shareInput.value = url;
        if (openLink) openLink.href = url;
        if (splitPath) splitPath.textContent = pathPart;
        if (splitKey) splitKey.textContent = "#" + key.slice(0, 12) + "..." + key.slice(-6);
        if (resultBox) {
          resultBox.hidden = false;
          resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }

        setStatus(statusEl, "Encrypted in your browser and saved. Copy the private link below.", "good");
      } catch (err) {
        setStatus(statusEl, err instanceof Error ? err.message : "Encryption failed.", "error");
      } finally {
        submitBtn.disabled = false;
        updateModeUI();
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
    const syncPill = document.getElementById("sync-pill");
    const viewSizeEl = document.getElementById("view-size");
    const copyNoteBtn = document.getElementById("copy-note-btn");
    const copyUrlBtn = document.getElementById("copy-current-url-btn");
    const deleteBtn = document.getElementById("delete-now-btn");

    let expiresAt = 0;
    let timerHandle = 0;
    let ws = null;
    let pushTimer = 0;
    let applyingRemote = false;
    let deleteArmed = false;
    let deleteArmTimer = 0;

    function updateViewSize(text) {
      if (!viewSizeEl) return;
      viewSizeEl.textContent = formatBytes(encoder.encode(text).length);
    }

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

    function disarmDelete() {
      deleteArmed = false;
      if (deleteArmTimer) clearTimeout(deleteArmTimer);
      if (deleteBtn) {
        deleteBtn.textContent = "Delete now";
        deleteBtn.classList.remove("is-armed");
      }
    }

    deleteBtn?.addEventListener("click", async () => {
      if (!deleteArmed) {
        deleteArmed = true;
        deleteBtn.textContent = "Confirm delete";
        deleteBtn.classList.add("is-armed");
        deleteArmTimer = setTimeout(disarmDelete, 4000);
        return;
      }

      if (deleteArmTimer) clearTimeout(deleteArmTimer);
      deleteBtn.disabled = true;
      deleteBtn.textContent = "Deleting...";
      try {
        await fetch("/api/drops/" + encodeURIComponent(dropId), { method: "DELETE" });
        if (ws) ws.close();
        if (contentBox) contentBox.hidden = true;
        if (gateBox) gateBox.hidden = true;
        setStatus(statusEl, "Deleted permanently from Cloudflare.", "good");
      } catch {
        setStatus(statusEl, "Could not delete drop right now. Try again.", "error");
        deleteBtn.disabled = false;
        disarmDelete();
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
        updateViewSize(plain);
        if (payload.burned) {
          setPill(modePill, "Burned from server", "burn");
          if (deleteBtn) deleteBtn.hidden = true;
          if (copyUrlBtn) copyUrlBtn.hidden = true;
          if (timerPill) timerPill.hidden = true;
        } else if (payload.liveSync) {
          setPill(modePill, "Live encrypted sync", "live");
        } else {
          setPill(modePill, "Timed encrypted drop", "");
        }
        if (payload.expiresAt && !payload.burned) startCountdown(payload.expiresAt);
        setStatus(
          statusEl,
          payload.burned
            ? "Decrypted locally. The server copy has been permanently erased."
            : "",
          payload.burned ? "good" : ""
        );
      } catch {
        setStatus(statusEl, "Decryption failed — the secret key after # in the URL is missing or invalid.", "error");
      }
    }

    function connectLiveSync() {
      setStatus(statusEl, "Connecting encrypted live scratchpad...", "");
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = proto + "//" + window.location.host + "/api/drops/" + encodeURIComponent(dropId) + "/ws";
      ws = new WebSocket(wsUrl);

      ws.addEventListener("message", async (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (typeof msg.peers === "number" && peersPill) {
            peersPill.hidden = false;
            setPill(peersPill, msg.peers + (msg.peers === 1 ? " device" : " devices"), "live");
          }
          if (msg.type === "snapshot" || msg.type === "update") {
            const plain = await decryptText(msg.ciphertext, msg.iv, key);
            if (contentBox) contentBox.hidden = false;
            setPill(modePill, "Live encrypted sync", "live");
            if (syncPill) {
              syncPill.hidden = false;
              syncPill.textContent = "Synced";
            }
            if (msg.expiresAt) startCountdown(msg.expiresAt);
            if (noteEl) {
              noteEl.readOnly = false;
              if (noteEl.value !== plain) {
                applyingRemote = true;
                noteEl.value = plain;
                applyingRemote = false;
              }
            }
            updateViewSize(plain);
            setStatus(statusEl, "", "");
          } else if (msg.type === "expired" || msg.type === "deleted") {
            if (noteEl) noteEl.readOnly = true;
            if (syncPill) syncPill.textContent = "Closed";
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
          setPill(peersPill, "Disconnected", "");
        }
      });

      noteEl?.addEventListener("input", () => {
        updateViewSize(noteEl.value);
        if (applyingRemote || !ws || ws.readyState !== WebSocket.OPEN) return;
        if (syncPill) {
          syncPill.hidden = false;
          syncPill.textContent = "Encrypting...";
        }
        if (pushTimer) clearTimeout(pushTimer);
        pushTimer = setTimeout(async () => {
          const current = noteEl.value;
          if (encoder.encode(current).length > MAX_TEXT_BYTES) {
            setStatus(statusEl, "Note exceeds the 48 KB limit.", "error");
            if (syncPill) syncPill.textContent = "Over limit";
            return;
          }
          try {
            const { ciphertext, iv } = await encryptText(current, key);
            ws.send(JSON.stringify({ type: "update", ciphertext, iv }));
            if (syncPill) syncPill.textContent = "Synced";
            setStatus(statusEl, "", "");
          } catch {
            setStatus(statusEl, "Failed to encrypt update.", "error");
          }
        }, 180);
      });
    }

    async function initView() {
      if (!key) {
        setStatus(statusEl, "Missing decryption key after # in the URL. Ask the sender for the full link.", "error");
        return;
      }

      setStatus(statusEl, "Checking encrypted drop...", "");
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
        setStatus(statusEl, "", "");
        if (gateBox) gateBox.hidden = false;
        revealBtn?.addEventListener("click", () => {
          revealBtn.disabled = true;
          revealBtn.textContent = "Decrypting...";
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

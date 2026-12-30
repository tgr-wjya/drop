import { describe, expect, it } from "vitest";
import { type AppEnv, createApp } from "../src/app";
import {
  type CreateDropInput,
  createDropSchema,
  type DropPayload,
  decryptUtf8,
  encryptUtf8,
  generateDropId,
  generateKeyBase64Url,
  isValidDropId,
} from "../src/lib/protocol";

function createMockEnv(allowed = true) {
  const store = new Map<string, DropPayload>();

  const env = {
    PUBLIC_HOST: "drop.tegarwk.dev",
    DROP_LIMITER: {
      limit: async () => ({ success: allowed }),
    },
    DROP_ROOM: {
      getByName(id: string) {
        return {
          async createDrop(input: CreateDropInput) {
            const expiresAt = Date.now() + input.ttlSeconds * 1000;
            const liveSync = input.liveSync;
            const burnAfterRead = liveSync ? false : input.burnAfterRead;
            store.set(id, {
              ciphertext: input.ciphertext,
              iv: input.iv,
              burnAfterRead,
              liveSync,
              expiresAt,
              rev: 1,
              peers: 0,
              burned: false,
            });
            return { expiresAt, burnAfterRead, liveSync };
          },
          async getMetadata() {
            const item = store.get(id);
            if (!item) {
              return {
                exists: false,
                burnAfterRead: false,
                liveSync: false,
                expiresAt: 0,
                rev: 0,
                peers: 0,
              };
            }
            return {
              exists: true,
              burnAfterRead: item.burnAfterRead,
              liveSync: item.liveSync,
              expiresAt: item.expiresAt,
              rev: item.rev,
              peers: 0,
            };
          },
          async readDrop() {
            const item = store.get(id);
            if (!item) return null;
            const out = { ...item, burned: item.burnAfterRead };
            if (item.burnAfterRead) store.delete(id);
            return out;
          },
          async deleteDrop() {
            return store.delete(id);
          },
        };
      },
    },
  } as unknown as AppEnv;

  return { env, store };
}

describe("zero-knowledge AES-256-GCM protocol", () => {
  it("encrypts and decrypts UTF-8 text cleanly and rejects wrong keys", async () => {
    const key = await generateKeyBase64Url();
    const wrongKey = await generateKeyBase64Url();
    const message = "ssh-ed25519 secret note — halo indonesia ◉‿◉";

    const { ciphertext, iv } = await encryptUtf8(message, key);
    expect(ciphertext).not.toContain("secret");
    expect(await decryptUtf8(ciphertext, iv, key)).toBe(message);
    await expect(decryptUtf8(ciphertext, iv, wrongKey)).rejects.toThrow();
  });

  it("validates drop IDs and allowed TTLs strictly", () => {
    const id = generateDropId();
    expect(isValidDropId(id)).toBe(true);
    expect(isValidDropId("../etc/passwd")).toBe(false);
    expect(isValidDropId("short")).toBe(false);

    expect(
      createDropSchema.safeParse({
        ciphertext: "ABCDEFGHIJKLMNOPQRST",
        iv: "ABCDEFGHIJKLMNOP",
        ttlSeconds: 999999,
      }).success,
    ).toBe(false);
  });
});

describe("drop Worker HTTP API", () => {
  const app = createApp();

  it("serves homepage with strict CSP (no inline scripts) and no-referrer", async () => {
    const { env } = createMockEnv();
    const res = await app.request("/", {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(res.headers.get("Content-Security-Policy")).toContain("script-src 'self'");
    const html = await res.text();
    expect(html).toContain('src="/app.js"');
  });

  it("creates, inspects metadata without burning, then burns after first POST read", async () => {
    const { env } = createMockEnv();
    const key = await generateKeyBase64Url();
    const { ciphertext, iv } = await encryptUtf8("one-time secret", key);

    const createRes = await app.request(
      "/api/drops",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ciphertext,
          iv,
          ttlSeconds: 600,
          burnAfterRead: true,
          liveSync: false,
        }),
      },
      env,
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string; burnAfterRead: boolean };
    expect(created.burnAfterRead).toBe(true);

    // Metadata peek (safe for preview bots) must NOT burn the note
    const meta1 = await app.request(`/api/drops/${created.id}/meta`, {}, env);
    expect(((await meta1.json()) as { exists: boolean }).exists).toBe(true);

    // First POST read returns ciphertext and burns it
    const read1 = await app.request(`/api/drops/${created.id}/read`, { method: "POST" }, env);
    expect(read1.status).toBe(200);
    const payload = (await read1.json()) as DropPayload;
    expect(payload.burned).toBe(true);
    expect(await decryptUtf8(payload.ciphertext, payload.iv, key)).toBe("one-time secret");

    // Second read must return 404
    const read2 = await app.request(`/api/drops/${created.id}/read`, { method: "POST" }, env);
    expect(read2.status).toBe(404);
  });

  it("enforces rate limiting on drop creation", async () => {
    const { env } = createMockEnv(false);
    const res = await app.request(
      "/api/drops",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ciphertext: "ABCDEFGHIJKLMNOPQRST",
          iv: "ABCDEFGHIJKLMNOP",
          ttlSeconds: 600,
        }),
      },
      env,
    );
    expect(res.status).toBe(429);
  });
});

import { z } from "zod";

export const MAX_CIPHERTEXT_CHARS = 96_000;
export const ALLOWED_TTLS = [600, 3600, 86400] as const;

const DROP_ID_RE = /^[A-Za-z0-9_-]{8,32}$/;
const B64URL_RE = /^[A-Za-z0-9_-]+$/;

export const createDropSchema = z.object({
  ciphertext: z.string().min(16).max(MAX_CIPHERTEXT_CHARS).regex(B64URL_RE),
  iv: z.string().min(12).max(32).regex(B64URL_RE),
  ttlSeconds: z
    .number()
    .int()
    .refine((v) => (ALLOWED_TTLS as readonly number[]).includes(v), {
      message: "TTL must be 600, 3600, or 86400 seconds",
    }),
  burnAfterRead: z.boolean().default(false),
  liveSync: z.boolean().default(false),
});

export type CreateDropInput = z.infer<typeof createDropSchema>;

export const wsUpdateSchema = z.object({
  type: z.literal("update"),
  ciphertext: z.string().min(16).max(MAX_CIPHERTEXT_CHARS).regex(B64URL_RE),
  iv: z.string().min(12).max(32).regex(B64URL_RE),
});

export interface DropMetadata {
  exists: boolean;
  burnAfterRead: boolean;
  liveSync: boolean;
  expiresAt: number;
  rev: number;
  peers: number;
}

export interface DropPayload {
  ciphertext: string;
  iv: string;
  burnAfterRead: boolean;
  liveSync: boolean;
  expiresAt: number;
  rev: number;
  peers: number;
  burned: boolean;
}

export function isValidDropId(id: string): boolean {
  return DROP_ID_RE.test(id);
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function base64UrlToBytes(input: string): Uint8Array {
  const padded = input
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .padEnd(Math.ceil(input.length / 4) * 4, "=");
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function generateDropId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

/**
 * Pure Web Crypto AES-256-GCM helpers mirroring the browser client
 * for deterministic round-trip & tamper tests.
 */
export async function generateKeyBase64Url(): Promise<string> {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  return bytesToBase64Url(raw);
}

export async function encryptUtf8(
  plaintext: string,
  keyB64Url: string,
): Promise<{ ciphertext: string; iv: string }> {
  const rawKey = base64UrlToBytes(keyB64Url);
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const ivBytes = new Uint8Array(12);
  crypto.getRandomValues(ivBytes);
  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: ivBytes }, key, encoded);
  return {
    ciphertext: bytesToBase64Url(new Uint8Array(encrypted)),
    iv: bytesToBase64Url(ivBytes),
  };
}

export async function decryptUtf8(
  ciphertextB64Url: string,
  ivB64Url: string,
  keyB64Url: string,
): Promise<string> {
  const rawKey = base64UrlToBytes(keyB64Url);
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlToBytes(ivB64Url) },
    key,
    base64UrlToBytes(ciphertextB64Url),
  );
  return new TextDecoder().decode(decrypted);
}

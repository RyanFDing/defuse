// Private keys are 128-bit random values made in the browser (crypto.getRandomValues), written as 22 base64url characters.
// The server stores only their SHA-256, so a copy of the database alone does not open anyone's link.

import { UserError } from "./errors";
export const KEY_RE = /^[A-Za-z0-9_-]{22}$/;

export function newKey(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hashKey(key: string): Promise<string> {
  if (!KEY_RE.test(key)) throw new UserError("bad key");
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("defuse:" + key));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** SHA-256 of any text, hex. Used to keep IP addresses out of the rate-limit table (live review M2). */
export async function sha256Hex(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("defuse-rate:" + text));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/**
 * A key derived from a server-side secret: HMAC-SHA256(secret, label), first 128 bits, base64url.
 * The group-chat agent uses this so its stored state never holds keys next to phone numbers (SECURITY-REVIEW-2 M2):
 * a copy of the database alone can't open anyone's answers or tie them to a number.
 */
export async function deriveKey(secret: string, label: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(label))).slice(0, 16);
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

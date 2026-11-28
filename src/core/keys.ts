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

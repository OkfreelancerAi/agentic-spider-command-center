import "server-only";
import { createHash } from "node:crypto";

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

// Canonicalize object keys so equivalent payloads produce the same SHA-256 proof hash.
function canonicalize(value: JsonValue): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const object = value as { [key: string]: JsonValue };
  return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${canonicalize(object[key])}`).join(",")}}`;
}

export function createProofHash(payload: JsonValue): string {
  return createHash("sha256").update(canonicalize(payload), "utf8").digest("hex");
}

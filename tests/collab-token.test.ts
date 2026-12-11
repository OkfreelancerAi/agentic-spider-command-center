import { describe, expect, it } from "vitest";
import { equalHash, hashSecret } from "../lib/collab/server";

describe("collaboration token helpers", () => {
  it("hashes bearer secrets and compares hashes", () => {
    const digest = hashSecret("private-test-token");
    expect(digest).not.toContain("private-test-token");
    expect(equalHash(digest, hashSecret("private-test-token"))).toBe(true);
    expect(equalHash(digest, hashSecret("another-token"))).toBe(false);
  });
});

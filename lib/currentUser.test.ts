import { beforeEach, describe, expect, it } from "vitest";
import { getCurrentUserId } from "./currentUser";

describe("getCurrentUserId", () => {
  beforeEach(() => localStorage.clear());

  it("returns the id from the token payload (happy path)", () => {
    localStorage.setItem("token", `h.${btoa(JSON.stringify({ id: "user-1" }))}.s`);
    expect(getCurrentUserId()).toBe("user-1");
  });

  it("decodes base64url payloads", () => {
    const payload = btoa(JSON.stringify({ id: "a>>>b???c" }));
    expect(payload).toMatch(/[+/]/);
    localStorage.setItem("token", `h.${payload.replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "")}.s`);
    expect(getCurrentUserId()).toBe("a>>>b???c");
  });

  it("returns null for a missing or malformed token", () => {
    expect(getCurrentUserId()).toBeNull();
    localStorage.setItem("token", "garbage");
    expect(getCurrentUserId()).toBeNull();
    localStorage.setItem("token", "a.%%%.c");
    expect(getCurrentUserId()).toBeNull();
  });
});

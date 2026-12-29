import { describe, expect, it } from "vitest";
import { addLabel, parsePoints } from "./taskFields";

describe("parsePoints", () => {
  it("parses whole numbers, including zero (happy path)", () => {
    expect(parsePoints("5")).toBe(5);
    expect(parsePoints(" 0 ")).toBe(0);
  });

  it("treats an empty input as clearing the points", () => {
    expect(parsePoints("  ")).toBeNull();
  });

  it.each(["-1", "1.5", "abc", "1e3", "2147483648"])("rejects %s", (input) => {
    expect(parsePoints(input)).toBeUndefined();
  });
});

describe("addLabel", () => {
  it("appends a trimmed label (happy path)", () => {
    expect(addLabel(["ui"], " backend ")).toEqual(["ui", "backend"]);
  });

  it("ignores blank labels and duplicates in a different case", () => {
    expect(addLabel(["ui"], "  ")).toEqual(["ui"]);
    expect(addLabel(["ui"], "UI")).toEqual(["ui"]);
  });
});

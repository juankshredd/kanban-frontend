import { describe, expect, it } from "vitest";
import { getRelationRequest, RELATION_OPTIONS } from "./taskRelations";

const option = (label: string) => RELATION_OPTIONS.find((o) => o.label === label)!;

describe("getRelationRequest", () => {
  it("posts a forward link from the open card (happy path)", () => {
    expect(getRelationRequest(option("blocks"), "open", "other")).toEqual({
      sourceId: "open",
      body: { related_task_id: "other", relation_type: "BLOCKS" },
    });
  });

  it("swaps the sides for an inverse link", () => {
    expect(getRelationRequest(option("is blocked by"), "open", "other")).toEqual({
      sourceId: "other",
      body: { related_task_id: "open", relation_type: "BLOCKS" },
    });
  });

  it("has no inverse for the symmetric type", () => {
    expect(RELATION_OPTIONS.filter((o) => o.type === "RELATED_TO")).toHaveLength(1);
  });
});

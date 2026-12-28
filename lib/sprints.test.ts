import { describe, expect, it } from "vitest";
import { formatSprintDates, groupTasksBySprint, toDateInput } from "./sprints";
import { makeSprint, makeTask } from "./testFixtures";

describe("groupTasksBySprint", () => {
  it("puts the active sprint first, then planned ones by start date with undated last (happy path)", () => {
    const undated = makeSprint();
    const later = makeSprint({ start_date: "2026-03-01T00:00:00.000Z" });
    const sooner = makeSprint({ start_date: "2026-02-01T00:00:00.000Z" });
    const active = makeSprint({ status: "ACTIVE" });
    const inActive = makeTask({ type: "TASK", sprint_id: active.id });
    const loose = makeTask({ type: "TASK" });

    const { sections, backlog } = groupTasksBySprint([inActive, loose], [undated, later, sooner, active]);

    expect(sections.map((s) => s.sprint)).toEqual([active, sooner, later, undated]);
    expect(sections[0].tasks).toEqual([inActive]);
    expect(backlog).toEqual([loose]);
  });

  it("leaves out completed sprints without returning their cards to the Backlog", () => {
    const completed = makeSprint({ status: "COMPLETED" });
    const done = makeTask({ type: "TASK", status: "DONE", sprint_id: completed.id });

    expect(groupTasksBySprint([done], [completed])).toEqual({ sections: [], backlog: [] });
  });
});

describe("groupTasksBySprint with reopened cards", () => {
  it("returns an unfinished card of a completed sprint to the Backlog", () => {
    const completed = makeSprint({ status: "COMPLETED" });
    const active = makeSprint({ status: "ACTIVE" });
    const reopened = makeTask({ type: "TASK", status: "TODO", sprint_id: completed.id });

    const { sections, backlog } = groupTasksBySprint([reopened], [completed, active]);

    expect(backlog).toEqual([reopened]);
    expect(sections[0].tasks).toEqual([]);
  });
});

describe("sprint dates", () => {
  it("formats full, partial and missing ranges", () => {
    const start_date = "2026-02-01T00:00:00.000Z";
    const end_date = "2026-02-14T00:00:00.000Z";
    expect(formatSprintDates(makeSprint({ start_date, end_date }))).toBe("2026-02-01 → 2026-02-14");
    expect(formatSprintDates(makeSprint({ start_date }))).toBe("From 2026-02-01");
    expect(formatSprintDates(makeSprint({ end_date }))).toBe("Until 2026-02-14");
    expect(formatSprintDates(makeSprint())).toBe("");
    expect(toDateInput(null)).toBe("");
  });
});

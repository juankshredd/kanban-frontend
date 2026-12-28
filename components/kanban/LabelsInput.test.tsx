import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import LabelsInput from "./LabelsInput";

function Harness({ initial }: { initial: string[] }) {
  const [labels, setLabels] = useState(initial);
  const [draft, setDraft] = useState("");
  return <LabelsInput labels={labels} onChange={setLabels} draft={draft} onDraftChange={setDraft} />;
}

describe("LabelsInput", () => {
  it("adds a label on Enter and removes one with its button (happy path)", () => {
    render(<Harness initial={["ui"]} />);
    const input = screen.getByLabelText("Labels");

    fireEvent.change(input, { target: { value: "backend" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("backend")).toBeInTheDocument();
    expect(input).toHaveValue("");

    fireEvent.click(screen.getByLabelText("Remove label ui"));
    expect(screen.queryByText("ui")).not.toBeInTheDocument();
  });

  it("does not add a duplicate label", () => {
    render(<Harness initial={["ui"]} />);
    const input = screen.getByLabelText("Labels");

    fireEvent.change(input, { target: { value: "UI" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getAllByLabelText(/^Remove label/)).toHaveLength(1);
  });
});

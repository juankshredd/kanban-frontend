"use client";

import { addLabel } from "@/lib/taskFields";

interface Props {
  labels: string[];
  onChange: (labels: string[]) => void;
  // The text being typed lives in the parent so that saving can include a
  // label the user typed but never confirmed with Enter.
  draft: string;
  onDraftChange: (draft: string) => void;
}

export default function LabelsInput({ labels, onChange, draft, onDraftChange }: Props) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    onChange(addLabel(labels, draft));
    onDraftChange("");
  };

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      {labels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {labels.map((label, index) => (
            <span
              key={`${index}-${label}`}
              className="inline-flex items-center gap-1 max-w-full text-[11px] text-slate-300 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5"
            >
              <span className="truncate">{label}</span>
              <button
                type="button"
                onClick={() => onChange(labels.filter((_, i) => i !== index))}
                aria-label={`Remove label ${label}`}
                className="text-slate-400 hover:text-white transition"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label="Labels"
        placeholder="Type and press Enter"
        className="h-8 w-full bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-xs rounded px-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      />
    </div>
  );
}

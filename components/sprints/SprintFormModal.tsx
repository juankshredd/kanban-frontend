"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { toDateInput } from "@/lib/sprints";
import { Sprint } from "@/types/sprint";

interface Props {
  projectId: string;
  // Omit to create a new sprint.
  sprint?: Sprint;
  close: () => void;
  onSaved: () => void;
}

const inputClass =
  "bg-slate-950 border border-slate-700 text-white placeholder-slate-500 w-full rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent";

export default function SprintFormModal({ projectId, sprint, close, onSaved }: Props) {
  const [name, setName] = useState(sprint?.name ?? "");
  const [goal, setGoal] = useState(sprint?.goal ?? "");
  const [startDate, setStartDate] = useState(toDateInput(sprint?.start_date ?? null));
  const [endDate, setEndDate] = useState(toDateInput(sprint?.end_date ?? null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (!name.trim()) {
      setError("El nombre es obligatorio");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("La fecha de fin no puede ser anterior a la de inicio");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const sprintsEndpoint = `/projects/${projectId}/sprints`;
      await api(sprint ? `${sprintsEndpoint}/${sprint.id}` : sprintsEndpoint, sprint ? "PATCH" : "POST", {
        name: name.trim(),
        goal: goal.trim() || null,
        start_date: startDate || null,
        end_date: endDate || null,
      });
      onSaved();
      close();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo guardar el sprint");
    } finally {
      setSaving(false);
    }
  };

  const title = sprint ? "Edit sprint" : "New sprint";

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-label={title} className="bg-slate-900 border border-slate-700 rounded-xl p-6 w-full max-w-96 flex flex-col gap-3">
        <h2 className="text-xl font-bold text-white">{title}</h2>

        <label className="text-xs font-semibold text-slate-400 flex flex-col gap-1">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className={inputClass} />
        </label>

        <label className="text-xs font-semibold text-slate-400 flex flex-col gap-1">
          Goal
          <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={2} className={inputClass} />
        </label>

        <label className="text-xs font-semibold text-slate-400 flex flex-col gap-1">
          Start date
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={`${inputClass} [color-scheme:dark]`} />
        </label>

        <label className="text-xs font-semibold text-slate-400 flex flex-col gap-1">
          End date
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={`${inputClass} [color-scheme:dark]`} />
        </label>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            onClick={close}
            disabled={saving}
            className="px-3 py-1.5 border border-slate-700 text-slate-300 rounded-lg hover:bg-slate-800 transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

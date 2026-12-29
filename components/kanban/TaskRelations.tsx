"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { getRelationRequest, RELATION_OPTIONS } from "@/lib/taskRelations";
import { Task, TaskRelation } from "@/types/task";

interface Props {
  taskId: string;
  projectId: string;
  tasks: Task[];
}

const selectClass =
  "h-8 min-w-0 bg-slate-950 border border-slate-700 text-white text-xs rounded px-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent";

export default function TaskRelations({ taskId, projectId, tasks }: Props) {
  // null until loaded, so a failed load can't look like "no links".
  const [relations, setRelations] = useState<TaskRelation[] | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [optionIndex, setOptionIndex] = useState(0);
  const [otherTaskId, setOtherTaskId] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const tasksEndpoint = `/projects/${projectId}/tasks`;
  const endpoint = `${tasksEndpoint}/${taskId}/relations`;
  const candidates = tasks.filter((t) => t.id !== taskId);

  useEffect(() => {
    let cancelled = false;

    api(endpoint, "GET").then(
      (data) => {
        if (cancelled) return;
        setRelations(data);
        setLoadError("");
      },
      (err) => {
        if (cancelled) return;
        setLoadError(err instanceof ApiError ? err.message : "No se pudieron cargar los vínculos");
      }
    );

    return () => {
      cancelled = true;
    };
  }, [endpoint, loadAttempt]);

  const reload = () => {
    setLoadError("");
    setLoadAttempt((n) => n + 1);
  };

  const handleAdd = async () => {
    if (!otherTaskId || adding) return;

    setAdding(true);
    setActionError("");

    try {
      const { sourceId, body } = getRelationRequest(RELATION_OPTIONS[optionIndex], taskId, otherTaskId);
      await api(`${tasksEndpoint}/${sourceId}/relations`, "POST", body);
      setOtherTaskId("");
      // The POST response has neither the label nor the other card's data.
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "No se pudo agregar el vínculo");
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (relationId: string) => {
    setRemovingId(relationId);
    setActionError("");

    try {
      await api(`${endpoint}/${relationId}`, "DELETE");
      setRelations((prev) => prev && prev.filter((r) => r.relation_id !== relationId));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        // Already removed elsewhere.
        setRelations((prev) => prev && prev.filter((r) => r.relation_id !== relationId));
      } else {
        setActionError(err instanceof ApiError ? err.message : "No se pudo quitar el vínculo");
      }
    } finally {
      setRemovingId(null);
    }
  };

  const error = actionError || loadError;

  return (
    <section aria-label="Linked cards" className="flex flex-col gap-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Linked cards</div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {loadError && (
        <button
          onClick={reload}
          className="self-start px-3 py-1.5 border border-slate-700 text-slate-300 text-xs rounded-lg hover:bg-slate-800 transition"
        >
          Retry
        </button>
      )}

      {relations === null && !loadError && (
        <p className="text-sm text-slate-500 m-0">Loading linked cards...</p>
      )}

      {relations !== null && (
        <>
          {relations.length === 0 && <p className="text-sm text-slate-500 m-0">No linked cards yet.</p>}

          {relations.map(({ relation_id, type, task }) => (
            <div
              key={relation_id}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            >
              <span className="text-xs text-slate-400">{type}</span>
              <span className="font-mono text-[11px] text-blue-400">{task.ticket_id}</span>
              <span className="flex-1 min-w-0 truncate text-white">{task.title}</span>
              {/* The board's copy is newer: this list isn't reloaded when a card changes. */}
              <span className="text-[11px] text-slate-400">
                {tasks.find((t) => t.id === task.id)?.status ?? task.status}
              </span>
              <button
                onClick={() => handleRemove(relation_id)}
                disabled={removingId === relation_id}
                aria-label={`Remove link: ${type} ${task.ticket_id}`}
                className="w-6 h-6 grid place-items-center rounded text-slate-400 hover:bg-slate-700 hover:text-white transition disabled:opacity-50"
              >
                ✕
              </button>
            </div>
          ))}

          {candidates.length === 0 ? (
            <p className="text-xs text-slate-500 m-0">There are no other cards to link to.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <select
                value={optionIndex}
                onChange={(e) => setOptionIndex(Number(e.target.value))}
                aria-label="Link type"
                className={selectClass}
              >
                {RELATION_OPTIONS.map((option, index) => (
                  <option key={option.label} value={index}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                value={otherTaskId}
                onChange={(e) => setOtherTaskId(e.target.value)}
                aria-label="Card to link"
                className={`${selectClass} flex-1`}
              >
                <option value="">Select a card</option>
                {candidates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ticket_id} — {t.title}
                  </option>
                ))}
              </select>
              <button
                onClick={handleAdd}
                disabled={!otherTaskId || adding}
                className="px-3 h-8 bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
              >
                {adding ? "Linking..." : "Link"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

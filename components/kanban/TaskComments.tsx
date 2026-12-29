"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { getCurrentUserId } from "@/lib/currentUser";
import { useProject } from "@/context/ProjectProvider";
import { TaskComment } from "@/types/task";

interface Props {
  taskId: string;
  projectId: string;
  // Held by the modal, whose Save must not close it over an unsent comment.
  draft: string;
  onDraftChange: (draft: string) => void;
}

export default function TaskComments({ taskId, projectId, draft, onDraftChange }: Props) {
  const { project } = useProject();
  // Only ever mounted client-side, inside an opened modal.
  const [currentUserId] = useState(getCurrentUserId);
  // null until loaded, so a failed load can't look like "no comments".
  const [comments, setComments] = useState<TaskComment[] | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [posting, setPosting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const endpoint = `/projects/${projectId}/tasks/${taskId}/comments`;

  useEffect(() => {
    let cancelled = false;

    api(endpoint, "GET").then(
      (data) => {
        if (!cancelled) setComments(data);
      },
      (err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "No se pudieron cargar los comentarios");
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [endpoint, loadAttempt]);

  const handleRetry = () => {
    setError("");
    setLoadAttempt((n) => n + 1);
  };

  const handleAdd = async () => {
    const content = draft.trim();
    if (!content || posting) return;

    setPosting(true);
    setError("");

    try {
      const created: TaskComment = await api(endpoint, "POST", { content });
      setComments((prev) => [...(prev ?? []), created]);
      onDraftChange("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo agregar el comentario");
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setDeletingId(commentId);
    setError("");

    try {
      await api(`${endpoint}/${commentId}`, "DELETE");
      setComments((prev) => prev && prev.filter((c) => c.id !== commentId));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        // Already deleted elsewhere.
        setComments((prev) => prev && prev.filter((c) => c.id !== commentId));
      } else {
        setError(err instanceof ApiError ? err.message : "No se pudo borrar el comentario");
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section aria-label="Activity" className="flex flex-col gap-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Activity</div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {comments === null ? (
        error ? (
          <button
            onClick={handleRetry}
            className="self-start px-3 py-1.5 border border-slate-700 text-slate-300 text-xs rounded-lg hover:bg-slate-800 transition"
          >
            Retry
          </button>
        ) : (
          <p className="text-sm text-slate-500 m-0">Loading comments...</p>
        )
      ) : (
        <>
          {comments.length === 0 && <p className="text-sm text-slate-500 m-0">No comments yet.</p>}

          {comments.map((comment) => (
            <article key={comment.id} className="flex flex-col gap-1 border border-slate-700 rounded-lg px-3 py-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-200 truncate">{comment.author_name}</span>
                <span className="text-slate-500 shrink-0">{new Date(comment.created_at).toLocaleString()}</span>
                <div className="flex-1" />
                {(comment.author_id === currentUserId || project?.role === "OWNER") && (
                  <button
                    onClick={() => handleDelete(comment.id)}
                    disabled={deletingId === comment.id}
                    aria-label={`Delete comment by ${comment.author_name}`}
                    className="text-red-400 hover:text-red-300 transition disabled:opacity-50"
                  >
                    Delete
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-300 whitespace-pre-wrap break-words m-0">{comment.content}</p>
            </article>
          ))}

          <textarea
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            disabled={posting}
            rows={2}
            aria-label="New comment"
            placeholder="Add a comment..."
            className="bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm w-full rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
          />
          <button
            onClick={handleAdd}
            disabled={posting || !draft.trim()}
            className="self-end px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
          >
            {posting ? "Posting..." : "Comment"}
          </button>
        </>
      )}
    </section>
  );
}

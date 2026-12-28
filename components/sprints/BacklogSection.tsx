"use client";

import { TASK_TYPE_CONFIG } from "@/lib/taskType";
import { Sprint } from "@/types/sprint";
import { Task } from "@/types/task";

interface Props {
  title: string;
  subtitle?: string;
  goal?: string | null;
  tasks: Task[];
  // Open sprints a card can be moved to, besides the Backlog.
  sprints: Sprint[];
  movingTaskId: string | null;
  onMove: (taskId: string, sprintId: string | null) => void;
  onOpenTask: (taskId: string) => void;
  actions?: React.ReactNode;
}

export default function BacklogSection({ title, subtitle, goal, tasks, sprints, movingTaskId, onMove, onOpenTask, actions }: Props) {
  const points = tasks.reduce((sum, t) => sum + (t.points ?? 0), 0);

  return (
    <section aria-label={title} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-3">
        <h2 className="text-white font-bold min-w-0 break-words">{title}</h2>
        {subtitle && <span className="text-xs text-slate-400">{subtitle}</span>}
        <span className="text-xs text-slate-400">
          {tasks.length} {tasks.length === 1 ? "card" : "cards"} · {points} pts
        </span>
        <div className="flex-1" />
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>

      {goal && <p className="text-sm text-slate-400 mb-3 break-words">{goal}</p>}

      {tasks.length === 0 ? (
        <p className="text-sm text-slate-500">No cards here yet.</p>
      ) : (
        <ul className="border border-slate-700 rounded-lg divide-y divide-slate-700">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-sm">
              <span className="font-mono text-[11px] text-blue-400">{task.ticket_id}</span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${TASK_TYPE_CONFIG[task.type].badgeClass}`}>
                {TASK_TYPE_CONFIG[task.type].label}
              </span>
              <button
                onClick={() => onOpenTask(task.id)}
                className="flex-1 min-w-[120px] text-left truncate text-white hover:text-blue-300 transition"
              >
                {task.title}
              </button>
              {task.assignee_name && <span className="text-xs text-slate-400 truncate">{task.assignee_name}</span>}
              {task.points !== null && <span className="text-xs text-slate-300">{task.points} pts</span>}
              <span className="text-[11px] text-slate-400">{task.status}</span>
              <select
                value={task.sprint_id ?? ""}
                onChange={(e) => onMove(task.id, e.target.value || null)}
                disabled={movingTaskId !== null}
                aria-label={`Sprint for ${task.ticket_id}`}
                className="max-w-[160px] bg-slate-950 border border-slate-700 text-white text-xs rounded px-2 py-1 disabled:opacity-50"
              >
                <option value="">Backlog</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";

import { Task, TaskType } from "@/types/task";
import { TASK_TYPES, TASK_TYPE_CONFIG } from "@/lib/taskType";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Props {
  task: Task;
  onDelete: (id: string) => void;
  onTypeChange: (id: string, type: TaskType) => void;
  onOpenDetails: (id: string) => void;
  compact?: boolean;
  // Copy that follows the pointer while dragging. It must not register with
  // dnd-kit, where it would duplicate the real card's id.
  overlay?: boolean;
  children?: React.ReactNode;
}

export default function TaskCard({ task, onDelete, onTypeChange, onOpenDetails, compact = false, overlay = false, children }: Props) {

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({
    id: overlay ? `overlay-${task.id}` : task.id,
    // `disabled: true` would leave it registered as a drop target.
    disabled: { draggable: overlay, droppable: overlay },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(task.id);
  };

  const handleOpenDetails = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpenDetails(task.id);
  };

  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onTypeChange(task.id, e.target.value as TaskType);
  };

  const typeConfig = TASK_TYPE_CONFIG[task.type];
  // A plain Boolean(children) check is not enough: React treats an empty
  // array (what a childless TaskNode's .map() produces) as truthy.
  const hasNestedContent = Array.isArray(children)
    ? children.length > 0
    : Boolean(children);
  const hasMeta =
    task.labels.length > 0 || task.points !== null || task.assignee_id !== null;

  return (
    <div
      id={overlay ? undefined : task.id}
      ref={setNodeRef}
      style={style}
      className={`rounded-lg shadow-md mb-3 ${
        compact ? "bg-slate-700 p-3" : "bg-slate-800 p-4"
      } ${hasNestedContent ? "border border-slate-700" : ""}`}
    >

      <div className="flex items-center justify-between mb-2">
        <span
          className={`font-mono font-bold text-slate-400 tracking-wide ${
            compact ? "text-[10px]" : "text-xs"
          }`}
        >
          {task.ticket_id}
        </span>

        <select
          value={task.type}
          onChange={handleTypeChange}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className={`font-semibold rounded-full border cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 ${
            compact ? "text-[10px] px-1.5 py-0.5" : "text-xs px-2 py-0.5"
          } ${typeConfig.badgeClass}`}
        >
          {TASK_TYPES.map((t) => (
            <option key={t} value={t} className="bg-slate-800 text-white">
              {TASK_TYPE_CONFIG[t].label}
            </option>
          ))}
        </select>
      </div>

      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing mb-1"
      >
        <h3 className={`text-white font-semibold ${compact ? "text-sm" : ""}`}>
          {task.title}
        </h3>
      </div>

      <p className={`text-slate-400 mb-2 ${compact ? "text-xs" : "text-sm"}`}>
        {task.description}
      </p>

      {hasMeta && (
        <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[11px] text-slate-300">
          {task.labels.map((label, index) => (
            <span
              key={`${index}-${label}`}
              className="max-w-full truncate bg-slate-900/60 border border-slate-600 rounded px-1.5 py-0.5"
            >
              {label}
            </span>
          ))}
          {task.points !== null && (
            <span className="font-semibold bg-slate-900/60 rounded-full px-2 py-0.5">
              {task.points} pts
            </span>
          )}
          {task.assignee_id !== null && (
            <span className="ml-auto max-w-full truncate text-slate-400">
              {task.assignee_name ?? "Assigned"}
            </span>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={handleOpenDetails}
          className="text-blue-400 text-sm hover:text-blue-300 transition"
        >
          Details
        </button>

        {task.status === "TODO" && (
          <button
            onClick={handleDelete}
            className="text-red-400 text-sm hover:text-red-300 transition"
          >
            Delete
          </button>
        )}
      </div>

      {hasNestedContent && (
        <div className="mt-3 pl-3 border-l-2 border-slate-700/70 space-y-2">
          {children}
        </div>
      )}

    </div>
  );
}
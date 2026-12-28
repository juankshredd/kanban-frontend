"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from "@dnd-kit/core";

import Column from "@/components/kanban/Column";
import TaskCard from "@/components/kanban/TaskCard";
import TaskDetailsModal from "@/components/kanban/TaskDetailsModal";
import { detectBoardCollision, getDropStatus } from "@/lib/boardDrop";
import { Sprint } from "@/types/sprint";
import { Task, TaskType } from "@/types/task";
import { api } from "@/lib/api";
import { formatSprintDates, getActiveSprint } from "@/lib/sprints";

export default function BoardPage() {
  const { projectId } = useParams<{ projectId: string }>();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeSprint, setActiveSprint] = useState<Sprint | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  // Kept here rather than in TaskCard: a card remounts when its status moves
  // it to another column, which would close the modal and drop unsaved edits.
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchTasks = async () => {
    try {
      const [data, sprints] = await Promise.all([
        api(`/projects/${projectId}/tasks`, "GET"),
        api(`/projects/${projectId}/sprints`, "GET"),
      ]);
      setTasks(data);
      setActiveSprint(getActiveSprint(sprints));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar el tablero");
    }
  };

  useEffect(() => {
    localStorage.setItem("activeProjectId", projectId);
    fetchTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const handleDeleteTask = async (id: string) => {
    try {
      await api(`/projects/${projectId}/tasks/${id}`, "DELETE");
      fetchTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar la tarea");
    }
  };

  const handleTypeChange = async (id: string, type: TaskType) => {
    // Optimistic update: update UI immediately
    setTasks((prevTasks) =>
      prevTasks.map((t) => (t.id === id ? { ...t, type } : t))
    );

    // API call in background
    try {
      await api(`/projects/${projectId}/tasks/${id}`, "PATCH", { type });
    } catch {
      // Revert on error
      fetchTasks();
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id);
    if (task) setActiveTask(task);
  };

  const handleDragEnd = async (event: DragEndEvent) => {

    const { active, over } = event;

    setActiveTask(null);

    if (!over) return;

    const taskId = active.id as string;
    const newStatus = getDropStatus(over.id as string, tasks);

    const task = tasks.find((t) => t.id === taskId);

    if (!task || !newStatus || task.status === newStatus) return;

    // Optimistic update: update UI immediately
    setTasks((prevTasks) =>
      prevTasks.map((t) =>
        t.id === taskId ? { ...t, status: newStatus } : t
      )
    );

    // API call in background
    try {
      await api(`/projects/${projectId}/tasks/${taskId}`, "PATCH", {
        status: newStatus,
      });
    } catch {
      // Revert on error
      fetchTasks();
    }
  };

  const openTask = tasks.find((t) => t.id === openTaskId);

  // Without an active sprint the board shows the whole project.
  const visibleTasks = activeSprint ? tasks.filter((t) => t.sprint_id === activeSprint.id) : tasks;
  const todo = visibleTasks.filter((t) => t.status === "TODO");
  const inProgress = visibleTasks.filter((t) => t.status === "IN_PROGRESS");
  const done = visibleTasks.filter((t) => t.status === "DONE");

  return (
    <div className="p-4 md:p-6 lg:p-10">

      <div className="mb-4 md:mb-8">
        <h1 className="text-2xl font-bold">Board</h1>
        {activeSprint && (
          <div className="text-sm text-slate-400 mt-1 break-words">
            <span className="font-semibold text-slate-200">{activeSprint.name}</span>{" "}
            <span>{formatSprintDates(activeSprint)}</span>
            {activeSprint.goal && <p className="m-0">{activeSprint.goal}</p>}
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-3 py-2 mb-4">
          {error}
        </div>
      )}

      <DndContext
        collisionDetection={detectBoardCollision}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">

          <Column
            title="TODO"
            tasks={todo}
            allTasks={tasks}
            projectId={projectId}
            sprintId={activeSprint?.id}
            onDelete={handleDeleteTask}
            onTypeChange={handleTypeChange}
            onOpenDetails={setOpenTaskId}
            refreshTasks={fetchTasks}
          />

          <Column
            title="IN_PROGRESS"
            tasks={inProgress}
            allTasks={tasks}
            projectId={projectId}
            onDelete={handleDeleteTask}
            onTypeChange={handleTypeChange}
            onOpenDetails={setOpenTaskId}
            refreshTasks={fetchTasks}
          />

          <Column
            title="DONE"
            tasks={done}
            allTasks={tasks}
            projectId={projectId}
            onDelete={handleDeleteTask}
            onTypeChange={handleTypeChange}
            onOpenDetails={setOpenTaskId}
            refreshTasks={fetchTasks}
          />

        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="rotate-2 opacity-90">
              <TaskCard
                task={activeTask}
                onDelete={() => {}}
                onTypeChange={() => {}}
                onOpenDetails={() => {}}
                overlay
              />
            </div>
          ) : null}
        </DragOverlay>

      </DndContext>

      {openTask && (
        <TaskDetailsModal
          key={openTask.id}
          task={openTask}
          projectId={projectId}
          tasks={tasks}
          close={() => setOpenTaskId(null)}
          refresh={fetchTasks}
        />
      )}

    </div>
  );
}

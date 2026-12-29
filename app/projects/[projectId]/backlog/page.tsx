"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import CreateTaskModal from "@/components/kanban/CreateTaskModal";
import TaskDetailsModal from "@/components/kanban/TaskDetailsModal";
import BacklogSection from "@/components/sprints/BacklogSection";
import ConfirmModal from "@/components/sprints/ConfirmModal";
import SprintFormModal from "@/components/sprints/SprintFormModal";
import { api } from "@/lib/api";
import { formatSprintDates, getActiveSprint, groupTasksBySprint } from "@/lib/sprints";
import { Sprint } from "@/types/sprint";
import { Task, TaskType } from "@/types/task";

type SprintAction = "start" | "complete" | "delete";

const primaryButton =
  "text-sm bg-blue-500 hover:bg-blue-600 text-white font-semibold px-3 py-1.5 rounded-lg transition disabled:opacity-50";
const secondaryButton =
  "text-sm border border-slate-700 text-slate-300 hover:bg-slate-800 px-3 py-1.5 rounded-lg transition";

function describeAction(action: SprintAction, tasks: Task[]) {
  switch (action) {
    case "start":
      return {
        label: "Start sprint",
        message: "Mientras el sprint esté activo, el tablero va a mostrar solo sus tarjetas. Un sprint iniciado no se puede volver a planificar.",
      };
    case "complete": {
      const unfinished = tasks.filter((t) => t.status !== "DONE").length;
      return {
        label: "Complete sprint",
        message: `Tarjetas sin terminar que vuelven al Backlog: ${unfinished}. Esta acción no se puede deshacer.`,
      };
    }
    case "delete":
      return {
        label: "Delete sprint",
        message: `Tarjetas que vuelven al Backlog: ${tasks.length}. Esta acción no se puede deshacer.`,
      };
  }
}

export default function BacklogPage() {
  const { projectId } = useParams<{ projectId: string }>();

  // null until loaded, so a failed load can't look like an empty backlog.
  const [data, setData] = useState<{ tasks: Task[]; sprints: Sprint[] } | null>(null);
  const [error, setError] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [creatingTask, setCreatingTask] = useState(false);
  const [sprintForm, setSprintForm] = useState<{ sprint?: Sprint } | null>(null);
  const [pending, setPending] = useState<{ action: SprintAction; sprint: Sprint } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  const fetchData = async () => {
    try {
      const [tasks, sprints] = await Promise.all([
        api(`/projects/${projectId}/tasks`, "GET"),
        api(`/projects/${projectId}/sprints`, "GET"),
      ]);
      setData({ tasks, sprints });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar el backlog");
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const saveTask = async (request: () => Promise<unknown>, fallbackError: string) => {
    setSavingTask(true);
    setError("");

    try {
      await request();
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallbackError);
    } finally {
      setSavingTask(false);
    }
  };

  const taskEndpoint = (taskId: string) => `/projects/${projectId}/tasks/${taskId}`;

  const rowProps = {
    busy: savingTask,
    onMove: (taskId: string, sprintId: string | null) =>
      saveTask(() => api(taskEndpoint(taskId), "PATCH", { sprint_id: sprintId }), "No se pudo mover la tarjeta"),
    onTypeChange: (taskId: string, type: TaskType) =>
      saveTask(() => api(taskEndpoint(taskId), "PATCH", { type }), "No se pudo cambiar el tipo"),
    onDelete: (taskId: string) =>
      saveTask(() => api(taskEndpoint(taskId), "DELETE"), "No se pudo borrar la tarjeta"),
    onOpenTask: setOpenTaskId,
  };

  const handleConfirm = async () => {
    if (!pending) return;
    const { action, sprint } = pending;
    const endpoint = `/projects/${projectId}/sprints/${sprint.id}`;

    setConfirming(true);
    setConfirmError("");

    try {
      if (action === "delete") {
        await api(endpoint, "DELETE");
      } else {
        await api(`${endpoint}/${action}`, "PATCH");
      }
      setPending(null);
      fetchData();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "No se pudo actualizar el sprint");
    } finally {
      setConfirming(false);
    }
  };

  const askConfirmation = (action: SprintAction, sprint: Sprint) => {
    setConfirmError("");
    setPending({ action, sprint });
  };

  const errorBanner = error && (
    <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg px-3 py-2 mb-4">
      {error}
    </div>
  );

  if (!data) {
    return (
      <div className="p-4 md:p-6 lg:p-10">
        <h1 className="text-2xl font-bold mb-4 md:mb-8">Backlog</h1>
        {errorBanner || <p className="text-slate-400">Loading...</p>}
        {error && (
          <button onClick={fetchData} className={secondaryButton}>
            Retry
          </button>
        )}
      </div>
    );
  }

  const { tasks, sprints } = data;
  const { sections, backlog } = groupTasksBySprint(tasks, sprints);
  const openSprints = sections.map((s) => s.sprint);
  const hasActiveSprint = getActiveSprint(sprints) !== null;
  const openTask = tasks.find((t) => t.id === openTaskId);
  const confirmation =
    pending && describeAction(pending.action, tasks.filter((t) => t.sprint_id === pending.sprint.id));

  return (
    <div className="p-4 md:p-6 lg:p-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 md:mb-8">
        <h1 className="text-2xl font-bold">Backlog</h1>
        <button onClick={() => setSprintForm({})} className={primaryButton}>
          + New sprint
        </button>
      </div>

      {errorBanner}

      <div className="flex flex-col gap-4">
        {sections.map(({ sprint, tasks: sprintTasks }) => (
          <BacklogSection
            key={sprint.id}
            title={sprint.name}
            subtitle={[sprint.status, formatSprintDates(sprint)].filter(Boolean).join(" · ")}
            goal={sprint.goal}
            tasks={sprintTasks}
            sprints={openSprints}
            {...rowProps}
            actions={
              <>
                <button onClick={() => setSprintForm({ sprint })} className={secondaryButton}>
                  Edit
                </button>
                {sprint.status === "ACTIVE" ? (
                  <button onClick={() => askConfirmation("complete", sprint)} className={primaryButton}>
                    Complete
                  </button>
                ) : (
                  <>
                    <button onClick={() => askConfirmation("delete", sprint)} className={secondaryButton}>
                      Delete
                    </button>
                    <button
                      onClick={() => askConfirmation("start", sprint)}
                      disabled={hasActiveSprint}
                      title={hasActiveSprint ? "Complete the active sprint first" : undefined}
                      className={primaryButton}
                    >
                      Start
                    </button>
                  </>
                )}
              </>
            }
          />
        ))}

        <BacklogSection
          title="Unassigned cards"
          tasks={backlog}
          sprints={openSprints}
          {...rowProps}
          actions={
            <button onClick={() => setCreatingTask(true)} className={primaryButton}>
              + New card
            </button>
          }
        />
      </div>

      {creatingTask && (
        <CreateTaskModal projectId={projectId} tasks={tasks} close={() => setCreatingTask(false)} refresh={fetchData} />
      )}

      {openTask && (
        <TaskDetailsModal
          key={openTask.id}
          task={openTask}
          projectId={projectId}
          tasks={tasks}
          close={() => setOpenTaskId(null)}
          refresh={fetchData}
        />
      )}

      {sprintForm && (
        <SprintFormModal
          projectId={projectId}
          sprint={sprintForm.sprint}
          close={() => setSprintForm(null)}
          onSaved={fetchData}
        />
      )}

      {pending && confirmation && (
        <ConfirmModal
          title={`${confirmation.label}: ${pending.sprint.name}`}
          message={confirmation.message}
          confirmLabel={confirmation.label}
          busy={confirming}
          error={confirmError}
          onCancel={() => setPending(null)}
          onConfirm={handleConfirm}
        />
      )}
    </div>
  );
}

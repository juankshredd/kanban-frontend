export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type TaskType = "EPIC" | "FEATURE" | "STORY" | "TASK" | "BUG";

export type RelationType = "RELATED_TO" | "BLOCKS" | "DUPLICATES" | "CLONES";

export interface TaskRelation {
  relation_id: string;
  related_since: string;
  // Display label seen from the requested task ("is blocked by"), not a RelationType.
  type: string;
  task: Task;
}

export interface TaskComment {
  id: string;
  task_id: string;
  content: string;
  author_id: string;
  author_name: string;
  created_at: string;
}

export interface Task {
  id: string;
  ticket_id: string;
  ticket_number: number;
  title: string;
  description: string;
  status: TaskStatus;
  type: TaskType;
  project_id: string;
  sprint_id: string | null;
  parent_id: string | null;
  details: Record<string, string | null>;
  project_key?: string;
  project_name?: string;
  user_id: string;
  user_name?: string;
  assignee_id: string | null;
  assignee_name?: string | null;
  points: number | null;
  labels: string[];
  created_at: string;
  updated_at: string;
}

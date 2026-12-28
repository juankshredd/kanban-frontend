"use client";

import { TaskType } from "@/types/task";
import { TaskNode } from "@/lib/taskHierarchy";
import TaskCard from "./TaskCard";

interface Props {
  node: TaskNode;
  depth: number;
  onDelete: (id: string) => void;
  onTypeChange: (id: string, type: TaskType) => void;
  onOpenDetails: (id: string) => void;
}

export default function TaskCardTree({ node, depth, onDelete, onTypeChange, onOpenDetails }: Props) {
  return (
    <TaskCard
      task={node.task}
      onDelete={onDelete}
      onTypeChange={onTypeChange}
      onOpenDetails={onOpenDetails}
      compact={depth > 0}
    >
      {node.children.map((child) => (
        <TaskCardTree
          key={child.task.id}
          node={child}
          depth={depth + 1}
          onDelete={onDelete}
          onTypeChange={onTypeChange}
          onOpenDetails={onOpenDetails}
        />
      ))}
    </TaskCard>
  );
}

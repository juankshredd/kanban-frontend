import { RelationType } from "@/types/task";

interface RelationOption {
  label: string;
  type: RelationType;
  // The open card is the target of the link, not its source.
  inverse: boolean;
}

// Mirrors FORWARD_LABEL / INVERSE_LABEL in
// kanban-backend/src/controllers/taskRelationController.js.
export const RELATION_OPTIONS: RelationOption[] = [
  { label: "relates to", type: "RELATED_TO", inverse: false },
  { label: "blocks", type: "BLOCKS", inverse: false },
  { label: "is blocked by", type: "BLOCKS", inverse: true },
  { label: "duplicates", type: "DUPLICATES", inverse: false },
  { label: "is duplicated by", type: "DUPLICATES", inverse: true },
  { label: "clones", type: "CLONES", inverse: false },
  { label: "is cloned by", type: "CLONES", inverse: true },
];

// The backend stores directional links one way only, so an inverse one has to
// be created from the other card's side.
export function getRelationRequest(option: RelationOption, taskId: string, otherTaskId: string) {
  const [sourceId, targetId] = option.inverse ? [otherTaskId, taskId] : [taskId, otherTaskId];
  return { sourceId, body: { related_task_id: targetId, relation_type: option.type } };
}

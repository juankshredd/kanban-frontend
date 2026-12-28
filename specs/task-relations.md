# Task relations

## Summary

A "Linked cards" section in the task details modal to see, add and remove links between cards (relates to, blocks, duplicates, clones). Links are separate from the `parent_id` hierarchy, so any type can link to any other.

## Pages / components affected

- `TaskRelations` (new): takes `{ taskId, projectId, tasks }`; rendered in `TaskDetailsModal` above the comments, for every card type.
- `lib/taskRelations.ts` (new): `RELATION_OPTIONS` (mirrors the labels in the backend's `taskRelationController.js`) and `getRelationRequest`.
- "+ Add related card" is unchanged: it creates a *parent*, not a link.

## Data flow

- `GET`/`POST /projects/:projectId/tasks/:id/relations` (body `{ related_task_id, relation_type }`), `DELETE .../relations/:relationId`.
- `GET` returns labels already worded from the open card's side. `POST` returns only the raw row, so the list is fetched again after adding.
- Card candidates come from the board's `tasks`; no extra fetch.
- `types/task.ts`: `RelationType`, `TaskRelation`.

## Business rules & edge cases

- The inverse wordings ("is blocked by", ...) can be picked too. The backend stores one direction only, so they are posted from the other card's side.
- An existing link returns `409`; its message is shown and the selection is kept.
- A failed load shows the error and Retry, never "No linked cards yet".
- If the link is created but the reload fails, the form is already reset, so Retry reloads instead of adding it twice.
- Removing a link that is already gone (`404`) drops it from the list.

## Test plan

- Happy paths: list; add a forward and an inverse link; remove.
- Negative / edge cases: `409` duplicate; load failure and retry; reload failure after adding; rejected removal; already removed link; no other cards; the open card isn't offered.

## Out of scope

- Opening a linked card from the list, showing links on board cards, preventing a "blocked" card from moving.

## Open questions

None.

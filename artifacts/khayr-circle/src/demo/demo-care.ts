import type { CareCircle, CircleTask } from '@workspace/api-client-react';
import type { DemoFixtureState } from './demo-store';

export function confirmDemoCareTask(state: DemoFixtureState, circle: CareCircle, task: CircleTask) {
  task.status = 'Completed';
  if (!state.countedCircleTaskIds.includes(task.id)) state.countedCircleTaskIds.push(task.id);
  if (!task.recurrenceActive) return;
  const due = new Date(`${task.dueOn}T12:00:00Z`);
  if (task.frequency === 'Monthly') {
    const anchor = due.getUTCDate();
    due.setUTCDate(1); due.setUTCMonth(due.getUTCMonth() + 1);
    const last = new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth() + 1, 0)).getUTCDate();
    due.setUTCDate(Math.min(anchor, last));
  } else due.setUTCDate(due.getUTCDate() + 7);
  const dueOn = due.toISOString().slice(0, 10);
  if (circle.tasks.some(t => t.seriesId === task.seriesId && t.dueOn === dueOn)) return;
  circle.tasks.push({
    ...task, id: state.nextId++, dueOn, status: 'Unassigned',
    assignedParticipantId: null, assignmentAccepted: false, volunteeredByYou: false,
    volunteerIds: [], completedByContributor: false, matchId: null, matchStatus: null,
  });
}

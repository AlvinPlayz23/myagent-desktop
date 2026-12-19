// Maps the subagent presentation model onto the generic Agent Runs view
// model. Three surfaces read this: the timeline tool card, the finished-task
// notice and the card attached to the composer.

import {
  subagentModelLabel,
  subagentPromptPreview,
  subagentResultPreview,
  SUBAGENT_STATUS,
  type SubagentTask
} from '../subagents'
import type { AgentRun, AgentRunStatus } from './AgentRuns'

export function agentRunStatusOf(task: SubagentTask): AgentRunStatus {
  if (task.launchFailed) return 'failed'
  switch (task.state) {
    case 'running':
      return 'running'
    case 'completed':
      return 'done'
    case 'cancelled':
      return 'stopped'
    // A timed-out child never finishes: show it halted, like a failure.
    case 'timed_out':
    case 'failed':
      return 'failed'
  }
}

function errorOf(task: SubagentTask, launchError?: string): string | undefined {
  if (task.error) return task.error
  if (task.launchFailed) return launchError
  if (task.state === 'timed_out') return 'Timed out'
  return undefined
}

function timesOf(task: SubagentTask): Pick<AgentRun, 'startedAt' | 'endedAt'> {
  return {
    // The timer starts when the child was admitted, not when the parent asked.
    startedAt: task.launchedAt ?? task.startedAt,
    endedAt: task.endedAt
  }
}

/**
 * The live/tool row: the model is the name, the prompt (or outcome) the step.
 * This is the row anatomy of the timeline card while a child is working.
 */
export function agentRunOf(task: SubagentTask, launchError?: string): AgentRun {
  const status = agentRunStatusOf(task)
  const step =
    status === 'failed'
      ? errorOf(task, launchError) ?? 'Failed'
      : status === 'stopped'
        ? 'Stopped'
        : status === 'done'
          ? subagentResultPreview(task) || 'Completed'
          : subagentPromptPreview(task.prompt, 120) || 'Working'
  return {
    id: task.key,
    name: subagentModelLabel(task) || 'Subagent',
    status,
    step,
    error: errorOf(task, launchError),
    ...timesOf(task)
  }
}

/**
 * The settled notice: the prompt is the name (it is what the user asked for),
 * the result or error the step. Shown as a one-row Agent Runs card.
 */
export function noticeRunOf(task: SubagentTask): AgentRun {
  const status = agentRunStatusOf(task)
  const step =
    status === 'failed'
      ? errorOf(task) ?? SUBAGENT_STATUS.failed.label
      : status === 'stopped'
        ? SUBAGENT_STATUS.cancelled.label
        : subagentResultPreview(task) || SUBAGENT_STATUS.completed.label
  return {
    id: task.key,
    name: subagentPromptPreview(task.prompt, 60) || 'Subagent task',
    status,
    step,
    error: errorOf(task),
    ...timesOf(task)
  }
}

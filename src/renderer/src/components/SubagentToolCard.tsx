import { memo } from 'react'
import { ChevronRight } from './ui/icons'
import type { ToolRun } from '../state'
import { useNow } from '../hooks/use-now'
import type { SubagentTask } from '../subagents'
import { AgentRunRow, AgentRunsList } from './AgentRuns'
import { agentRunOf } from './subagentRuns'

/** Result body of the launch acknowledgement, which is prose for the model. */
function ackText(run: ToolRun): string {
  const result = run.result ?? run.partial
  if (!result || !Array.isArray(result.content)) return ''
  return result.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('\n')
}

/**
 * The subagent tool call in the timeline: a minimal Agent Runs row.
 *
 * A subagent is handed off, not awaited, so the row keeps ticking until the
 * report lands, and clicking it drills the subagents panel into the detail
 * rather than expanding inline.
 */
function SubagentToolCard({
  run,
  task,
  onOpen
}: {
  run: ToolRun
  task: SubagentTask
  /**
   * Opens the detail view. Receives the launch acknowledgement text when the
   * task never started — only this card holds the tool run, so only it can
   * supply that error.
   */
  onOpen(task: SubagentTask, launchError?: string): void
}): JSX.Element {
  const running = task.state === 'running' && !task.launchFailed
  const now = useNow(running)
  const launchError = task.launchFailed ? ackText(run).trim() || undefined : undefined

  return (
    <div className="tool-row my-0 text-ui-base" data-subagent-task={task.key}>
      <AgentRunsList trailing flush>
        <AgentRunRow
          as="button"
          run={agentRunOf(task, launchError)}
          now={now}
          buttonProps={{ onClick: () => onOpen(task, launchError) }}
          trailing={
            <ChevronRight
              size={13}
              strokeWidth={1.75}
              className="shrink-0 text-foreground-subtlest"
              aria-hidden
            />
          }
        />
      </AgentRunsList>
    </div>
  )
}

export default memo(SubagentToolCard, (prev, next) => {
  // Identity of the run and the task is what changes presentation; the parent
  // rebuilds neither on unrelated streaming updates. onOpen is a stable
  // callback owned by App.
  return prev.run === next.run && prev.task === next.task && prev.onOpen === next.onOpen
})

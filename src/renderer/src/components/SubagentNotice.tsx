import { memo } from 'react'
import { ChevronRight } from './ui/icons'
import { subagentFinishedTime, subagentModelLabel, type SubagentTask } from '../subagents'
import { AgentRunsCard, AgentRunsHeader, AgentRunsList, AgentRunRow, AgentRunsTitle, phaseOf } from './AgentRuns'
import { noticeRunOf } from './subagentRuns'

/**
 * The transcript row for a finished background subagent, as a one-row Agent
 * Runs card. This message is the product of the delegation: the prompt names
 * the row, the result is its step, and the card's header carries the wall time.
 *
 * Clicking the row drills the subagents panel into the detail (trajectory,
 * final answer) instead of expanding inline: the report is far too large for
 * the timeline.
 *
 * A finished task's duration is fixed by its report, so unlike the tool card
 * this row never re-renders on a clock.
 */
function SubagentNotice({ task, onOpen }: { task: SubagentTask; onOpen(task: SubagentTask): void }): JSX.Element {
  const run = noticeRunOf(task)
  const time = subagentFinishedTime(task)
  const meta = [subagentModelLabel(task), time].filter(Boolean).join(' · ')

  return (
    <div data-subagent-task={task.key}>
      <AgentRunsCard label="Subagent task">
        <AgentRunsHeader
          phase={phaseOf([run])}
          title={<AgentRunsTitle runs={[run]} now={0} />}
          meta={meta ? <span className="font-mono text-ui-xs">{meta}</span> : undefined}
        />
        <AgentRunsList trailing>
          <AgentRunRow
            as="button"
            run={run}
            now={0}
            buttonProps={{ onClick: () => onOpen(task) }}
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
      </AgentRunsCard>
    </div>
  )
}

export default memo(SubagentNotice, (prev, next) => prev.task === next.task && prev.onOpen === next.onOpen)

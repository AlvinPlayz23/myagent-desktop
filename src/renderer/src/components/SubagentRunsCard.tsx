import { memo } from 'react'
import { ChevronRight } from './ui/icons'
import s from './AgentRuns.module.css'
import {
  AgentRunRow,
  AgentRunsCard,
  AgentRunsCollapse,
  AgentRunsHeader,
  AgentRunsList,
  AgentRunsTitle,
  Live,
  announce,
  formatElapsed,
  phaseOf,
  totalOf,
  useRunsCollapse
} from './AgentRuns'
import { useNow } from '../hooks/use-now'
import { agentRunOf } from './subagentRuns'
import type { SubagentTask } from '../subagents'

/**
 * The Agent Runs card attached above the composer.
 *
 * Expanded it lists every running child with its step and timer; collapsed it
 * is the mini form: one header line with the count and the wall time. It only
 * exists while something runs, so the composer stays clean once the work is
 * handed back.
 *
 * Rows open the task in the subagents panel, the same drill the transcript
 * rows use.
 */
function SubagentRunsCard({
  tasks,
  onOpen
}: {
  /** Every task in the session; only running ones are shown. */
  tasks: SubagentTask[]
  onOpen(task: SubagentTask): void
}): JSX.Element | null {
  const active = tasks.filter((task) => task.state === 'running' && !task.launchFailed)
  const runs = active.map((task) => agentRunOf(task))
  const now = useNow(runs.length > 0)
  const phase = phaseOf(runs)
  const fold = useRunsCollapse({ phase })

  if (active.length === 0) return null

  return (
    <div className="relative z-0 px-2">
      <AgentRunsCard
        className={s.attached}
        collapsed={fold.collapsed}
        data-phase={phase}
        label="Running subagents"
      >
        <AgentRunsHeader
          phase={phase}
          title={<AgentRunsTitle runs={runs} now={now} />}
          meta={<span className="tabular-nums">{formatElapsed(totalOf(runs, now))}</span>}
          collapsed={fold.collapsed}
          onToggle={fold.toggle}
        />
        <AgentRunsCollapse open={!fold.collapsed}>
          <AgentRunsList trailing>
            {active.map((task, index) => (
              <AgentRunRow
                key={task.key}
                run={agentRunOf(task)}
                now={now}
                index={index}
                as="button"
                buttonProps={{ onClick: () => onOpen(task) }}
                trailing={
                  <ChevronRight
                    size={12}
                    strokeWidth={1.75}
                    className="shrink-0 text-foreground-subtlest"
                    aria-hidden
                  />
                }
              />
            ))}
          </AgentRunsList>
        </AgentRunsCollapse>
        <Live>{announce(runs, now)}</Live>
      </AgentRunsCard>
    </div>
  )
}

export default memo(SubagentRunsCard)

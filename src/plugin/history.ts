import { checkIndex, definitionHash } from '../core/checklist.ts'
import type { RunRecord } from '../core/status.ts'
import { DoneCheckError, loadChecklist, type ServiceEnv } from '../service.ts'
import { HISTORY_PER_CHECK } from '../store/state.ts'

type Language = 'en' | 'zh'

const words = {
  en: {
    heading: 'Check history', order: 'Recorded outcomes, newest first.',
    current: 'For the current workspace verdict, enter /done-check status.',
    noCheck: 'No matching check. Use its checklist number or ID.',
    badIndex: 'Cannot read the evidence index.', empty: 'No runs or manual verdicts recorded.',
    corrupt: 'Unreadable or mismatched record', previous: 'Previous definition',
    auto: 'Automatic', manual: 'Manual', passed: 'Passed', failed: 'Failed',
    error: 'Execution error', timedOut: 'Timed out', cancelled: 'Cancelled',
    unstable: 'Unstable run (files or definition changed)', exit: 'exit',
  },
  zh: {
    heading: '检查历史', order: '按记录时间倒序展示当时的结果。',
    current: '查看当前工作区的验收结论，请输入 /done-check 状态。',
    noCheck: '没有对应检查，请使用清单中的序号或 ID。',
    badIndex: '无法读取验收记录索引。', empty: '尚无运行记录或人工结论。',
    corrupt: '记录无法读取或与检查项不匹配', previous: '旧定义',
    auto: '自动检查', manual: '人工确认', passed: '通过', failed: '未通过',
    error: '执行出错', timedOut: '超时', cancelled: '已取消',
    unstable: '运行不稳定（文件或定义在运行期间发生变化）', exit: '退出码',
  },
}

function describeRecord(record: RunRecord, previous: boolean, language: Language): string {
  const w = words[language]
  const parts = [new Date(record.startedAt).toISOString()]
  if (previous) parts.push(w.previous)
  if (record.kind === 'cancelled') {
    parts.push(w.cancelled)
  } else if (record.kind === 'manual') {
    parts.push(w.manual, w[record.outcome])
    const note = record.note.trim().replace(/\s+/g, ' ')
    if (note) parts.push(note.length > 160 ? note.slice(0, 160) + '…' : note)
  } else {
    parts.push(w.auto)
    parts.push(record.unstable ? w.unstable : record.timedOut ? w.timedOut : w[record.outcome])
    if (record.exitCode !== null) parts.push(`${w.exit} ${record.exitCode}`)
    parts.push(`${record.durationMs} ms`)
  }
  return parts.join(' · ')
}

/** A historical read does not execute checks or fingerprint today's workspace. */
export async function renderHistory(env: ServiceEnv, token: string, language: Language): Promise<string> {
  const w = words[language]
  const { checks } = await loadChecklist(env.root)
  const check = checks[checkIndex(checks, token)]
  if (!check) throw new DoneCheckError(w.noCheck)

  const loaded = await env.store.load(env.root)
  if (!loaded.ok) throw new DoneCheckError(w.badIndex)
  const { history } = loaded.state
  const ids = Object.hasOwn(history, check.id) ? history[check.id]! : []
  const hash = definitionHash(check)
  const lines = [`${w.heading} · ${check.name} (${check.id})`, w.order]
  // A record may contain the whole watched tree. Retain only its display line.
  for (const id of ids.slice(-HISTORY_PER_CHECK).reverse()) {
    const record = await env.store.readRun(env.root, id)
    if ('corrupt' in record || record.checkId !== check.id ||
        (record.definitionHash === hash && record.kind !== 'cancelled' && (record.kind === 'manual') !== check.manual)) {
      lines.push(`- ${w.corrupt}`)
      continue
    }
    lines.push(`- ${describeRecord(record, record.definitionHash !== hash, language)}`)
  }
  if (!ids.length) lines.push(w.empty)
  lines.push('', w.current)
  return lines.join('\n')
}

/**
 * DSH plugin layer. Trust split (DESIGN.md §7–8):
 * - Agent tools may validate a draft, run confirmed automatic checks and read status.
 * - Only the human `/done-check` command can confirm the checklist or record a
 *   manual verdict — commands are executed by the UI, never by the model.
 * - Every check command is dispatched to the registered shell tool through
 *   `ctx.tools.execute`, so the session's permission policies apply to it.
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-commands'
import { dshHomePath } from '@deepseek-ai/dsh-home-paths'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { CHECKLIST_FILE, checkIndex, parseChecklist, serializeChecklist } from '../core/checklist.ts'
import { initializeChecklist } from '../core/init.ts'
import { ENGLISH_HELP, englishLabel, englishVerdict, renderEnglish } from './english.ts'
import { renderHistory } from './history.ts'
import {
  DoneCheckError, MissingChecklistError, PreviewMismatchError, type ServiceEnv, type View, confirm, coverageErrors, decide, previewDigest, runChecks, view,
} from '../service.ts'
import { StateStore } from '../store/state.ts'
import {
  type NotRunReasons, confirmedHeadline, dueAutoChecks, draftWarnings, itemLabel, itemsOf, needsConfirmation, notRunReasons, pendingManual,
  problemItems, renderAll, renderDetails, renderSummary, resolveItem, runNote, verdictOf,
} from './present.ts'
import { type ToolsLike, toolExec } from './shell.ts'

export const name = 'dsh-done-check'
export const inject = ['tools', 'commands']

const execFileAsync = promisify(execFile)

interface AgentLike {
  readonly session?: { readonly header?: { readonly cwd?: string } }
}

/** DSH 0.2+ service: the session's current working directory (it can change mid-session). */
export interface WorkingDirectoryLike {
  get(session: unknown): string
}

/**
 * The git top-level of the agent's current working directory. Uses the
 * `workingDirectory` service when the host has one (0.2+), else the
 * directory the session was created in (0.1.x).
 */
export async function projectRootFor(agent: unknown, workingDirectory?: WorkingDirectoryLike): Promise<string> {
  const session = (agent as AgentLike | undefined)?.session
  const cwd = workingDirectory && session ? workingDirectory.get(session) : session?.header?.cwd
  if (!cwd) throw new DoneCheckError('当前会话没有工作目录')
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--show-toplevel'], { cwd })
    return stdout.trim()
  } catch {
    throw new DoneCheckError(`工作目录不在 git 仓库中（v0.1 要求 git）：${cwd}`)
  }
}

function statusValue(v: View, notRun?: NotRunReasons, language: 'en' | 'zh' = 'zh') {
  const verdict = language === 'en' ? englishVerdict(v, notRun) : verdictOf(v, notRun)
  return {
    verdict: verdict.headline,
    nextStep: verdict.nextStep,
    structure: v.report.structure,
    checks: itemsOf(v, notRun).map((i) => ({
      id: i.check.id, number: i.n, name: i.check.name, state: i.status.state, label: language === 'en' ? englishLabel(i) : itemLabel(i), reason: i.notRunReason ?? i.status.reason, lastOutcome: i.status.lastOutcome,
      notExecuted: i.notRun, lastAttemptCancelled: i.status.lastAttemptCancelled,
    })),
  }
}

const HELP = [
  '/done-check 一个命令走完主路径：先预览清单，确认后执行检查并给出结论。',
  '',
  '常用：',
  '- /done-check init：从已有项目脚本创建草稿，不覆盖已有清单',
  '- /done-check lang en|zh：切换当前会话的输出语言',
  '- /done-check：按当前状态做下一件该做的事（预览清单 / 执行检查 / 看结论）',
  '- /done-check 确认：确认刚预览过的清单（只有你能确认）',
  '- /done-check ok [序号] / no [序号] [备注]：记录人工项的结论',
  '- /done-check 详情 [序号]：命令、退出码、输出末尾、变化的文件',
  '- /done-check 全部：每一项的状态和详情',
  '- /done-check 技术详情 [序号]：执行器、指纹、日志路径',
  '- /done-check 重新检查 [序号或 ID ...]：重跑指定自动项，省略时重跑全部',
  '- /done-check 历史 <序号或 ID>：查看该项最近的验收记录',
  '- /done-check 状态：查看当前结论',
  '',
  '英文写法等价：confirm / ok / no / details / all / tech / run。旧写法 show、pass、fail 仍可用，下个版本移除。',
].join('\n')

export type Subcommand = 'smart' | 'status' | 'confirm' | 'ok' | 'no' | 'details' | 'all' | 'tech' | 'run' | 'history' | 'help' | 'init' | 'lang' | 'unknown'

const ALIASES: Readonly<Record<string, Subcommand>> = {
  '': 'smart', status: 'status', 状态: 'status',
  confirm: 'confirm', 确认: 'confirm',
  ok: 'ok', pass: 'ok', 通过: 'ok',
  no: 'no', fail: 'no', 未通过: 'no',
  details: 'details', detail: 'details', show: 'details', 详情: 'details',
  all: 'all', 全部: 'all',
  tech: 'tech', 技术详情: 'tech',
  run: 'run', 重新检查: 'run',
  history: 'history', 历史: 'history',
  help: 'help', 帮助: 'help',
  init: 'init', 初始化: 'init', lang: 'lang', language: 'lang', 语言: 'lang',
}

export function parseCommandInput(raw: string): { sub: Subcommand; word: string; args: string[]; rest: string } {
  const trimmed = raw.trim()
  const [word = '', ...args] = trimmed.split(/\s+/).filter(Boolean)
  const key = word.toLowerCase()
  return { sub: Object.hasOwn(ALIASES, key) ? ALIASES[key]! : 'unknown', word, args, rest: trimmed.slice(word.length).trim() }
}

export interface Config { language?: 'en' | 'zh' }

export function apply(ctx: Context, config: Config = {}): void {
  const store = new StateStore(dshHomePath('done-check'))
  const tools = ctx.tools as unknown as ToolsLike
  const languages = new WeakMap<object, 'en' | 'zh'>()
  const sessionFor = (agent: unknown) => (agent as AgentLike | undefined)?.session
  const languageFor = (agent: unknown): 'en' | 'zh' => {
    const session = sessionFor(agent)
    return (session && languages.get(session)) ?? config.language ?? 'zh'
  }
  // Optional: present on DSH 0.2+, absent on 0.1.x (then this callback never runs).
  let workingDirectory: WorkingDirectoryLike | undefined
  ctx.inject(['workingDirectory'], (c) => {
    workingDirectory = (c as unknown as { workingDirectory: WorkingDirectoryLike }).workingDirectory
    c.effect(() => () => { workingDirectory = undefined })
  })
  const envFor = async (agent: unknown): Promise<ServiceEnv> => ({ root: await projectRootFor(agent, workingDirectory), store })

  // A different session's preview must never authorize this session's confirmation.
  const previewSessions = new WeakMap<object, Map<string, string>>()
  const previewsFor = (agent: unknown) => {
    const session = sessionFor(agent)
    if (!session) return new Map<string, string>()
    let previews = previewSessions.get(session)
    if (!previews) { previews = new Map(); previewSessions.set(session, previews) }
    return previews
  }
  const summarize = (v: View, root: string, agent: unknown, opts: { notRun?: NotRunReasons; preface?: readonly string[] } = {}, language: 'en' | 'zh' = 'zh') => {
    if (needsConfirmation(v)) previewsFor(agent).set(root, previewDigest(v.checklist))
    return language === 'en' ? renderEnglish(v, opts.notRun, { notice: (opts.preface ?? []).join('\n') }) : renderSummary(v, opts)
  }

  ctx.tools.register(defineTool({
    name: 'done_check_draft',
    description:
      `Validate a proposed acceptance checklist for the current task before you save it as ${CHECKLIST_FILE} at the git root. ` +
      'Returns errors, or the normalized YAML to write with your file tool. Each check has id, name, and either run (a shell command) ' +
      'or manual: true; optional timeout (seconds), cwd, watch (globs); manual checks may also have how (one sentence telling the user how to verify it). ' +
      'The user confirms the checklist with /done-check — you cannot confirm it. ' +
      'Drafting rules: (1) Name every check by a behaviour the user can judge, e.g. "含逗号和换行的数据能正确导出", never "测试通过". ' +
      '(2) Every name must have a real check behind it: one command that verifies only that behaviour, or a manual check with a how the user can follow. If there is none, leave the item out — do not rename a generic check to sound better. ' +
      '(3) Existing project scripts (test, typecheck, lint) may be base checks, but name them honestly ("类型检查通过"); they are not feature acceptance.',
    parameters: {
      yaml: { type: 'string', required: true, description: `Full ${CHECKLIST_FILE} content (version: 1, task, checks).` },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { ok: boolean; errors: string[]; warnings: string[]; normalized: string | null; path: string }
        const warn = v.warnings.length ? `\n\nWarnings (not blocking — fix them before asking the user to confirm):\n- ${v.warnings.join('\n- ')}` : ''
        return [{
          type: 'text',
          text: v.ok
            ? `Checklist is valid. Write it to ${v.path}, then ask the user to run /done-check to preview it and /done-check 确认 to confirm.${warn}\n\n${v.normalized}`
            : `Checklist is invalid:\n- ${v.errors.join('\n- ')}`,
        }]
      },
    },
    async execute(args, exec) {
      const root = await projectRootFor(exec.agent, workingDirectory)
      const path = `${root}/${CHECKLIST_FILE}`
      const parsed = parseChecklist(args.yaml)
      if (!parsed.ok) return { ok: false, errors: [...parsed.errors], warnings: [], normalized: null, path }
      const errors = await coverageErrors(root, parsed.checklist.checks)
      return {
        ok: errors.length === 0, errors, warnings: draftWarnings(parsed.checklist.checks),
        normalized: errors.length ? null : serializeChecklist(parsed.checklist), path,
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'done_check_status',
    description:
      'Report the acceptance status of the current task: which agreed checks passed, which found a problem, which could not run, and which need re-checking after code changes. ' +
      'Returns verdict (the one-line conclusion) and nextStep. Passing checks do not prove the requirement is complete.',
    parameters: {},
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: String((value as { markdown: string }).markdown) }],
    },
    async execute(_args, exec) {
      const env = await envFor(exec.agent)
      const v = await view(env)
      const language = languageFor(exec.agent)
      return { ...statusValue(v, undefined, language), markdown: language === 'en' ? renderEnglish(v) : renderSummary(v) }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'done_check_run',
    description:
      'Run the user-confirmed automatic acceptance checks (all, or the given ids) and record their evidence. Each command goes through the normal shell tool and its permission rules. ' +
      'Checks that are unconfirmed or changed since confirmation are skipped. Manual checks can only be decided by the user. ' +
      'When the project has a confirmed checklist, call this before you say the work is done, and relay the returned verdict line to the user as it is. ' +
      'If a check found a problem: fix it from the test report and run again. If a check could not run: tell the user why — never work around it.',
    parameters: {
      ids: { type: 'array', items: { type: 'string' }, description: 'Check ids to run; omit to run every automatic check.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: String((value as { markdown: string }).markdown) }],
    },
    async execute(args, exec) {
      const env = await envFor(exec.agent)
      const run = await runChecks(env, toolExec(tools, { agent: exec.agent, parent: exec.token, rootCallId: exec.rootCallId, callIdPrefix: exec.callId }), {
        ...(args.ids ? { ids: args.ids } : {}),
        signal: exec.signal,
      })
      const notRun = notRunReasons(run)
      const v = await view(env)
      const language = languageFor(exec.agent)
      return {
        ...statusValue(v, notRun, language),
        ran: run.ran.map((x) => ({ id: x.checkId, outcome: x.outcome, exitCode: x.exitCode, unstable: x.unstable !== null })),
        skipped: run.skipped.map((s) => ({ id: s.checkId, reason: s.reason })),
        markdown: language === 'en' ? renderEnglish(v, notRun, { notice: runNote(run, language).join('\n') }) : renderSummary(v, { notRun, preface: runNote(run) }),
      }
    },
  }))

  ctx.commands.register({
    name: 'done-check',
    description: '验收清单：看懂 AI 做完后，哪些已经验证，哪些还需要处理',
    input: { hint: '（留空）| init | lang en|zh | 确认 | ok [序号] | no [序号] [备注] | 详情 [序号] | 历史 <序号> | 全部 | 技术详情 | 重新检查 [序号或 ID ...]' },
    async handler(inv) {
      const language = languageFor(inv.agent)
      const say = (zh: string, en: string) => language === 'en' ? en : zh
      try {
        const { sub, word, args, rest } = parseCommandInput(inv.rawInput)
        const execFor = () => toolExec(tools, { agent: inv.agent, callIdPrefix: `command-${inv.commandId}` })
        const ok = (text: string) => ({ kind: 'success' as const, text })
        const fail = (text: string) => ({ kind: 'error' as const, text })
        const previews = previewsFor(inv.agent)
        const summary = (v: View, root: string, opts: { notRun?: NotRunReasons; preface?: readonly string[] } = {}) => summarize(v, root, inv.agent, opts, language)

        if (sub === 'lang') {
          const value = args[0]
          if (args.length !== 1 || (value !== 'en' && value !== 'zh')) return fail('Usage: /done-check lang en|zh')
          const session = sessionFor(inv.agent)
          if (!session) return fail('A session is required to select a language.')
          languages.set(session, value)
          return ok(value === 'en' ? 'Output language: English. Enter /done-check help or /done-check init.' : '输出语言：中文。输入 /done-check 帮助 或 /done-check init。')
        }
        if (sub === 'help') return ok(say(HELP, ENGLISH_HELP))
        if (sub === 'unknown') return fail(say(`不认识的写法：${word}\n\n${HELP}`, `Unknown subcommand: ${word}\n\n${ENGLISH_HELP}`))
        const env = await envFor(inv.agent)
        if (sub === 'history') {
          if (args.length !== 1) return fail(say('用法：/done-check 历史 <序号或 ID>', 'Usage: /done-check history <number or ID>'))
          return ok(await renderHistory(env, args[0]!, language))
        }
        if (sub === 'init') {
          const created = await initializeChecklist(env.root, language)
          const v = await view(env)
          const notice = say(created ? '已创建草稿。请按任务完善人工项说明，预览并确认后再运行；当前没有执行任何命令。' : '清单已存在，未覆盖。', created ? 'Draft created. Customize the manual instructions, then preview and confirm. No commands ran.' : 'Checklist already exists; it was not overwritten.')
          return ok(notice + '\n\n' + summary(v, env.root))
        }

        /** Run the given checks (all automatic ones when empty), then describe the new state. */
        const runAndSummarize = async (ids: readonly string[]) => {
          const run = await runChecks(env, execFor(), { ...(ids.length ? { ids } : {}), signal: inv.signal })
          return ok(summary(await view(env), env.root, { notRun: notRunReasons(run), preface: runNote(run, language) }))
        }

        switch (sub) {
          case 'smart': {
            const v = await view(env)
            if (needsConfirmation(v)) return ok(summary(v, env.root))
            const due = dueAutoChecks(v)
            return due.length ? runAndSummarize(due) : ok(summary(v, env.root))
          }
          case 'status':
            return ok(summary(await view(env), env.root))
          case 'confirm': {
            const v = await view(env)
            if (v.evidenceError) return fail(summary(v, env.root))
            if (!needsConfirmation(v)) return ok(summary(v, env.root, { preface: [say('清单已经确认过，没有改动。', 'This checklist is already confirmed.')] }))
            const seen = previews.get(env.root)
            if (seen !== previewDigest(v.checklist)) {
              return ok(summary(v, env.root, { preface: [say('你还没看过这份清单（或它在预览后变了）。请先看下面的内容：', 'Review this version of the checklist before confirming it.')] }))
            }
            try {
              await confirm(env, seen)
            } catch (err) {
              if (!(err instanceof PreviewMismatchError)) throw err
              return ok(summary(await view(env), env.root, { preface: [say('清单在你预览之后又变了，请重新看一遍：', 'The checklist changed since your preview. Review it again.')] }))
            }
            previews.delete(env.root)
            const after = await view(env)
            return ok(language === 'en' ? renderEnglish(after, undefined, { notice: 'Checklist confirmed. Enter /done-check to run the checks under your normal shell permissions.' }) : renderSummary(after, { headline: confirmedHeadline(after), preface: ['输入 /done-check 会执行已确认的命令，按你当前的权限设置执行。'] }))
          }
          case 'run': {
            const v = await view(env)
            if (v.evidenceError) return fail(summary(v, env.root))
            if (needsConfirmation(v)) return ok(summary(v, env.root))
            const ids = new Set<string>()
            for (const token of args) {
              // Historically run accepted literal IDs, including numeric IDs.
              const check = v.checklist.checks[checkIndex(v.checklist.checks, token, true)]
              if (!check) return fail(say(`找不到检查项「${token}」。输入 /done-check 全部 查看序号。`, `No check matches "${token}". Use /done-check all to see the numbers.`))
              if (check.manual) return fail(say(`「${check.name}」是人工项，请按说明验证后用 ok 或 no 记录结论。`, `"${check.name}" is a manual check. Verify it yourself, then use ok or no.`))
              ids.add(check.id)
            }
            return runAndSummarize([...ids])
          }
          case 'ok':
          case 'no': {
            const v = await view(env)
            if (v.evidenceError) return fail(summary(v, env.root))
            if (needsConfirmation(v)) return ok(summary(v, env.root, { preface: [say('清单需要先确认，才能记录结论。', 'Confirm the checklist before recording a verdict.')] }))
            const items = itemsOf(v)
            const pending = pendingManual(items)
            const token = args[0]
            let target = token !== undefined && (/^#?\d+$/.test(token) || items.some((i) => i.check.id === token)) ? resolveItem(items, token) : undefined
            let note = rest
            if (target) note = rest.slice(token!.length).trim()
            else if (pending.length === 1) target = { ok: true, item: pending[0]! }
            if (!target) {
              if (!pending.length) return fail(say('现在没有等你确认的人工项。', 'No manual item is awaiting your verdict.'))
              if (language === 'en') return fail(`${pending.length} manual items are waiting. Use /done-check ${sub} <number>.`)
              return fail(`有 ${pending.length} 项等你确认，请指明序号：\n${pending.map((i) => `  ${i.n}. ${i.check.name}`).join('\n')}\n例如：/done-check ${sub} ${pending[0]!.n}`)
            }
            if (!target.ok) return fail(say(target.message, 'No matching check. Use its checklist number or ID.'))
            const { item } = target
            if (!item.check.manual) return fail(say(`第 ${item.n} 项「${item.check.name}」是自动检查，由 /done-check 执行，不能手动记录结论。`, `Check ${item.n} is automatic. Run /done-check; it cannot receive a manual verdict.`))
            await decide(env, item.check.id, sub === 'ok' ? 'passed' : 'failed', note)
            return ok(summary(await view(env), env.root, { preface: [say(`已记录你的结论：「${item.check.name}」${sub === 'ok' ? '通过' : '未通过'}`, `Manual verdict recorded for "${item.check.name}": ${sub === 'ok' ? 'passed' : 'failed'}.`)] }))
          }
          case 'details':
          case 'tech': {
            const v = await view(env)
            if (needsConfirmation(v)) return ok(summary(v, env.root))
            const level = sub === 'tech' ? 'tech' : 'run'
            if (!args[0]) return ok(language === 'en' ? renderEnglish(v, undefined, { detail: level, items: problemItems(v) }) : renderDetails(v, problemItems(v), level))
            const r = resolveItem(itemsOf(v), args[0])
            return r.ok ? ok(language === 'en' ? renderEnglish(v, undefined, { detail: level, items: [r.item] }) : renderDetails(v, [r.item], level)) : fail(say(r.message, 'No matching check. Use its checklist number or ID.'))
          }
          case 'all': {
            const v = await view(env)
            if (needsConfirmation(v)) return ok(summary(v, env.root))
            return ok(language === 'en' ? renderEnglish(v, undefined, { detail: 'run' }) : renderAll(v, 'run'))
          }
        }
      } catch (err) {
        const message = (err as Error).message
        return { kind: 'error', text: language === 'en' ? err instanceof MissingChecklistError ? `No ${CHECKLIST_FILE} at the git root. Enter /done-check init to create a draft.` : `Unable to complete done-check: ${message}` : err instanceof DoneCheckError ? err.message : `done-check 出错：${message}` }
      }
    },
  })
}

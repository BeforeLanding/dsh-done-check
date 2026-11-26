import { lstat, readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { CHECKLIST_FILE, parseChecklist } from './checklist.ts'
import yaml from 'js-yaml'

const lockfileManagers = new Map([
  ['package-lock.json', 'npm'], ['npm-shrinkwrap.json', 'npm'],
  ['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'], ['bun.lockb', 'bun'],
])
const supportedManagers = new Set(lockfileManagers.values())

async function scriptRunner(root: string, declared: unknown): Promise<string | undefined> {
  if (declared !== undefined) {
    const name = typeof declared === 'string' ? declared.split('@')[0] : undefined
    return name && supportedManagers.has(name) ? name : undefined
  }
  const detected = new Set<string>()
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const manager = lockfileManagers.get(entry.name)
    if (manager && entry.isFile()) detected.add(manager)
  }
  if (!detected.size) return 'npm'
  return detected.size === 1 ? detected.values().next().value : undefined
}

// Select one declared script per purpose. Keep shell commands on this fixed list.
const scriptGroups = [
  { id: 'test', names: ['test', 'test:ci', 'test:unit'] },
  { id: 'typecheck', names: ['typecheck', 'type-check', 'check:types'] },
  { id: 'lint', names: ['lint:check', 'lint'] },
]

/** Create a draft only. Never replace a checklist, confirm it, or execute scripts. */
export async function initializeChecklist(root: string, language: 'en' | 'zh'): Promise<boolean> {
  try {
    await lstat(join(root, CHECKLIST_FILE))
    return false
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  let pkg: Record<string, unknown> = {}
  try {
    const manifest = await readFile(join(root, 'package.json'), 'utf8')
    pkg = JSON.parse(manifest.replace(/^\uFEFF/, ''))
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) throw new Error('Invalid package.json object')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const checks: Record<string, unknown>[] = []
  const scripts = pkg.scripts && typeof pkg.scripts === 'object' && !Array.isArray(pkg.scripts)
    ? pkg.scripts as Record<string, unknown> : undefined
  const runner = scripts ? await scriptRunner(root, pkg.packageManager) : undefined
  if (scripts && runner) {
    for (const { id, names } of scriptGroups) {
      const script = names.find((name) => {
        const command = scripts[name]
        return typeof command === 'string' && command.trim().length > 0 && !/no test specified/i.test(command)
      })
      if (script) checks.push({
        id,
        name: language === 'en' ? `Project ${script} script passes` : `项目 ${script} 脚本通过`,
        run: `${runner} run ${script}`,
      })
    }
  }
  checks.push({ id: 'manual-review', name: language === 'en' ? 'Task output meets the agreed acceptance criteria' : '任务产出符合约定的验收要求', manual: true,
    how: language === 'en' ? 'Replace this instruction with concrete steps and expected results for your task before confirming.' : '确认前，请把这段说明替换为当前任务的具体操作步骤和预期结果。' })
  let text = yaml.dump({ version: 1, task: basename(root), checks }, { lineWidth: 120 })
  if (scripts && !runner) {
    const hint = language === 'en'
      ? 'Check packageManager and the root lockfiles, then add the verification commands your project uses.'
      : '请核对 packageManager 与根目录的锁文件，再补上项目实际使用的验证命令。'
    text = `# ${hint}\n${text}`
  }
  const parsed = parseChecklist(text)
  if (!parsed.ok) throw new Error(parsed.errors.join('\n'))
  try {
    await writeFile(join(root, CHECKLIST_FILE), text, { encoding: 'utf8', flag: 'wx' })
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
    throw error
  }
}

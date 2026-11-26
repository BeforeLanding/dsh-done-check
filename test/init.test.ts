import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, it } from 'node:test'
import { initializeChecklist } from '../src/core/init.ts'
import { parseChecklist } from '../src/core/checklist.ts'
import { cleanupAll, makeRepo } from './helpers.ts'

after(cleanupAll)

async function draftCommands(root: string) {
  assert.equal(await initializeChecklist(root, 'en'), true)
  const parsed = parseChecklist(readFileSync(join(root, 'done-check.yaml'), 'utf8'))
  assert.ok(parsed.ok)
  return parsed.checklist.checks.map((check) => check.run)
}

it('creates an honest draft from real package scripts without executing or overwriting anything', async () => {
  const repo = makeRepo({ 'package.json': JSON.stringify({ packageManager: 'pnpm@11.7.0', scripts: { test: 'node -e "process.exit(1)"', lint: 'lint-command' } }) })
  assert.equal(await initializeChecklist(repo.root, 'en'), true)
  const path = join(repo.root, 'done-check.yaml')
  const text = readFileSync(path, 'utf8')
  const parsed = parseChecklist(text)
  assert.ok(parsed.ok)
  assert.deepEqual(parsed.checklist.checks.map((c) => c.run), ['pnpm run test', 'pnpm run lint', null])
  assert.match(parsed.checklist.checks[2]!.how!, /Replace this instruction/)
  assert.equal(await initializeChecklist(repo.root, 'zh'), false)
  assert.equal(readFileSync(path, 'utf8'), text)
  assert.equal(existsSync(join(repo.home, 'state.json')), false)
})

it('creates only a manual review if no genuine test command is available', async () => {
  const repo = makeRepo({ 'package.json': JSON.stringify({ scripts: { test: 'echo "Error: no test specified" && exit 1' } }) })
  await initializeChecklist(repo.root, 'zh')
  const parsed = parseChecklist(readFileSync(join(repo.root, 'done-check.yaml'), 'utf8'))
  assert.ok(parsed.ok)
  assert.equal(parsed.checklist.checks.length, 1)
  assert.equal(parsed.checklist.checks[0]!.manual, true)
})

it('works without package.json and leaves existing files alone even if package.json is invalid', async () => {
  const repo = makeRepo({ 'README.md': 'A non-Node project' })
  assert.equal(await initializeChecklist(repo.root, 'en'), true)
  const path = join(repo.root, 'done-check.yaml')
  const text = readFileSync(path, 'utf8')
  repo.write('package.json', 'not json')
  assert.equal(await initializeChecklist(repo.root, 'en'), false)
  assert.equal(readFileSync(path, 'utf8'), text)
})

it('infers the package manager from a root lockfile, including either generation of Bun lockfile', async () => {
  const repo = makeRepo({ 'package.json': JSON.stringify({ scripts: { test: 'node --test' } }) })
  for (const [lock, runner] of Object.entries({
    'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn', 'bun.lockb': 'bun',
    'bun.lock': 'bun', 'package-lock.json': 'npm', 'npm-shrinkwrap.json': 'npm',
  })) {
    repo.write(lock, '')
    assert.deepEqual(await draftCommands(repo.root), [`${runner} run test`, null], lock)
    repo.remove('done-check.yaml')
    repo.remove(lock)
  }
})

it('respects an explicit manager and avoids guessing when the package manager is unclear', async () => {
  const scripts = { test: 'node --test' }
  const repo = makeRepo({ 'package.json': JSON.stringify({ scripts }), 'pnpm-lock.yaml': '', 'yarn.lock': '' })
  assert.deepEqual(await draftCommands(repo.root), [null])
  assert.match(readFileSync(join(repo.root, 'done-check.yaml'), 'utf8'), /^# Check packageManager/)
  repo.remove('done-check.yaml')
  repo.write('package.json', JSON.stringify({ packageManager: 'yarn@4.0.0', scripts }))
  assert.deepEqual(await draftCommands(repo.root), ['yarn run test', null])
  repo.remove('done-check.yaml')
  repo.write('package.json', JSON.stringify({ packageManager: 'custom-command', scripts }))
  assert.deepEqual(await draftCommands(repo.root), [null])
  repo.remove('done-check.yaml')
  repo.write('package.json', JSON.stringify({ scripts }))
  repo.remove('pnpm-lock.yaml')
  repo.remove('yarn.lock')
  repo.write('bun.lock', '')
  repo.write('bun.lockb', '')
  assert.deepEqual(await draftCommands(repo.root), ['bun run test', null])
})

it('accepts a UTF-8 BOM and picks one declared verification command per purpose', async () => {
  const scripts = {
    test: 'echo "Error: no test specified" && exit 1',
    'test:unit': 'vitest run',
    'type-check': 'tsc --noEmit',
    'check:types': 'tsc --noEmit',
    lint: 'eslint --fix .',
    'lint:check': 'eslint .',
    'lint:fix': 'eslint --fix .',
    deploy: 'publish',
  }
  const repo = makeRepo({ 'package.json': '\uFEFF' + JSON.stringify({ scripts }) })
  assert.deepEqual(await draftCommands(repo.root), [
    'npm run test:unit', 'npm run type-check', 'npm run lint:check', null,
  ])
})

import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { after, it } from 'node:test'
import { renderHistory } from '../src/plugin/history.ts'
import { decide, runChecks } from '../src/service.ts'
import { HISTORY_PER_CHECK } from '../src/store/state.ts'
import { CHECKLIST, passedRepo } from './fixtures.ts'
import { cleanupAll, fakeExec, makeRepo, signal } from './helpers.ts'

after(cleanupAll)

it('shows only the requested check, newest first, without scanning or changing the workspace', async () => {
  const repo = await passedRepo()
  const env = { ...repo.env, listFiles: async (): Promise<string[]> => { throw Error('workspace scan') } }
  await decide(repo.env, 'zh-filename', 'failed', '第二次验收\n有乱码')
  const index = join(await env.store.dirFor(repo.root), 'state.json')
  const before = await readFile(index, 'utf8')

  const history = await renderHistory(env, '3', 'en')
  assert.equal(history, await renderHistory(env, 'zh-filename', 'en'))
  assert.match(history, /Manual · Failed · 第二次验收 有乱码/)
  assert.match(history, /Manual · Passed · 手动下载了“报表.csv”/)
  assert.ok(history.indexOf('Failed') < history.indexOf('Passed'))
  assert.match(history, /current workspace verdict.*\/done-check status/)
  assert.doesNotMatch(history, /tsc|export-tests/)
  assert.equal(await readFile(index, 'utf8'), before)
})

it('separates cancelled and unstable attempts from completed verdicts and marks superseded definitions', async () => {
  const repo = await passedRepo()
  const options = { ids: ['export-tests'], signal: signal() }
  await runChecks(repo.env, fakeExec({}, () => repo.write('src/export.ts', 'changed')), options)
  await runChecks(repo.env, fakeExec({ 'node --test': { aborted: true } }), options)
  repo.write('done-check.yaml', CHECKLIST.replace('node --test', 'node --test new.test.js'))

  const text = await renderHistory(repo.env, 'export-tests', 'zh')
  const rows = text.split('\n').filter((line) => line.startsWith('- '))
  assert.equal(rows.length, 3)
  assert.match(rows[0]!, /旧定义 · 已取消/)
  assert.match(rows[1]!, /旧定义 · 自动检查 · 运行不稳定/)
  assert.doesNotMatch(rows[0]! + rows[1]!, /通过/)
  assert.match(rows[2]!, /旧定义 · 自动检查 · 通过 · 退出码 0/)
  assert.match(text, /当前工作区.*\/done-check 状态/)
})

it('skips broken and cross-check records without displaying their contents or losing readable history', async () => {
  const repo = await passedRepo()
  const { store } = repo.env
  await store.update(repo.root, (state) => ({
    state: { ...state, history: { ...state.history, 'export-tests': [
      ...state.history['export-tests']!, state.latest['zh-filename']!, 'missing-record',
    ] } }, value: undefined,
  }))
  const text = await renderHistory(repo.env, '1', 'en')
  assert.equal(text.match(/Unreadable or mismatched record/g)?.length, 2)
  assert.match(text, /Automatic · Passed/)
  assert.doesNotMatch(text, /Manual|zh-filename|报表|ENOENT/)
})

it('bounds reads to the store retention limit even if an index contains extra references', async (t) => {
  const repo = await passedRepo()
  const { store } = repo.env
  await store.update(repo.root, (state) => ({
    state: { ...state, history: { ...state.history, 'export-tests': [
      'superseded-entry', ...Array<string>(HISTORY_PER_CHECK).fill(state.latest['export-tests']!),
    ] } }, value: undefined,
  }))
  const read = t.mock.method(store, 'readRun')
  const history = await renderHistory(repo.env, '1', 'en')
  assert.equal(read.mock.callCount(), HISTORY_PER_CHECK)
  assert.equal(history.split('\n').filter((line) => line.startsWith('- ')).length, HISTORY_PER_CHECK)
  assert.doesNotMatch(history, /Unreadable/)
})

it('handles missing history, invalid selections and an unreadable index without creating evidence', async () => {
  const repo = makeRepo({ 'done-check.yaml': CHECKLIST })
  const path = join(await repo.env.store.dirFor(repo.root), 'state.json')
  assert.match(await renderHistory(repo.env, '1', 'en'), /No runs or manual verdicts recorded/)
  await assert.rejects(renderHistory(repo.env, '4', 'en'), /No matching check/)
  await assert.rejects(renderHistory(repo.env, 'missing', 'zh'), /没有对应检查/)
  await assert.rejects(readFile(path), { code: 'ENOENT' })

  await repo.env.store.update(repo.root, (state) => ({ state, value: undefined }))
  await writeFile(path, 'broken')
  await assert.rejects(renderHistory(repo.env, '1', 'en'), /Cannot read the evidence index/)
  assert.equal(await readFile(path, 'utf8'), 'broken')
})

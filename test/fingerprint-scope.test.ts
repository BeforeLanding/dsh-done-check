import assert from 'node:assert/strict'
import { rmdir, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { after, it } from 'node:test'
import { diffFingerprints, fingerprintFor, gitListFiles, snapshotWorkspace } from '../src/core/fingerprint.ts'
import { cleanupAll, makeRepo } from './helpers.ts'

after(cleanupAll)

it('filters scopes before touching files and preserves the original content digest', async () => {
  const repo = makeRepo({ 'src/a.txt': 'abc', 'test/check.txt': 'checks', 'unrelated/large.bin': 'outside' })
  const paths = ['src/a.txt', 'test/check.txt', 'unrelated/large.bin']
  const full = await snapshotWorkspace(repo.root, async () => paths)
  // Reading this invalid, unrelated filename would throw on both supported OSes.
  const scoped = await snapshotWorkspace(repo.root, async () => [...paths, 'unrelated/' + 'x'.repeat(5000)], [['src/**'], ['test/**']])
  assert.deepEqual([...scoped.keys()], ['src/a.txt', 'test/check.txt'])
  assert.deepEqual(fingerprintFor(scoped, ['src/**']), fingerprintFor(full, ['src/**']))
  assert.deepEqual(await snapshotWorkspace(repo.root, async () => paths, [['src/**'], []]), full, 'one unscoped check requires every file')
  repo.write('src/a.txt', 'changed')
  assert.notEqual(fingerprintFor(await snapshotWorkspace(repo.root, async () => paths, [['src/**']]), ['src/**']).digest, fingerprintFor(scoped, ['src/**']).digest)
})

it('narrows Git enumeration for literal watch roots while preserving complex glob matches', async () => {
  const repo = makeRepo({ 'src/app.ts': '', 'src/.internal.ts': '', 'test/a.ts': '', 'package.json': '{}', '.gitignore': 'ignored.ts\n' })
  repo.write('src/new.ts', '')
  repo.write('src/ignored.ts', '')
  const all = await snapshotWorkspace(repo.root)
  for (const patterns of [['src/**/*.ts', 'package.json'], ['{src,test}/**'], ['**/*.ts'], ['!test/**'], ['src/[an]*.ts'], ['SRC/**'], ['src'], ['package.json/**']]) {
    const snapshot = await snapshotWorkspace(repo.root, async (root, literalPaths) => {
      const files = await gitListFiles(root, literalPaths)
      if (patterns.includes('package.json')) {
        assert.deepEqual([...files].sort(), ['package.json', 'src/.internal.ts', 'src/app.ts', 'src/new.ts'])
      }
      return files
    }, [patterns])
    assert.deepEqual(fingerprintFor(snapshot, patterns), fingerprintFor(all, patterns))
  }
})

it('keeps Git pathspec settings and bracketed filenames from changing the watch scope', async (t) => {
  const repo = makeRepo({ 'src/[abc].ts': '', 'src/a.ts': '', 'outside.ts': '' })
  const all = await snapshotWorkspace(repo.root)
  const modes = ['GIT_GLOB_PATHSPECS', 'GIT_NOGLOB_PATHSPECS', 'GIT_ICASE_PATHSPECS', 'GIT_LITERAL_PATHSPECS']
  const original = modes.map((mode) => process.env[mode])
  t.after(() => modes.forEach((mode, index) => {
    if (original[index] === undefined) delete process.env[mode]
    else process.env[mode] = original[index]
  }))
  for (const mode of modes) {
    process.env[mode] = '1'
    assert.deepEqual(await gitListFiles(repo.root, ['src/[abc].ts']), ['src/[abc].ts'])
    for (const pattern of ['src/**', 'SRC/**']) {
      const scoped = await snapshotWorkspace(repo.root, gitListFiles, [[pattern]])
      assert.deepEqual(fingerprintFor(scoped, [pattern]), fingerprintFor(all, [pattern]))
    }
    delete process.env[mode]
  }
})

it('treats children of a directory replaced by a file as deleted before and after staging', async () => {
  const repo = makeRepo({ 'module/index.ts': 'old' })
  const before = fingerprintFor(await snapshotWorkspace(repo.root), [])
  repo.remove('module/index.ts')
  await rmdir(join(repo.root, 'module'))
  repo.write('module', 'new')
  const dirty = fingerprintFor(await snapshotWorkspace(repo.root), [])
  assert.deepEqual(diffFingerprints(before.files, dirty.files), { added: ['module'], modified: [], removed: ['module/index.ts'] })
  repo.git('add', '-A')
  assert.deepEqual(fingerprintFor(await snapshotWorkspace(repo.root), []), dirty)
})

it('omits stale indexed children below a replacement directory link', async (t) => {
  const repo = makeRepo({ 'old/data.txt': 'before', 'other/data.txt': 'after' })
  repo.remove('old/data.txt')
  await rmdir(join(repo.root, 'old'))
  try {
    await symlink(join(repo.root, 'other'), join(repo.root, 'old'), process.platform === 'win32' ? 'junction' : 'dir')
  } catch (err) {
    if (process.platform !== 'win32' || (err as NodeJS.ErrnoException).code !== 'EPERM') throw err
    return t.skip('Windows policy prevents creating a directory link')
  }
  const all = await snapshotWorkspace(repo.root)
  assert.ok(all.has('other/data.txt'))
  assert.ok(!all.has('old/data.txt'))
  assert.deepEqual([...await snapshotWorkspace(repo.root, gitListFiles, [['old/data.txt']])], [])
})

it('round-trips and compares filenames that are also JavaScript object keys', async () => {
  const repo = makeRepo()
  for (const path of ['__proto__', 'constructor', 'toString']) repo.write(path, path)
  const fp = fingerprintFor(await snapshotWorkspace(repo.root), [])
  const saved = JSON.parse(JSON.stringify(fp.files))
  const paths = ['__proto__', 'constructor', 'toString']
  assert.deepEqual(Object.keys(saved).sort(), paths)
  assert.deepEqual(diffFingerprints({}, saved), { modified: [], added: paths, removed: [] })
  assert.deepEqual(diffFingerprints(saved, {}), { modified: [], added: [], removed: paths })
})

it('preserves literal backslashes in POSIX filenames', { skip: process.platform === 'win32' }, async () => {
  const repo = makeRepo({ 'a\\b': 'literal', 'a/b': 'nested' })
  const snapshot = await snapshotWorkspace(repo.root)
  assert.deepEqual([...snapshot.keys()], ['a/b', 'a\\b'])
  assert.notEqual(snapshot.get('a/b'), snapshot.get('a\\b'))
})

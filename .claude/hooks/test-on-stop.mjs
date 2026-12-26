// Claude Code Stop hook: run the tests when Claude finishes, and send it back to
// work if they fail. Set up in .claude/settings.json.
//
// It stays out of the way when the tests can't tell it anything new: when the
// code matches the main branch or the last version that passed, and when Claude
// stops again without changing anything since a failure (so it can't loop).
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const TEST = ['node_modules/vitest/vitest.mjs', 'run']
const NEEDS = 'node_modules/vitest/vitest.mjs'
const TEST_TIMEOUT_MS = 100_000
// Files that can't change a test result.
const IGNORED = file => file.endsWith('.md') || file.startsWith('.claude/') || file.startsWith('.github/')

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

const git = (...args) => {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 })
  return result.status === 0 ? result.stdout : null
}
const list = output => (output || '').split('\0').filter(file => file && !IGNORED(file))

/** Let Claude stop, and tell the user why the tests didn't run or didn't pass. */
function allow(message) {
  if (message) console.log(JSON.stringify({ systemMessage: message }))
  process.exit(0)
}

/** True when nothing the tests cover differs from the main branch, which GitHub already tests. */
function matchesMain() {
  const main = git('symbolic-ref', '--short', 'refs/remotes/origin/HEAD')?.trim() || 'origin/main'
  const changed = git('diff', '--name-only', '-z', main)
  if (changed === null) return false
  return !list(changed).length && !list(git('ls-files', '-z', '--others', '--exclude-standard')).length
}

/** One hash for the current contents of every file the tests could depend on. */
function fingerprint() {
  const hash = createHash('sha256')
  for (const file of [...new Set(list(git('ls-files', '-z', '--cached', '--others', '--exclude-standard')))].sort()) {
    const full = path.join(root, file)
    hash.update(`${file}\0`)
    try {
      hash.update(readFileSync(full))
    } catch {
      hash.update('missing')
    }
  }
  return hash.digest('hex')
}

/** The Node to test with: this one, unless .tool-versions names another major version. */
function findNode() {
  const file = path.join(root, '.tool-versions')
  const wanted = existsSync(file) && readFileSync(file, 'utf8').match(/^nodejs\s+(\d+)\.(\d+)\.(\d+)/m)
  if (!wanted || process.versions.node.split('.')[0] === wanted[1]) return process.execPath
  const windows = process.platform === 'win32'
  const versions = windows
    ? process.env.NVM_HOME || path.join(homedir(), 'AppData', 'Local', 'nvm')
    : path.join(process.env.NVM_DIR || path.join(homedir(), '.nvm'), 'versions', 'node')
  const installed = existsSync(versions) ? readdirSync(versions).filter(name => name.startsWith(`v${wanted[1]}.`)) : []
  const exact = `v${wanted.slice(1).join('.')}`
  const pick = installed.includes(exact) ? exact : installed.sort().pop()
  if (!pick) allow(`Tests did not run: they need Node ${wanted[1]}, and this is Node ${process.versions.node}.`)
  return windows ? path.join(versions, pick, 'node.exe') : path.join(versions, pick, 'bin', 'node')
}

const gitDir = git('rev-parse', '--absolute-git-dir')?.trim()
if (!gitDir || matchesMain()) allow()

const stateFile = path.join(gitDir, 'claude-test-on-stop.json')
let state = {}
try {
  state = JSON.parse(readFileSync(stateFile, 'utf8'))
} catch {
  // First run, or an unreadable file: test again.
}

const current = fingerprint()
if (state.passed === current) allow()
if (state.failed === current) allow('Tests are still failing. Claude stopped without changing the code since the last run.')

if (NEEDS && !existsSync(path.join(root, NEEDS))) allow('Tests did not run: packages are not installed. Run npm ci.')

const node = findNode()
const pathKey = Object.keys(process.env).find(key => key.toLowerCase() === 'path') || 'PATH'
const result = spawnSync(node, TEST, {
  cwd: root,
  encoding: 'utf8',
  timeout: TEST_TIMEOUT_MS,
  windowsHide: true,
  maxBuffer: 64 * 1024 * 1024,
  // The tests start "node" themselves, so it has to be the same version.
  env: { ...process.env, [pathKey]: path.dirname(node) + path.delimiter + (process.env[pathKey] || ''), NO_COLOR: '1' },
})
if (result.error) allow(`Tests did not finish: ${result.error.message}`)

const passed = result.status === 0
writeFileSync(stateFile, JSON.stringify(passed ? { passed: current } : { failed: current }))
if (passed) allow()

console.error(`The tests fail with the code as it is now. Fix the cause, and don't weaken a test or update a snapshot just to make it pass. If the failure is expected or needs the user's decision, stop and say so.\n\n${`${result.stdout}\n${result.stderr}`.trim().slice(-6000)}`)
process.exitCode = 2

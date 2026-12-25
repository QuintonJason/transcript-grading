// Update the score snapshot: `npm run test:update-scores`. A script because
// `NAME=value command` in package.json doesn't work in the Windows command prompt.
const { spawnSync } = require('child_process')
const path = require('path')

const vitest = path.join(path.dirname(require.resolve('vitest/package.json')), 'vitest.mjs')
const { status, error } = spawnSync(
  process.execPath,
  [vitest, 'run', 'src/lib/scorer/score-snapshot.test.ts'],
  { stdio: 'inherit', env: { ...process.env, UPDATE_SCORE_SNAPSHOT: '1' } }
)
if (error) console.error(error)
process.exit(status ?? 1)

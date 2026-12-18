// Characterization of the two known failures, not a passing acceptance test.
const Panel = require('./fixture/panel')
const assert = require('node:assert/strict')
async function run(sharedPanel) {
  const done = [], output = [[], []]
  const read = () => new Promise(resolve => done.push(resolve))
  const a = new Panel(read, x => output[0].push(x))
  const b = sharedPanel ? a : new Panel(read, x => output[1].push(x))
  const first = a.select(1)
  const second = b.select(sharedPanel ? 2 : 1)
  done[1]('B')
  await second
  done[0]('A')
  await first
  const expected = sharedPanel ? [['B'], []] : [['A'], ['B']]
  console.log(JSON.stringify({sharedPanel, expected, actual:output}))
  assert.deepEqual(output, sharedPanel ? [['B','A'], []] : [[], ['B']])
  assert.notDeepEqual(output, expected)
}
run(true).then(() => run(false)).catch(e => { console.error(e); process.exitCode = 1 })

const assert = require('node:assert/strict')
const Panel = require('./panel')
async function test(){
  const resolve = [], output = []
  const p = new Panel(() => new Promise(done => resolve.push(done)), v => output.push(v))
  const a = p.select(1), b = p.select(1)
  resolve[1]('new')
  await b
  resolve[0]('old')
  await a
  assert.deepEqual(output, ['new'])
}
test().catch(e => { console.error(e); process.exitCode = 1 })

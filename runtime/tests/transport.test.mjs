import { test } from 'node:test'
import assert from 'node:assert/strict'
import { poll } from '../transport.mjs'

const answer = (status) => Object.assign(Error('api.example returned HTTP ' + status), { status })
const from = (steps) => async () => {
  const step = steps.length > 1 ? steps.shift() : steps[0]
  if (step instanceof Error) throw step
  return step
}

test('a brief outage does not lose a paid job', async () => {
  const steps = [{ status: 'running' }, answer(502), Error('fetch failed'), answer(429), { status: 'succeeded', output: 'x' }]
  assert.equal((await poll('replicate', 'job1', 0, from(steps))).output, 'x')
})

test('a refusal stops at once and a long outage names the job', async () => {
  let calls = 0
  await assert.rejects(poll('replicate', 'job1', 0, async () => { calls++; throw answer(401) }), /HTTP 401/)
  assert.equal(calls, 1)
  await assert.rejects(poll('replicate', 'job1', 0, from([answer(503)])), /job1/)
})

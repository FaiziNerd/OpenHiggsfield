import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, rm, open, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { diagnose, formatReport, portBusy, providerKeys, redactor } from '../doctor.mjs'
import { catalog } from '../models.mjs'
import { keys } from '../providers.mjs'
import { zImage } from '../workflows/z-image.mjs'

async function folder(t) {
  const root = await mkdtemp(join(tmpdir(), 'studio-doctor-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const checkpoints = join(root, 'models', 'checkpoints')
  await mkdir(checkpoints, { recursive: true })
  return { root, checkpoints }
}
// Sparse files have the right length without using the space.
async function file(path, size) {
  await mkdir(join(path, '..'), { recursive: true })
  const handle = await open(path, 'w')
  await handle.truncate(size)
  await handle.close()
}
const models = (root, spec) => join(root, 'models', spec.folder, spec.name)
const offering = {
  '/system_stats': { system: { comfyui_version: '0.50.0' }, devices: [{ type: 'cuda', name: 'Test GPU', vram_total: 12 * 2 ** 30 }] },
  '/object_info/UNETLoader': { UNETLoader: { input: { required: { unet_name: [[zImage.files[0].name]] } } } },
  '/object_info/CLIPLoader': { CLIPLoader: { input: { required: { clip_name: [[zImage.files[1].name]], type: [['lumina2']] } } } },
  '/object_info/VAELoader': { VAELoader: { input: { required: { vae_name: [[zImage.files[2].name]] } } } },
}
const comfy = (routes) => async (url) => {
  const path = new URL(url).pathname
  if (path in routes) return Response.json(routes[path])
  // The other nodes of the graph are built into ComfyUI and have nothing to choose.
  if (path.startsWith('/object_info/'))
    return Response.json('/object_info/UNETLoader' in routes ? { [path.split('/').at(-1)]: {} } : {})
  return new Response('', { status: 404 })
}
const down = async () => { throw new TypeError('fetch failed') }
const computer = async () => ({ gpu: 'Test GPU', vramGB: 12, memoryGB: 32, diskGB: 100, unified: false })
const run = (checkpoints, options = {}) =>
  diagnose({ env: {}, fetcher: comfy(offering), checkpointDir: async () => checkpoints, hardware: computer, busy: async () => false, node: '24.0.0', ...options })
const find = (checks, title) => checks.find((c) => c.title === title)

test('a complete installation is reported as healthy', async (t) => {
  const { root, checkpoints } = await folder(t)
  for (const spec of zImage.files) await file(models(root, spec), spec.size)
  const checks = await run(checkpoints)
  assert.equal(find(checks, 'Z-Image').status, 'ok')
  assert.equal(find(checks, 'Graphics').status, 'ok')
  assert.match(formatReport(checks), /Nothing is broken/)
})

test('tells a damaged file, a stopped download and an unseen model apart', async (t) => {
  const { root, checkpoints } = await folder(t)
  const [unet, clip, vae] = zImage.files
  await file(models(root, unet), unet.size)
  await file(models(root, clip), clip.size)
  await file(join(root, 'models', vae.folder, '.' + vae.sha + '.partial'), 1000)
  assert.match(find(await run(checkpoints), 'Z-Image').next, /Retry download/)
  // ComfyUI lists a file by name even when it is damaged.
  await file(models(root, vae), 100)
  const damaged = find(await run(checkpoints), 'Z-Image')
  assert.equal(damaged.status, 'fail')
  assert.match(damaged.next, /Move the file/)
  await file(models(root, vae), vae.size)
  const unseen = find(await run(checkpoints, { fetcher: comfy({ '/system_stats': offering['/system_stats'] }) }), 'Z-Image')
  assert.match(unseen.detail, /does not offer/)
  await rm(models(root, vae))
  await rm(join(root, 'models', vae.folder, '.' + vae.sha + '.partial'))
  assert.match(find(await run(checkpoints), 'Z-Image').detail, /not in the model folder/)
})

test('reports a checkpoint download that stopped part way', async (t) => {
  const { checkpoints } = await folder(t)
  const model = catalog.find((m) => m.id === 'sd15')
  await file(join(checkpoints, '.' + model.sha + '.partial'), 5000)
  assert.match(find(await run(checkpoints), 'Checkpoint').next, /continues where it stopped/)
})

test('explains each way the connection can fail', async () => {
  const title = async (options) => find(await run(null, options), 'ComfyUI').detail
  assert.match(await title({ fetcher: down }), /Nothing is listening at http:\/\/127\.0\.0\.1:8188/)
  assert.match(await title({ fetcher: async () => new Response('<html>') }), /not ComfyUI/)
  assert.match(await title({ fetcher: comfy({ '/system_stats': { hello: 1 } }) }), /not ComfyUI/)
  assert.match(await title({ fetcher: async () => { throw new DOMException('slow', 'TimeoutError') } }), /did not answer/)
  let asked = false
  const remote = await title({ env: { COMFYUI_URL: 'http://10.0.0.5:8188' }, fetcher: async () => { asked = true } })
  assert.match(remote, /local HTTP address/)
  assert.equal(asked, false, 'an address the studio refuses is never contacted')
})

test('flags a processor-only ComfyUI and lists leftover downloads', async (t) => {
  const { checkpoints } = await folder(t)
  await writeFile(join(checkpoints, '.0f8fad5b-d9cb-469f-a165-70867728950e.part'), 'x')
  const checks = await run(checkpoints, { fetcher: comfy({ '/system_stats': { devices: [{ type: 'cpu' }] } }), node: '20.1.0' })
  assert.equal(find(checks, 'Graphics').status, 'warn')
  assert.equal(find(checks, 'Node.js').status, 'warn')
  assert.match(find(checks, 'Unfinished downloads').detail, /1 leftover file/)
})

test('never prints keys, the home folder or an account name', async () => {
  const env = { FAL_KEY: 'fal-secret-123456', HF_TOKEN: 'hf_abcdefgh', COMFYUI_DIR: '/home/casey/Comfy' }
  const checks = await run(null, { env })
  assert.equal(find(checks, 'Provider keys').detail, 'set for fal')
  assert.doesNotMatch(formatReport(checks, redactor({ env, home: '/home/casey', user: 'casey' })), /secret|hf_abc|casey/)
  const clean = redactor({ env, home: 'C:\\Users\\Casey Smith', user: 'Casey Smith' })
  assert.equal(clean('C:\\Users\\Casey Smith\\ComfyUI'), '~\\ComfyUI')
  assert.equal(clean('c:/users/casey smith/x and /Users/dana/y'), '~/x and /Users/[user]/y')
  assert.equal(clean('http://me:pw@127.0.0.1:8188 key fal-secret-123456'), 'http://127.0.0.1:8188 key [hidden]')
  assert.deepEqual(providerKeys, keys)
})

test('notices a busy port', async (t) => {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  assert.equal(await portBusy(server.address().port), true)
})

test('the command still reports when a setting would stop the studio from starting', async () => {
  const script = fileURLToPath(new URL('../launch.mjs', import.meta.url))
  const env = { ...process.env, COMFYUI_URL: 'http://192.0.2.1:8188', FAL_KEY: 'fal-secret-123456' }
  const result = await promisify(execFile)(process.execPath, [script, '--doctor'], { env }).catch((error) => error)
  assert.equal(result.code, 1)
  assert.match(result.stdout, /COMFYUI_URL must be a local HTTP address/)
  assert.doesNotMatch(result.stdout + result.stderr, /secret|at file:/)
})

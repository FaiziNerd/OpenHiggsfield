// A read-only setup report that is safe to paste into an issue. It starts nothing,
// downloads nothing, sends nothing outside this computer and never prints a key.
import { lstat, readdir, stat } from 'node:fs/promises'
import { createServer } from 'node:net'
import { homedir, totalmem, userInfo } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { hardware as detectHardware } from './adapters/hardware.mjs'
import { catalog, checkpointDir as findCheckpoints } from './models.mjs'
import { zImage, zImageAvailable } from './workflows/z-image.mjs'
import wan from './workflows/wan.files.json' with { type: 'json' }
import compactWan from './workflows/wan-compact.files.json' with { type: 'json' }

// Nothing here may import transport.mjs: it refuses to load with the very settings this report explains.
// A test keeps these names equal to the providers the runner knows.
export const providerKeys = { fal: 'FAL_KEY', replicate: 'REPLICATE_API_TOKEN', imagineart: 'IMAGINEART_API_KEY' }
const GiB = 2 ** 30
const gb = (bytes) => (bytes / 1e9).toFixed(1) + ' GB'
const loopback = ['localhost', '127.0.0.1', '[::1]']

/** Home folders, account names and key values do not belong in a public report. */
export function redactor({ home = homedir(), user, env = process.env } = {}) {
  const secrets = Object.entries(env)
    .filter(([name, value]) => /KEY|TOKEN|SECRET|PASSWORD/i.test(name) && value?.length >= 6)
    .map(([, value]) => value)
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return (text) => {
    let clean = String(text)
    for (const secret of secrets) clean = clean.replaceAll(secret, '[hidden]')
    for (const path of new Set([home, home?.replaceAll('\\', '/')]))
      if (path?.length > 1) clean = clean.replace(new RegExp(escape(path), 'gi'), '~')
    // Another account's folder, or a second drive, can still name a person.
    clean = clean.replace(/((?:[\\/])(?:Users|home)[\\/])[^\\/\s"']+/gi, '$1[user]')
    if (user?.length > 2) clean = clean.replace(new RegExp('\\b' + escape(user) + '\\b', 'gi'), '[user]')
    return clean.replace(/(https?:\/\/)[^/\s@]+@/gi, '$1')
  }
}

async function getJson(fetcher, url) {
  const res = await fetcher(url, { signal: AbortSignal.timeout(3500), redirect: 'error' })
  if (!res.ok) throw Object.assign(Error('HTTP ' + res.status), { status: res.status })
  return res.json()
}

/** ComfyUI address, whether it answers, and what it says about itself. */
async function comfy(env, fetcher) {
  let url
  try {
    url = new URL(env.COMFYUI_URL || 'http://127.0.0.1:8188')
  } catch {
    return { problem: 'COMFYUI_URL is not an address.', next: 'Use a value such as http://127.0.0.1:8188.' }
  }
  if (!loopback.includes(url.hostname) || url.protocol !== 'http:')
    return {
      problem: 'COMFYUI_URL must be a local HTTP address. The studio will not start with this value.',
      next: 'Unset it, or point it at ComfyUI on this computer.',
    }
  try {
    const stats = await getJson(fetcher, url.origin + '/system_stats')
    if (!Array.isArray(stats.devices)) throw Object.assign(Error('shape'), { status: 200 })
    return { origin: url.origin, stats }
  } catch (error) {
    if (error.status || error instanceof SyntaxError)
      return {
        origin: url.origin,
        problem: `Something answers at ${url.origin}, but it is not ComfyUI.`,
        next: 'Set COMFYUI_URL to the port ComfyUI prints when it starts.',
      }
    const slow = error.name === 'TimeoutError' || error.name === 'AbortError'
    return {
      origin: url.origin,
      problem: slow
        ? `${url.origin} did not answer within 3.5 seconds.`
        : `Nothing is listening at ${url.origin}.`,
      next: slow
        ? 'Wait for ComfyUI to finish loading, then run this check again.'
        : 'Open ComfyUI and finish its first-run setup. If it uses another port, set COMFYUI_URL.',
    }
  }
}

/** present, partial (an interrupted download), different (wrong size) or missing. Contents are not hashed. */
async function modelFile(folder, spec) {
  const size = (path) => lstat(path).then((s) => (s.isFile() || s.isSymbolicLink() ? s : null), () => null)
  let found = await size(join(folder, spec.name))
  if (found?.isSymbolicLink()) found = await stat(join(folder, spec.name)).catch(() => null)
  if (found) return { state: found.size === spec.size ? 'present' : 'different', bytes: found.size }
  const partial = spec.sha && (await size(join(folder, '.' + spec.sha + '.partial')))
  return partial ? { state: 'partial', bytes: partial.size } : { state: 'missing', bytes: 0 }
}

async function packReport(models, pack) {
  const files = await Promise.all(
    pack.files.map(async (spec) => ({ spec, ...(await modelFile(join(models, spec.folder), spec)) })),
  )
  return { files, complete: files.every((f) => f.state === 'present') }
}

const describe = ({ spec, state, bytes }) =>
  `models/${spec.folder}/${spec.name}: ` +
  {
    present: 'present',
    missing: 'missing, ' + gb(spec.size),
    partial: `download stopped at ${gb(bytes)} of ${gb(spec.size)}`,
    different: `${gb(bytes)} where ${gb(spec.size)} was expected`,
  }[state]

export function portBusy(port) {
  return new Promise((resolve) => {
    const probe = createServer()
      .once('error', (error) => resolve(error.code === 'EADDRINUSE'))
      .once('listening', () => probe.close(() => resolve(false)))
      .listen(port, '127.0.0.1')
  })
}

export async function diagnose({
  env = process.env,
  fetcher = fetch,
  checkpointDir = findCheckpoints,
  hardware = detectHardware,
  busy = portBusy,
  node = process.versions.node,
  platform = process.platform,
  arch = process.arch,
} = {}) {
  const checks = []
  const add = (status, title, detail, next) => checks.push({ status, title, detail, ...(next && { next }) })

  const [major, minor] = node.split('.').map(Number)
  if (major > 22 || (major === 22 && minor >= 23)) add('ok', 'Node.js', node)
  else add('warn', 'Node.js', node + ' is older than 22.23.', 'Update Node.js, or use the downloaded studio.')

  const server = await comfy(env, fetcher)
  const checkpoints = await checkpointDir()
  const hw = await hardware(server.stats?.devices, checkpoints)
  add('info', 'Computer', `${platform} ${arch}, ${Math.round(totalmem() / GiB)} GB memory`)

  if (server.problem) add('fail', 'ComfyUI', server.problem, server.next)
  else {
    const system = server.stats.system ?? {}
    const version = [
      system.comfyui_version && 'version ' + system.comfyui_version,
      system.python_version && 'Python ' + String(system.python_version).split(' ')[0],
      system.pytorch_version && 'PyTorch ' + system.pytorch_version,
    ].filter(Boolean)
    add('ok', 'ComfyUI', [`running at ${server.origin}`, ...version].join(', '))
  }

  const device = server.stats?.devices?.[0]
  if (device?.type === 'cpu')
    add(
      'warn',
      'Graphics',
      'ComfyUI is running on the processor, so a picture can take many minutes.',
      'Install the GPU build of ComfyUI or PyTorch for your card, then restart it.',
    )
  else if (hw.vramGB > 0 || hw.unified)
    add('ok', 'Graphics', hw.unified ? `${hw.gpu}, ${hw.memoryGB} GB shared` : `${hw.gpu}, ${hw.vramGB} GB`)
  else add('warn', 'Graphics', 'No supported GPU was detected.', 'Try a browser tool or an online provider.')

  const models = checkpoints && join(checkpoints, '..')
  if (!models)
    add(
      'fail',
      'Model folder',
      env.COMFYUI_DIR
        ? 'COMFYUI_DIR has no models/checkpoints folder inside it.'
        : 'No ComfyUI models folder was found, so the studio cannot download models.',
      'Set COMFYUI_DIR to the ComfyUI folder that contains models/checkpoints.',
    )
  else add('ok', 'Model folder', models)

  const enough = hw.unified
    ? hw.memoryGB >= zImage.minUnified
    : hw.memoryGB >= zImage.minRAM && hw.vramGB >= zImage.minVRAM
  if (!enough)
    add(
      'warn',
      'Memory for Z-Image',
      `The automatic picture model expects ${zImage.minVRAM} GB of GPU memory with ${zImage.minRAM} GB of system memory, or ${zImage.minUnified} GB shared.`,
      'Choose a smaller checkpoint, a browser tool or a provider.',
    )

  if (models) {
    const picture = await packReport(models, zImage)
    let seen = false
    if (server.stats)
      seen = await zImageAvailable(async (name) =>
        getJson(fetcher, server.origin + '/object_info/' + name),
      ).catch(() => false)
    const wrong = picture.files.filter((f) => f.state === 'different' || f.state === 'partial')
    // A wrong size comes first: ComfyUI lists a file by name even when it is damaged.
    if (wrong.length)
      add(
        'fail',
        'Z-Image',
        wrong.map(describe).join('; '),
        wrong.some((f) => f.state === 'different')
          ? 'Move the file with the wrong size out of the folder, then download the model again.'
          : 'Choose Retry download in the studio. It continues where it stopped.',
      )
    else if (picture.complete && server.stats && !seen)
      add(
        'fail',
        'Z-Image',
        'All three files are on disk, but the running ComfyUI does not offer the model.',
        'Restart ComfyUI. If it still does not, it is using another folder or is too old for this model.',
      )
    else if (picture.complete) add('ok', 'Z-Image', 'installed')
    else if (seen)
      add(
        'warn',
        'Z-Image',
        'ComfyUI offers the model, but the files are not in the model folder above.',
        'If you have two ComfyUI folders, set COMFYUI_DIR to the one that is running.',
      )
    else
      add(
        'info',
        'Z-Image',
        'not installed. ' + picture.files.map(describe).join('; '),
        'Download it from GPU in the studio if you want local pictures.',
      )

    for (const [name, pack] of [['Video pack', wan], ['Compact video pack', compactWan]]) {
      const report = await packReport(models, pack)
      if (report.complete) add('ok', name, 'installed')
      else if (report.files.some((f) => f.state === 'partial' || f.state === 'different'))
        add('warn', name, report.files.filter((f) => f.state !== 'present').map(describe).join('; '))
    }

    const found = []
    for (const model of catalog.filter((m) => !m.files)) {
      const file = await modelFile(checkpoints, model)
      if (file.state === 'present') found.push(model.name)
      else if (file.state === 'partial')
        add('warn', 'Checkpoint', `${model.name}: download stopped at ${gb(file.bytes)} of ${gb(model.size)}`,
          'Start the download again in the studio. It continues where it stopped.')
      else if (file.state === 'different')
        add('warn', 'Checkpoint', `${model.name}: ${gb(file.bytes)} where ${gb(model.size)} was expected`,
          'It may be an incomplete copy. Move it aside and download it again.')
    }
    const other = (await readdir(checkpoints).catch(() => [])).filter((n) => /\.safetensors$/i.test(n))
    add('info', 'Checkpoints', `${other.length} in models/checkpoints` + (found.length ? ', including ' + found.join(', ') : ''))

    const leftovers = (await readdir(checkpoints).catch(() => [])).filter((n) => /^\.[0-9a-f-]{36}\.part$/.test(n))
    if (leftovers.length)
      add(
        'warn',
        'Unfinished downloads',
        `${leftovers.length} leftover ${leftovers.length === 1 ? 'file' : 'files'} in models/checkpoints.`,
        'With the studio closed, delete the files ending in .part to free the space.',
      )

    if (hw.diskGB !== null) {
      const needed = Math.ceil(zImage.size / 1e9) + 1
      if (picture.complete || hw.diskGB >= needed) add('ok', 'Disk space', hw.diskGB + ' GB free')
      else add('warn', 'Disk space', `${hw.diskGB} GB free. Z-Image needs ${needed} GB.`, 'Free some space on this drive.')
    }
  }

  for (const [port, name] of [[4934, 'Studio launcher'], [8789, 'Paired runner']])
    if (await busy(port))
      add('info', name, `port ${port} is in use. This is expected if it is open; otherwise close what is using it.`)

  const configured = Object.entries(providerKeys).filter(([, variable]) => env[variable]).map(([id]) => id)
  add('info', 'Provider keys', configured.length ? 'set for ' + configured.join(', ') : 'none set in this terminal')
  return checks
}

export function formatReport(checks, clean = redactor()) {
  const marks = { ok: 'ok  ', info: 'info', warn: 'WARN', fail: 'FAIL' }
  const problems = checks.filter((c) => c.status === 'fail').length
  return [
    'OpenHiggsfield setup check',
    '',
    ...checks.map((c) => clean(`[${marks[c.status]}] ${c.title}: ${c.detail}` + (c.next ? `\n       Next: ${c.next}` : ''))),
    '',
    problems ? `${problems} ${problems === 1 ? 'problem' : 'problems'} to fix, marked FAIL.` : 'Nothing is broken.',
    'Home folders appear as ~ and key values are never included. Read it once before sharing.',
    '',
  ].join('\n')
}

/** Finds ComfyUI the same way the launcher does, then reports. */
export async function runDoctor(log = console.log) {
  const { discover } = await import('./launch.mjs')
  const { desktopService } = await import('./desktop.mjs')
  const desktop = await desktopService({ hasManual: !!process.env.COMFYUI_DIR })
  const valid = (() => {
    try {
      const url = new URL(process.env.COMFYUI_URL || 'http://127.0.0.1:8188')
      return url.protocol === 'http:' && loopback.includes(url.hostname)
    } catch {
      return false
    }
  })()
  // Never probe an address the studio itself would refuse to use.
  if (valid) await discover(desktop.preferred)
  const checks = await diagnose()
  let user
  try {
    user = userInfo().username
  } catch {
    /* Some containers have no account entry. */
  }
  log(formatReport(checks, redactor({ user })))
  return checks.some((c) => c.status === 'fail') ? 1 : 0
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  process.exitCode = await runDoctor()

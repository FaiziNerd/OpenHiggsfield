import lockfile from 'proper-lockfile'
import { createReadStream } from 'node:fs'
import { mkdir, lstat, open, link, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { pipeline } from 'node:stream/promises'

export function stepError(step, message, file, cause) {
  const error = new Error(message, cause ? { cause } : undefined)
  error.step = step
  if (file) error.file = file
  if (cause?.code) error.code = cause.code
  return error
}

async function inspect(path, file) {
  try {
    const entry = await lstat(path)
    if (!entry.isFile() || entry.nlink !== 1)
      throw stepError('existing-file', 'Choose a regular model file in your model folder.', file)
    return entry
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function verify(path, expected) {
  const info = await inspect(path, expected.name)
  if (!info || info.size !== expected.size) return false
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex') === expected.sha
}

// One download at a time for a model, across every studio that shares the folder.
export async function locked(path, busy, work) {
  let release
  try {
    release = await lockfile.lock(dirname(path), { lockfilePath: path, stale: 120000, update: 10000 })
  } catch (error) {
    if (error.code === 'ELOCKED') throw stepError('lock', busy)
    throw stepError('lock', 'Could not lock the model folder for installation.', undefined, error)
  }
  try {
    return await work()
  } finally {
    await release()
  }
}

// Download into a private partial file named after the expected hash, so a later attempt continues it,
// and publish it only once the size and SHA-256 match. A hard link never replaces an existing file.
export async function fetchVerified(dir, spec, source, progress) {
  const temp = join(dir, '.' + spec.sha + '.partial')
  let bytes = (await inspect(temp, spec.name))?.size ?? 0
  if (bytes > spec.size) {
    await rm(temp)
    bytes = 0
  }
  progress(bytes)
  if (bytes < spec.size) {
    let oversized = false
    try {
      const stream = await source(spec, bytes)
      // A transfer can fail before the first byte and leave an empty partial file.
      const file = await open(temp, 'a', 0o600)
      await pipeline(
        stream,
        async function* (chunks) {
          for await (const chunk of chunks) {
            bytes += chunk.length
            if (bytes > spec.size) {
              oversized = true
              throw stepError('download', 'The download was larger than expected. Please retry.', spec.name)
            }
            progress(bytes)
            yield chunk
          }
        },
        file.createWriteStream(),
      )
    } catch (error) {
      if (oversized) await rm(temp, { force: true })
      if (error?.step) throw error
      if (error?.code === 'ENOSPC')
        throw stepError('disk-space', 'Free disk space and try the download again.', spec.name, error)
      const message = error?.message && !/[/\\]/.test(error.message) ? error.message : 'The download stopped. Select Download again to resume.'
      throw stepError('download', message, spec.name, error)
    }
  }
  if (bytes < spec.size)
    throw stepError('download', 'The download stopped. Select Download again to resume.', spec.name)
  if (!(await verify(temp, spec))) {
    await rm(temp, { force: true })
    throw stepError('verify', 'The download failed verification. Please retry.', spec.name)
  }
  try {
    await link(temp, join(dir, spec.name))
    await rm(temp)
  } catch (error) {
    if (error?.code === 'ENOSPC')
      throw stepError('disk-space', 'Free disk space and try the download again.', spec.name, error)
    throw stepError('publish', 'Could not save the verified model file. Check folder permissions and retry.', spec.name, error)
  }
}

// Publish one verified component at a time. A following attempt can keep prior components
// and resume an interrupted network transfer from a private partial file.
export async function installPack(model, checkpointDirectory, report, source) {
  const base = join(checkpointDirectory, '..')
  await locked(
    join(base, '.studio-' + model.id + '.lock'),
    'Another studio is installing this model. Check again after it finishes.',
    async () => {
      let completed = 0
      for (const spec of model.files) {
        const dir = join(base, spec.folder)
        await mkdir(dir, { recursive: true })
        const final = join(dir, spec.name)
        const progress = (bytes) => report(Math.min(99, Math.floor(((completed + bytes) * 100) / model.size)))
        if (await inspect(final, spec.name)) {
          if (!(await verify(final, spec)))
            throw stepError('existing-file', 'A model file has a different version. Move it aside in ComfyUI before trying again.', spec.name)
        } else {
          const pinned = { ...spec, repo: spec.repo ?? model.repo, revision: spec.revision ?? model.revision }
          await fetchVerified(dir, pinned, source, progress)
        }
        completed += spec.size
        progress(0)
      }
      report(100)
    },
  )
}

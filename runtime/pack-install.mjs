import lockfile from 'proper-lockfile'
import { createReadStream } from 'node:fs'
import { mkdir, lstat, open, link, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { pipeline } from 'node:stream/promises'

function stepError(step, message, file, cause) {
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

// Publish one verified component at a time. A following attempt can keep prior components
// and resume an interrupted network transfer from a private partial file.
export async function installPack(model, checkpointDirectory, report, source) {
  const base = join(checkpointDirectory, '..')
  let release
  try {
    release = await lockfile.lock(base, {
      lockfilePath: join(base, '.studio-' + model.id + '.lock'),
      stale: 120000,
      update: 10000,
    })
  } catch (error) {
    if (error.code === 'ELOCKED')
      throw stepError('lock', 'Another studio is installing this model. Check again after it finishes.')
    throw stepError('lock', 'Could not lock the model folder for installation.', undefined, error)
  }
  let completed = 0
  try {
    for (const spec of model.files) {
      const dir = join(base, spec.folder)
      await mkdir(dir, { recursive: true })
      const final = join(dir, spec.name)
      const temp = join(dir, '.' + spec.sha + '.partial')
      const progress = (bytes) => report(Math.min(99, Math.floor(((completed + bytes) * 100) / model.size)))
      if (await inspect(final, spec.name)) {
        if (!(await verify(final, spec)))
          throw stepError(
            'existing-file',
            'A model file has a different version. Move it aside in ComfyUI before trying again.',
            spec.name,
          )
      } else {
        let bytes = (await inspect(temp, spec.name))?.size ?? 0
        if (bytes > spec.size) {
          await rm(temp)
          bytes = 0
        }
        progress(bytes)
        if (bytes < spec.size) {
          let stream
          try {
            stream = await source(
              { ...spec, repo: spec.repo ?? model.repo, revision: spec.revision ?? model.revision },
              bytes,
            )
          } catch (error) {
            throw stepError(
              error?.code === 'ENOSPC' ? 'disk-space' : 'download',
              error?.code === 'ENOSPC'
                ? 'Free disk space and try the download again.'
                : 'The download stopped. Select Download again to resume.',
              spec.name,
              error,
            )
          }
          // Appending also works for a file that is missing, or empty after a download dropped at once.
          const file = await open(temp, 'a', 0o600)
          try {
            await pipeline(
              stream,
              async function* (chunks) {
                for await (const chunk of chunks) {
                  bytes += chunk.length
                  if (bytes > spec.size)
                    throw stepError('download', 'The download was larger than expected. Please retry.', spec.name)
                  progress(bytes)
                  yield chunk
                }
              },
              file.createWriteStream(),
            )
          } catch (error) {
            if (error?.step) throw error
            const isNoSpace = error?.code === 'ENOSPC'
            throw stepError(
              isNoSpace ? 'disk-space' : 'download',
              isNoSpace
                ? 'Free disk space and try the download again.'
                : error?.message || 'The download stopped. Select Download again to resume.',
              spec.name,
              error,
            )
          }
        }
        if (bytes < spec.size)
          throw stepError('download', 'The download stopped. Select Download again to resume.', spec.name)
        if (!(await verify(temp, spec))) {
          await rm(temp, { force: true })
          throw stepError('verify', 'The download failed verification. Please retry.', spec.name)
        }
        try {
          await link(temp, final)
          await rm(temp)
        } catch (error) {
          throw stepError(
            error?.code === 'ENOSPC' ? 'disk-space' : 'publish',
            error?.code === 'ENOSPC'
              ? 'Free disk space and try the download again.'
              : 'Could not save the verified model file. Check folder permissions and retry.',
            spec.name,
            error,
          )
        }
      }
      completed += spec.size
      progress(0)
    }
    report(100)
  } finally {
    await release()
  }
}

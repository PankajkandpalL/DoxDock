import { zipFiles } from './zip.js'

/**
 * Ensures unique output filenames for files bundled in a .zip archive.
 */
export function deduplicateFilename(filename, usedNames) {
  if (!usedNames.has(filename)) {
    usedNames.add(filename)
    return filename
  }
  const dotIdx = filename.lastIndexOf('.')
  const base = dotIdx !== -1 ? filename.substring(0, dotIdx) : filename
  const ext = dotIdx !== -1 ? filename.substring(dotIdx) : ''
  let counter = 1
  let candidate = `${base} (${counter})${ext}`
  while (usedNames.has(candidate)) {
    counter++
    candidate = `${base} (${counter})${ext}`
  }
  usedNames.add(candidate)
  return candidate
}

/**
 * Runs a single-item processor across a batch of files sequentially.
 *
 * @param {File[]} files - Array of image files to process.
 * @param {Function} processSingle - Function(file, onProgress) => Promise<{ blob, name, ... }>
 * @param {Function} onProgress - Callback(value 0..1, message)
 * @returns {Promise<{ isZip: boolean, blob: Blob, filename: string, items: Array, errors: Array }>}
 */
export async function processBatch(files, processSingle, onProgress) {
  if (!files || !files.length) {
    throw new Error('No files provided for processing.')
  }

  const items = []
  const errors = []
  const usedNames = new Set()
  const total = files.length

  for (let i = 0; i < total; i++) {
    const file = files[i]
    const stepRatio = 1 / total
    const baseProgress = i * stepRatio

    onProgress?.(
      baseProgress,
      `Processing ${i + 1} of ${total}: ${file.name}`
    )

    try {
      const result = await processSingle(file, (pVal, pMsg) => {
        const subProgress = baseProgress + (pVal || 0) * stepRatio
        onProgress?.(subProgress, pMsg || `Processing ${i + 1} of ${total}: ${file.name}`)
      })

      const filename = deduplicateFilename(result.name || file.name, usedNames)
      items.push({
        file,
        filename,
        blob: result.blob,
        originalSize: file.size,
        newSize: result.blob.size,
        result,
      })
    } catch (err) {
      console.error(`Error processing file ${file.name}:`, err)
      errors.push({ file, error: err?.message || String(err) })
    }

    // Yield main thread to allow React UI rendering
    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  if (!items.length) {
    const firstErr = errors[0]?.error || 'Failed to process selected images.'
    throw new Error(`Batch processing failed: ${firstErr}`)
  }

  onProgress?.(0.95, 'Preparing final package…')

  if (items.length === 1 && errors.length === 0) {
    const single = items[0]
    return {
      isZip: false,
      blob: single.blob,
      filename: single.filename,
      items,
      errors,
    }
  }

  const zipEntries = items.map((item) => ({
    filename: item.filename,
    blob: item.blob,
  }))

  const zipBlob = await zipFiles(zipEntries)

  return {
    isZip: true,
    blob: zipBlob,
    filename: 'doxdock-images.zip',
    items,
    errors,
  }
}

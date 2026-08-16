import { useState } from 'react'
import Dropzone from '../../components/Dropzone.jsx'
import FileList from '../../components/FileList.jsx'
import Progress from '../../components/Progress.jsx'
import Note from '../../components/Note.jsx'
import Icon from '../../components/Icon.jsx'
import ImageResult from '../../components/ImageResult.jsx'
import DownloadButton from '../../components/DownloadButton.jsx'
import { useJob } from '../../hooks/useJob.js'
import { formatBytes } from '../../lib/format.js'
import { processBatch } from '../../lib/batch.js'
import { convertImage } from './helpers.js'

export default function ConvertImage() {
  const [files, setFiles] = useState([])
  const [format, setFormat] = useState('png')
  const [quality, setQuality] = useState(0.9)
  const { running, progress, error, result, run, reset } = useJob()

  const pick = (newFiles) => {
    setFiles((prev) => [...prev, ...newFiles])
    reset()
  }

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
    reset()
  }

  const moveFile = (from, to) => {
    setFiles((prev) => {
      const next = [...prev]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
    reset()
  }

  const clearAll = () => {
    setFiles([])
    reset()
  }

  const go = () =>
    run((p) =>
      processBatch(
        files,
        (file, onSubProgress) =>
          convertImage(file, { format, quality: Number(quality) }, onSubProgress),
        p,
      ),
    )

  return (
    <div className="space-y-6">
      <Dropzone
        onFiles={pick}
        accept="image/*"
        multiple={true}
        label="Drop images here or click to browse"
        hint="JPEG, PNG, or WebP (multiple files supported)"
        icon="image"
      />

      {files.length > 0 && (
        <>
          <FileList
            files={files}
            onRemove={removeFile}
            onMove={files.length > 1 ? moveFile : undefined}
            onClear={clearAll}
            icon="image"
          />

          <div className="card p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="field-label">Convert to</span>
                <select className="field-input" value={format} onChange={(e) => setFormat(e.target.value)}>
                  <option value="png">PNG</option>
                  <option value="jpeg">JPEG</option>
                  <option value="webp">WebP</option>
                </select>
              </label>
              {format !== 'png' && (
                <label className="space-y-1">
                  <span className="field-label">Quality: {Math.round(quality * 100)}%</span>
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={quality}
                    onChange={(e) => setQuality(e.target.value)}
                    className="w-full accent-brand-600"
                  />
                </label>
              )}
            </div>
          </div>

          <button type="button" className="btn-primary" onClick={go} disabled={running}>
            <Icon name="convert" className="h-4 w-4" />
            Convert {files.length > 1 ? `(${files.length} images)` : ''}
          </button>
        </>
      )}

      {running && progress && <Progress value={progress.value} message={progress.message} />}
      {error && <Note type="error" title="Conversion failed">{error}</Note>}

      {result && !running && (
        <div className="space-y-4">
          {result.errors && result.errors.length > 0 && (
            <Note type="warning" title="Partial Completion">
              Processed {result.items.length} of {files.length} images successfully.{' '}
              {result.errors.length} image(s) failed.
            </Note>
          )}

          {result.isZip ? (
            <div className="card space-y-4 p-4 text-center">
              <p className="font-medium text-slate-800 dark:text-slate-100">
                Batch conversion complete! ({result.items.length} files)
              </p>
              <DownloadButton blob={result.blob} filename={result.filename} label="Download All (.zip)" />
              <div className="mt-4 space-y-2 text-left">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Individual files
                </p>
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {result.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-800"
                    >
                      <span className="truncate max-w-xs font-medium">{item.filename}</span>
                      <span className="text-slate-400">
                        {formatBytes(item.originalSize)} → {formatBytes(item.newSize)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <ImageResult result={result.items[0].result} />
          )}
        </div>
      )}
    </div>
  )
}

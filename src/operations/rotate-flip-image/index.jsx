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
import { rotateFlipImage } from './helpers.js'

export default function RotateFlipImage() {
  const [files, setFiles] = useState([])
  const [rotate, setRotate] = useState(0)
  const [flipH, setFlipH] = useState(false)
  const [flipV, setFlipV] = useState(false)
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
          rotateFlipImage(file, { rotate: Number(rotate), flipH, flipV }, onSubProgress),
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

          <div className="card space-y-4 p-4">
            <label className="block space-y-1">
              <span className="field-label">Rotate</span>
              <div className="flex flex-wrap gap-2">
                {[0, 90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setRotate(deg)}
                    className={Number(rotate) === deg ? 'btn-primary' : 'btn-secondary'}
                  >
                    {deg === 0 ? 'None' : `${deg}°`}
                  </button>
                ))}
              </div>
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={flipH}
                  onChange={(e) => setFlipH(e.target.checked)}
                />
                Flip horizontal
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={flipV}
                  onChange={(e) => setFlipV(e.target.checked)}
                />
                Flip vertical
              </label>
            </div>
          </div>

          <button type="button" className="btn-primary" onClick={go} disabled={running}>
            <Icon name="flip" className="h-4 w-4" />
            Apply {files.length > 1 ? `(${files.length} images)` : ''}
          </button>
        </>
      )}

      {running && progress && <Progress value={progress.value} message={progress.message} />}
      {error && <Note type="error" title="Transform failed">{error}</Note>}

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
                Transform complete! ({result.items.length} files)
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

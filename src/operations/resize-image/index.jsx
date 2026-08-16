import { useState, useEffect } from 'react'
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
import { decode, dimsOf } from '../../lib/imageCanvas.js'
import { resizeImage } from './helpers.js'

export default function ResizeImage() {
  const [files, setFiles] = useState([])
  const [srcDims, setSrcDims] = useState(null)
  const [mode, setMode] = useState('dimensions')
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [percent, setPercent] = useState(50)
  const [keepAspect, setKeepAspect] = useState(true)
  const [format, setFormat] = useState('keep')
  const { running, progress, error, result, run, reset } = useJob()

  const pick = async (newFiles) => {
    setFiles((prev) => [...prev, ...newFiles])
    reset()

    if (newFiles.length > 0 && !srcDims) {
      try {
        const bmp = await decode(newFiles[0])
        const d = dimsOf(bmp)
        setSrcDims(d)
        setWidth(String(d.width))
        setHeight(String(d.height))
        bmp.close?.()
      } catch {
        /* ignore, error surfaces on run */
      }
    }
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
    setSrcDims(null)
    reset()
  }

  // keep height in sync with width when aspect locked
  useEffect(() => {
    if (mode === 'dimensions' && keepAspect && srcDims && width) {
      setHeight(String(Math.round((srcDims.height / srcDims.width) * Number(width))))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, keepAspect])

  const go = () =>
    run((p) =>
      processBatch(
        files,
        (file, onSubProgress) =>
          resizeImage(
            file,
            { mode, width, height, percent: Number(percent), keepAspect, format },
            onSubProgress,
          ),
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
              <span className="field-label">Resize by</span>
              <select className="field-input" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="dimensions">Pixel dimensions</option>
                <option value="percent">Percentage</option>
              </select>
            </label>

            {mode === 'dimensions' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="field-label">Width (px)</span>
                  <input
                    type="number"
                    min="1"
                    className="field-input"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="field-label">Height (px)</span>
                  <input
                    type="number"
                    min="1"
                    className="field-input"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    disabled={keepAspect}
                  />
                </label>
              </div>
            ) : (
              <label className="space-y-1">
                <span className="field-label">Scale: {percent}%</span>
                <input
                  type="range"
                  min="5"
                  max="200"
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                  className="w-full accent-brand-600"
                />
              </label>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={keepAspect}
                  onChange={(e) => setKeepAspect(e.target.checked)}
                />
                Keep aspect ratio
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-slate-500">Format</span>
                <select
                  className="field-input py-1"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  <option value="keep">Keep</option>
                  <option value="jpeg">JPEG</option>
                  <option value="png">PNG</option>
                  <option value="webp">WebP</option>
                </select>
              </label>
            </div>
          </div>

          <button type="button" className="btn-primary" onClick={go} disabled={running}>
            <Icon name="resize" className="h-4 w-4" />
            Resize {files.length > 1 ? `(${files.length} images)` : ''}
          </button>
        </>
      )}

      {running && progress && <Progress value={progress.value} message={progress.message} />}
      {error && <Note type="error" title="Resize failed">{error}</Note>}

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
                Batch resize complete! ({result.items.length} files)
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

"use client";
import { useRef, useState } from 'react'
import { FileText, Image as ImageIcon, UploadCloud, Video, X } from 'lucide-react'
import type { FileAsset } from '@/types/campaign'
import { fileKind, formatBytes, formatDate, readFilePreview, uid } from '@/lib/campaign'

interface FileUploadProps {
  files: FileAsset[]
  onChange: (files: FileAsset[]) => void
  variant?: 'gallery' | 'list'
  title: string
  hint: string
  accept?: string
  multiple?: boolean
  compact?: boolean
}

export function FileUpload({
  files,
  onChange,
  variant = 'gallery',
  title,
  hint,
  accept,
  multiple = true,
  compact = false,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)

  const addFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return
    setBusy(true)
    const incoming: FileAsset[] = []
    const picked = Array.from(list).slice(0, multiple ? 12 : 1)
    for (const file of picked) {
      incoming.push({
        id: uid('file'),
        name: file.name,
        mime: file.type || 'application/octet-stream',
        size: file.size,
        uploadedAt: new Date().toISOString(),
        dataUrl: await readFilePreview(file),
        kind: fileKind(file.type, file.name),
      })
    }
    onChange(multiple ? [...files, ...incoming] : incoming)
    setBusy(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  const remove = (id: string) => onChange(files.filter((f) => f.id !== id))

  return (
    <div className={`uploader ${compact ? 'uploader-compact' : ''}`}>
      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void addFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
      >
        <span className="dropzone-icon">
          <UploadCloud size={19} />
        </span>
        <div className="dropzone-text">
          <strong>{title}</strong>
          <span>{hint}</span>
        </div>
        <span className="btn btn-sm btn-secondary">Browse files</span>
        {busy && <span className="dropzone-busy">Reading files…</span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple={multiple}
        accept={accept}
        onChange={(e) => void addFiles(e.target.files)}
      />

      {files.length > 0 && variant === 'gallery' && (
        <div className="file-gallery">
          {files.map((file) => (
            <div className="file-card" key={file.id}>
              <div className="file-thumb">
                {file.kind === 'image' && file.dataUrl ? (
                  <img src={file.dataUrl} alt={file.name} />
                ) : (
                  <span className={`file-thumb-icon ${file.kind}`}>
                    {file.kind === 'video' ? <Video size={20} /> : file.kind === 'image' ? <ImageIcon size={20} /> : <FileText size={20} />}
                  </span>
                )}
                <button type="button" className="file-remove" onClick={() => remove(file.id)} aria-label={`Remove ${file.name}`}>
                  <X size={12} />
                </button>
              </div>
              <div className="file-meta">
                <span className="file-name" title={file.name}>{file.name}</span>
                <span className="file-sub">{formatBytes(file.size)} · {formatDate(file.uploadedAt, { year: undefined })}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && variant === 'list' && (
        <ul className="file-list">
          {files.map((file) => (
            <li className="file-row" key={file.id}>
              <span className={`file-row-icon ${file.kind}`}>
                {file.kind === 'video' ? <Video size={16} /> : file.kind === 'image' ? <ImageIcon size={16} /> : <FileText size={16} />}
              </span>
              <div className="file-row-main">
                <span className="file-name" title={file.name}>{file.name}</span>
                <span className="file-sub">
                  {file.mime.split('/').pop()?.toUpperCase().slice(0, 8)} · {formatBytes(file.size)} · {formatDate(file.uploadedAt)}
                </span>
              </div>
              <button type="button" className="btn-icon" onClick={() => remove(file.id)} aria-label={`Remove ${file.name}`}>
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

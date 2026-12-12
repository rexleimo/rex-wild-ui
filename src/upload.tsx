'use client';
import { useLocale } from './locale.js';

import { useEffect, useRef, useState } from 'react';
import { Button } from './button.js';
import { FilePicker } from './file-picker.js';
import { Progress } from './progress.js';

export type UploadState = 'empty' | 'uploading' | 'success' | 'error';
export interface UploadProps {
  upload: (file: File, options: { signal: AbortSignal; report: (percent: number) => void }) => Promise<void>;
  onChange?: (file: File | undefined, state: UploadState) => void;
  validate?: (file: File) => string | undefined;
  accept?: string;
  disabled?: boolean;
  defaultFile?: File;
  label?: string;
}

function FilePreview({ file }: { file: File }) {
  const en = useLocale() === 'en-US';
  const [preview, setPreview] = useState('');
  const image = /^image\/(png|jpeg|gif|webp)$/.test(file.type);
  const text = file.type.startsWith('text/') || /\.(json|md|txt|csv)$/i.test(file.name);
  useEffect(() => {
    setPreview('');
    if (image) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    if (!text) return;
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result) + (file.size > 8192 ? '\n…' : ''));
    reader.readAsText(file.slice(0,8192));
    return () => reader.abort();
  }, [file, image, text]);
  if (!image && !text) return null;
  return <details><summary>{en ? 'Preview file' : '预览文件'}</summary>
    {image ? preview && <img src={preview} alt={file.name}/> : <pre>{preview}</pre>}
  </details>;
}

export function Upload({ upload, onChange, validate, accept, defaultFile, disabled, label }: UploadProps) {
  const en = useLocale() === 'en-US';
  label ??= en ? 'Choose file' : '选择文件';
  const [file, setFile] = useState(defaultFile);
  const [state, setState] = useState<UploadState>(file ? 'success' : 'empty');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [over, setOver] = useState(false);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  function update(next: File | undefined, status: UploadState) {
    setFile(next);
    setState(status);
    onChange?.(next, status);
  }
  async function start(files: File[]) {
    if (disabled || !files.length) return;
    const next = files[0];
    const reason = files.length > 1 ? (en ? 'Choose one file at a time.' : '请一次选择一个文件。') : validate?.(next);
    if (reason) { setError(reason); return; }
    task.current?.abort();
    const controller = task.current = new AbortController();
    const { signal } = controller;
    setError('');
    setProgress(0);
    update(next, 'uploading');
    try {
      await upload(next, { signal, report: percent => {
        if (!signal.aborted && Number.isFinite(percent)) setProgress(Math.min(100, Math.max(0, Math.round(percent))));
      } });
      if (!signal.aborted) update(next, 'success');
    } catch (err) {
      if (signal.aborted) return;
      setError(err instanceof Error ? err.message : en ? 'Upload failed. Try again.' : '上传失败，请重试。');
      update(next, 'error');
    }
  }
  return <div className="rw-upload" data-over={over || undefined}
    onDragOver={e => { e.preventDefault(); if (!disabled && !e.currentTarget.closest('fieldset:disabled')) setOver(true); }}
    onDragLeave={() => setOver(false)}
    onDrop={e => {
      e.preventDefault();
      setOver(false);
      if (!e.currentTarget.closest('fieldset:disabled')) void start(Array.from(e.dataTransfer.files));
    }}>
    <div className="rw-tool-row"><FilePicker accept={accept} label={label} disabled={disabled} onSelect={start}/>
      <small>{en ? 'or drop one file here' : '或拖放单个文件到这里'}</small></div>
    {file && <>
      <div className="rw-tool-row">
        <strong>{file.name}</strong>
        <small role="status">{en ? (state === 'success' ? 'Uploaded' : state === 'error' ? 'Failed' : 'Uploading') : state === 'success' ? '已上传' : state === 'error' ? '上传失败' : '上传中'}</small>
        {state === 'error' && <Button size="sm" variant="secondary" disabled={disabled} onClick={() => start([file])}>{en ? 'Retry upload' : '重试上传'}</Button>}
        <Button size="sm" variant="quiet" disabled={disabled} onClick={() => {
          task.current?.abort(); setError(''); update(undefined, 'empty');
        }}>{en ? (state === 'uploading' ? 'Cancel upload' : 'Remove file') : state === 'uploading' ? '取消上传' : '移除文件'}</Button>
      </div>
      {state === 'uploading' && <Progress label={en ? 'Upload progress' : '上传进度'} value={progress} max={100}/>}
      <FilePreview file={file}/>
    </>}
    {error && <small role="alert">{error}</small>}
  </div>;
}

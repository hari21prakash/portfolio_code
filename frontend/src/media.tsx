import { useEffect, useState } from 'react'
import { api } from './api'

export function Library({ kind }: { kind: 'media' | 'audit' }) {
  const [rows, setRows] = useState<any[]>([]), [q, setQ] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const load = () => api<any[]>(`/api/admin/${kind}`).then(setRows)
  useEffect(() => { load().catch(e => setMsg(e.message)) }, [])
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    try { await action(); await load(); setMsg(done) } catch (x) { setMsg((x as Error).message) }
    setBusy(false)
  }
  function upload(file?: File) {
    if (!file) return
    const body = new FormData(); body.append('file', file)
    run(() => api('/api/admin/media', 'POST', body), 'Uploaded.')
  }
  return <div className="space-y-3"><p role="status" className="text-teal-300">{msg}</p>
    {kind === 'media' && <label className="block">Upload image or PDF (5 MB max)
      <input type="file" className="field" disabled={busy} accept="image/png,image/jpeg,image/webp,application/pdf" onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} /></label>}
    <input aria-label="Search" placeholder="Search" className="field" value={q} onChange={e => setQ(e.target.value)} />
    {rows.filter(r => (r.fileName ?? r.action).toLowerCase().includes(q.toLowerCase())).map(r => <div key={r.id} className="flex flex-wrap items-center gap-3 border-t border-neutral-800 py-2">
      {r.contentType?.startsWith('image') && <img src={r.url} alt="" loading="lazy" className="size-12 object-cover" />}
      <span className="grow break-all">{r.fileName ?? r.action}<br /><small className="text-neutral-400">{new Date(r.createdAt).toLocaleString()} {r.size && `${r.contentType}, ${Math.ceil(r.size / 1024)} KB`}</small></span>
      {kind === 'media' && <><a href={r.url} target="_blank" rel="noreferrer">Preview</a>
        <button onClick={() => navigator.clipboard.writeText(r.url).then(() => setMsg('Link copied.'))}>Copy link</button>
        <button className="text-red-400" disabled={busy} onClick={() => confirm(`Delete "${r.fileName}"? Anywhere using it will show a broken link.`) && run(() => api(`/api/admin/media/${r.id}`, 'DELETE'), 'Deleted.')}>Delete</button></>}
    </div>)}
  </div>
}

export function MediaPicker({ onPick }: { onPick: (url: string) => void }) {
  const [rows, setRows] = useState<any[]>([])
  useEffect(() => { api<any[]>('/api/admin/media').then(setRows, () => {}) }, [])
  return <select aria-label="Choose from media library" className="field" value="" onChange={e => e.target.value && onPick(e.target.value)}>
    <option value="">Choose from media library</option>{rows.map(r => <option key={r.id} value={r.url}>{r.fileName}</option>)}</select>
}

export function PhotoUpload({ onDone }: { onDone: (url: string) => void }) {
  const [msg, setMsg] = useState('')
  async function upload(file?: File) {
    if (!file) return
    setMsg('Uploading…')
    try {
      const body = new FormData(); body.append('file', file)
      await api('/api/admin/media', 'POST', body)
      const [newest] = await api<any[]>('/api/admin/media')
      onDone(newest.url); setMsg('Uploaded. Click Save changes to use it.')
    } catch (x) { setMsg((x as Error).message) }
  }
  return <span className="mt-2 block">Upload a photo from this device
    <input type="file" accept="image/png,image/jpeg,image/webp" className="field" onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} />
    <span role="status" className="text-teal-300">{msg}</span></span>
}

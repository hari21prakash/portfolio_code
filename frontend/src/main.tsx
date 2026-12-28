import { FormEvent, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import './index.css'
import './hero'
import './animate'
import { MediaPicker } from './media'
import { api } from './api'
import { Admin } from './admin'
import { useList } from './list'
import { Home, PageView } from './site'

type Project = { id: number; title: string; summary: string; tech: string; githubUrl: string; demoUrl: string; order: number; published: boolean; fullDescription?: string; category?: string; imageUrl?: string; images?: string[]; featured?: boolean }
const blank: Project = { id: 0, title: '', summary: '', tech: '', githubUrl: '', demoUrl: '', order: 0, published: false }

function Login() {
  const go = useNavigate(), [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try { const r = await api<{ token: string }>('/api/auth/login', 'POST', Object.fromEntries(new FormData(e.currentTarget)))
      sessionStorage.setItem('token', r.token); go('/admin/dashboard') } catch (x) { setError((x as Error).message) }
  }
  return <form onSubmit={submit} className="mx-auto mt-24 max-w-sm space-y-4 p-6">
    <h1 className="text-2xl">Admin sign in</h1>
    <label className="block">Email<input name="email" type="email" required className="field" /></label>
    <label className="block">Password<input name="password" type="password" required className="field" /></label>
    <p role="alert" className="text-red-400">{error}</p><button className="btn">Sign in</button>
  </form>
}

function Projects() {
  const [items, setItems] = useState<Project[]>([]), [draft, setDraft] = useState(blank)
  const [msg, setMsg] = useState(''), [q, setQ] = useState(''), [busy, setBusy] = useState(false)
  const load = () => api<Project[]>('/api/admin/projects').then(setItems)
  useEffect(() => { load().catch(e => setMsg(e.message)) }, [])
  const list = useList(items, p => p.title, p => p.published)
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    try { await action(); await load(); setMsg(done) } catch (x) { setMsg((x as Error).message) }
    setBusy(false)
  }
  const input = (k: 'title' | 'summary' | 'tech' | 'githubUrl' | 'demoUrl', label: string, required = false) =>
    <label className="block">{label}<input className="field" required={required} value={draft[k] ?? ''} onChange={e => setDraft({ ...draft, [k]: e.target.value })} /></label>
  return <div className="space-y-6">
    <p role="status" className="text-teal-300">{msg}</p>
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); run(async () => {
            await api(`/api/admin/projects${draft.id ? '/' + draft.id : ''}`, draft.id ? 'PUT' : 'POST', draft.id || draft.order ? draft : { ...draft, order: Math.max(0, ...items.map(p => p.order)) + 1 }); setDraft(blank) }, 'Project saved.') }}>
      {input('title', 'Title', true)}{input('summary', 'Summary', true)}{input('tech', 'Technologies')}{input('githubUrl', 'GitHub URL')}{input('demoUrl', 'Live demo URL')}
      {(['category', 'imageUrl'] as const).map(k => <label key={k} className="block">{k === 'imageUrl' ? 'Thumbnail URL' : 'Category'}<input className="field" value={draft[k] ?? ''} onChange={e => setDraft({ ...draft, [k]: e.target.value })} /></label>)}
      <MediaPicker onPick={imageUrl => setDraft(d => ({ ...d, imageUrl }))} />
      <label className="block">Full description<textarea className="field" rows={4} value={draft.fullDescription ?? ''} onChange={e => setDraft({ ...draft, fullDescription: e.target.value })} /></label>
      <label className="block">Gallery image links (one per line)<textarea className="field" rows={3} value={(draft.images ?? []).join('\n')} onChange={e => setDraft({ ...draft, images: e.target.value.split('\n') })} /></label>
      <MediaPicker onPick={url => setDraft(d => ({ ...d, images: [...(d.images ?? []).filter(Boolean), url] }))} />
      <label className="flex gap-2"><input type="checkbox" checked={!!draft.featured} onChange={e => setDraft({ ...draft, featured: e.target.checked })} />Featured</label>
      <label className="block">Display order<input type="number" className="field" value={draft.order} onChange={e => setDraft({ ...draft, order: +e.target.value })} /></label>
      <label className="flex gap-2"><input type="checkbox" checked={draft.published} onChange={e => setDraft({ ...draft, published: e.target.checked })} />Published</label>
      <button className="btn" disabled={busy}>{draft.id ? 'Save changes' : 'Add project'}</button>
      {draft.id > 0 && <button type="button" className="ml-4" onClick={() => setDraft(blank)}>Cancel</button>}
    </form>
    {list.controls}
    {list.shown.map(p => <div key={p.id} className="flex gap-4 border-t border-neutral-800 py-3">
      <span className="grow">{p.title} ({p.published ? 'published' : 'draft'})</span>
      <button onClick={() => setDraft(p)}>Edit</button>
      <button className="text-red-400" disabled={busy} onClick={() => confirm(`Delete "${p.title}"?`) && run(() => api(`/api/admin/projects/${p.id}`, 'DELETE'), 'Project deleted.')}>Delete</button>
    </div>)}
    {list.pager}
  </div>
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes>
  <Route path="/" element={<Home />} />
  <Route path="/admin" element={<Login />} />
  <Route path="/admin/dashboard" element={<Guard />} />
  <Route path="/:slug" element={<PageView />} />
  <Route path="*" element={<Navigate to="/" />} />
</Routes></BrowserRouter>)

function Guard() { return sessionStorage.getItem('token') ? <Admin projects={<Projects />} /> : <Navigate to="/admin" replace /> }
const themeButton = document.createElement('button')
themeButton.className = 'btn theme-toggle'
const setTheme = (theme: string) => {
  document.documentElement.dataset.theme = theme
  themeButton.textContent = theme === 'light' ? 'Dark mode' : 'Light mode'
  localStorage.setItem('theme', theme)
}
themeButton.onclick = () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light')
setTheme(localStorage.getItem('theme') ?? 'dark')
document.body.append(themeButton)
const topButton = document.createElement('button')
topButton.className = 'btn top-btn'
topButton.textContent = '↑ Top'
topButton.onclick = () => window.scrollTo({ top: 0, behavior: 'instant' })
document.body.append(topButton)
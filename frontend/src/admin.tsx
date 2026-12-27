import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { api } from './api'
import { Editor, specs } from './content'
import { Inbox } from './inbox'
import { Library } from './media'

const names: Record<string, string> = { overview: 'Dashboard', projects: 'Projects', ...Object.fromEntries(Object.entries(specs).map(([k, v]) => [k, v[0]])), messages: 'Messages', media: 'Media library', audit: 'Audit log', account: 'Admin settings' }
const signOut = () => { sessionStorage.clear(); location.assign('/admin') }

function Overview({ go }: { go: (k: string) => void }) {
  const [data, setData] = useState<any[][]>(), [error, setError] = useState('')
  useEffect(() => { Promise.all(['projects', 'skills', 'certifications', 'experiences', 'pages', 'messages', 'audit'].map(k => api<any[]>(`/api/admin/${k}`))).then(setData, e => setError(e.message)) }, [])
  if (!data) return <p role="status">{error || 'Loading…'}</p>
  const [projects, skills, certs, jobs, pages, messages, audit] = data
  const stats: [string, number, string][] = [['Projects', projects.length, 'projects'], ['Skills', skills.length, 'skills'], ['Certificates', certs.length, 'certifications'],
    ['Experience', jobs.length, 'experiences'], ['Published pages', pages.filter(p => p.visible).length, 'pages'], ['Messages', messages.length, 'messages']]
  return <div className="space-y-8">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{stats.map(([label, n, key]) => <button key={key} onClick={() => go(key)} className="card text-left"><strong className="block text-3xl text-teal-300">{n}</strong>{label}</button>)}</div>
    <div className="flex flex-wrap gap-3">{[['projects', 'Add a project'], ['skills', 'Add a skill'], ['media', 'Upload a file']].map(([k, l]) => <button key={k} className="btn" onClick={() => go(k)}>{l}</button>)}</div>
    <section><h2 className="text-xl">Recently added projects</h2>{[...projects].sort((a, b) => b.id - a.id).slice(0, 5).map(p => <p key={p.id}>{p.title}{!p.published && ' (draft)'}</p>)}</section>
    <section><h2 className="text-xl">Recent activity</h2>{audit.slice(0, 8).map(a => <p key={a.id} className="text-neutral-400">{new Date(a.createdAt).toLocaleString()}: {a.action}</p>)}</section>
  </div>
}

function Account() {
  const [msg, setMsg] = useState('')
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try { await api('/api/admin/password', 'POST', Object.fromEntries(new FormData(e.currentTarget))); signOut() }
    catch (x) { setMsg((x as Error).message) }
  }
  return <form onSubmit={save} className="max-w-sm space-y-3">
    <label className="block">Current password<input name="current" type="password" required className="field" /></label>
    <label className="block">New password (12+ characters)<input name="next" type="password" required minLength={12} className="field" /></label>
    <button className="btn">Change password</button><p role="status">{msg || 'You will sign in again afterwards.'}</p>
  </form>
}

export function Admin({ projects }: { projects: ReactNode }) {
  const [kind, setKind] = useState('overview'), [open, setOpen] = useState(false), [unread, setUnread] = useState(0)
  useEffect(() => { api<any[]>('/api/admin/messages').then(m => setUnread(m.filter(x => !x.isRead).length), () => {}) }, [kind])
  const go = (k: string) => { setKind(k); setOpen(false) }
  return <div className="md:pl-60">
    <aside className={`${open ? 'block' : 'hidden'} fixed inset-y-0 left-0 z-20 w-60 overflow-y-auto border-r border-neutral-800 bg-neutral-950 p-3 md:block`}>
      {Object.entries(names).map(([k, n]) => <button key={k} aria-current={k === kind ? 'page' : undefined} onClick={() => go(k)} className={`block w-full rounded-md px-3 py-2 text-left ${k === kind ? 'bg-teal-400/15 text-teal-300' : 'hover:bg-neutral-900'}`}>{n}</button>)}
    </aside>
    <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-neutral-800 bg-neutral-950/90 px-6 py-3">
      <button className="md:hidden" aria-expanded={open} onClick={() => setOpen(true)}>Menu</button>
      <nav aria-label="Breadcrumb" className="grow"><button onClick={() => go('overview')}>Admin</button> / {names[kind]}</nav>
      <button onClick={() => go('messages')}>{unread} unread</button><a href="/" target="_blank">View site</a><button onClick={signOut}>Sign out</button>
    </header>
    <main className="max-w-4xl p-6" onClick={() => setOpen(false)}>
      <h1 className="mb-6 text-3xl font-semibold">{names[kind]}</h1>
      {kind === 'overview' ? <Overview go={go} /> : kind === 'projects' ? projects : kind === 'account' ? <Account /> : kind === 'messages' ? <Inbox />
        : kind === 'media' || kind === 'audit' ? <Library key={kind} kind={kind} /> : <Editor key={kind} kind={kind} />}
    </main>
  </div>
}

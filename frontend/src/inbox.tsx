import { useEffect, useState } from 'react'
import { api } from './api'
import { useList } from './list'

export function Inbox() {
  const [rows, setRows] = useState<any[]>([]), [q, setQ] = useState(''), [error, setError] = useState('')
  const load = () => api<any[]>('/api/admin/messages').then(setRows)
  useEffect(() => { load().catch(e => setError(e.message)) }, [])
  const act = (id: number, method: string) => api(`/api/admin/messages/${id}`, method).then(load).catch(e => setError(e.message))
  const list = useList(rows, m => `${m.name} ${m.email} ${m.body}`, m => m.isRead)
  return <div className="space-y-3"><p role="alert" className="text-red-400">{error}</p>
    {list.controls}
    {list.shown.map(m => <article key={m.id} className="border-t border-neutral-800 py-3">
      <p className={m.isRead ? '' : 'font-bold'}>{m.name} ({m.email}), {new Date(m.createdAt).toLocaleString()}</p>
      <p className="whitespace-pre-line">{m.body}</p>
      <button className="mr-4" onClick={() => act(m.id, 'PUT')}>{m.isRead ? 'Mark unread' : 'Mark read'}</button>
      <button className="text-red-400" onClick={() => confirm('Delete this message?') && act(m.id, 'DELETE')}>Delete</button>
    </article>)}
    {list.pager}
  </div>
}

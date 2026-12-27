import { useState } from 'react'

export function useList(rows: any[], text: (r: any) => string, isOn?: (r: any) => boolean) {
  const [q, setQ] = useState(''), [filter, setFilter] = useState('all'), [sort, setSort] = useState('default'), [page, setPage] = useState(0)
  const found = rows.filter(r => text(r).toLowerCase().includes(q.toLowerCase()) && (filter === 'all' || !isOn || isOn(r) === (filter === 'on')))
  if (sort === 'name') found.sort((a, b) => text(a).localeCompare(text(b)))
  if (sort === 'newest') found.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  const pages = Math.max(1, Math.ceil(found.length / 10)), current = Math.min(page, pages - 1)
  return {
    shown: found.slice(current * 10, current * 10 + 10),
    manual: !q && filter === 'all' && sort === 'default',
    controls: <div className="flex flex-wrap gap-2">
      <input aria-label="Search" placeholder="Search" className="field flex-1" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} />
      {isOn && <select aria-label="Filter" className="field !w-auto" value={filter} onChange={e => { setFilter(e.target.value); setPage(0) }}>
        <option value="all">All</option><option value="on">Live or read</option><option value="off">Hidden, draft or unread</option></select>}
      <select aria-label="Sort" className="field !w-auto" value={sort} onChange={e => setSort(e.target.value)}>
        <option value="default">Default order</option><option value="name">Name</option><option value="newest">Newest</option></select>
    </div>,
    pager: pages > 1 && <div className="flex items-center gap-4">
      <button disabled={!current} className="disabled:opacity-40" onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current + 1} of {pages}</span>
      <button disabled={current >= pages - 1} className="disabled:opacity-40" onClick={() => setPage(current + 1)}>Next</button>
    </div>,
  }
}

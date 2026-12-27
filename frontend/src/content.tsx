import { FormEvent, useEffect, useState } from 'react'
import { api } from './api'
import { useList } from './list'
import { MediaPicker, PhotoUpload } from './media'

type Row = Record<string, any>
// field spec: key:type (text is the default; * means required)
export const specs: Record<string, [string, string]> = {
  profile: ['Profile and about', 'name* designation email phone location typingText:area intro:area avatarUrl biography:area objective:area summary:area interests:area'],
  categories: ['Skill categories', 'name*'],
  skills: ['Skills', 'name* categoryId:categories* iconUrl level:number'],
  experiences: ['Experience', 'company* jobTitle* employmentType location startDate:date* endDate:date isCurrent:checkbox responsibilities:area tech logoUrl'],
  education: ['Education', 'institution* degree* department university startYear:number endYear:number score description:area'],
  certifications: ['Certifications', 'name* issuer* issueDate:date expiryDate:date certificateId fileUrl verifyUrl'],
}
Object.assign(specs, {
  nav: ['Menu', 'label* target* parentId:nav'],
  pages: ['Pages', 'title* slug* description:area seoTitle seoDescription:area'],
  sections: ['Page sections', 'pageId:pages* type:type* heading body:area imageUrl'],
  social: ['Social links', 'name* url*'],
})
specs.settings = ['Website, SEO and resume', 'siteTitle siteUrl seoTitle seoDescription:area ogImageUrl resumeUrl resumeButtonText resumeEnabled:checkbox']
const types = ['Hero', 'Text', 'Image', 'About', 'Skills', 'Projects', 'Experience', 'Education', 'Certifications', 'Contact', 'Custom']
const label = (k: string) => k === 'parentId' ? 'Parent item' : k === 'pageId' ? 'Page' : k === 'target' ? 'Destination' : k === 'typingText' ? 'Typing text (one phrase per line)' : k === 'score' ? 'Percentage / CGPA' : k === 'categoryId' ? 'Category'
  : k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase()).replace('url', 'URL')

export function Editor({ kind }: { kind: string }) {
  const single = kind === 'profile' || kind === 'settings', blank: Row = single ? {} : { visible: true, order: 0 }
  const [rows, setRows] = useState<Row[]>([]), [cats, setCats] = useState<Row[]>([])
  const [draft, setDraft] = useState<Row>(blank), [msg, setMsg] = useState(''), [q, setQ] = useState('')
  const [busy, setBusy] = useState(true)
  const load = async () => {
    const data = await api<any>(`/api/admin/${kind}`)
    if (single) setDraft(data); else setRows(data)
    const ref = ({ skills: 'categories', nav: 'nav', sections: 'pages' } as Row)[kind]
    if (ref) setCats(await api<Row[]>(`/api/admin/${ref}`))
  }
  useEffect(() => { load().then(() => setBusy(false), e => setMsg(e.message)) }, [])
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    try { await action(); if (!single) setDraft(blank); await load(); setMsg(done) } catch (x) { setMsg((x as Error).message) }
    setBusy(false)
  }
  const set = (k: string, v: unknown) => setDraft(d => ({ ...d, [k]: v }))
   function save(e: FormEvent) {
    e.preventDefault()
    const body = single || draft.id || draft.order ? draft
      : { ...draft, order: Math.max(0, ...rows.map(r => r.order)) + 1 }
    run(() => api(`/api/admin/${kind}${!single && draft.id ? '/' + draft.id : ''}`, single || draft.id ? 'PUT' : 'POST', body), 'Saved.')
  }
  const title = (r: Row): string => r.name ?? r.label ?? r.title ?? r.jobTitle ?? r.institution ?? r.heading ?? r.type ?? ''
  const drop = (from: number, to: Row) => {
    const list = [...rows], i = list.findIndex(r => r.id === from), j = list.indexOf(to)
    if (i < 0 || i === j) return
    list.splice(j, 0, ...list.splice(i, 1))
    run(() => Promise.all(list.map((r, order) => api(`/api/admin/${kind}/${r.id}`, 'PUT', { ...r, order }))), 'Order saved.')
  }
  const list = useList(rows, title, r => r.visible)
  return <div className="space-y-3">
    <p role="status" className="text-teal-300">{msg}</p>
    <form onSubmit={save} className="space-y-3">
      {specs[kind][1].split(' ').map(spec => {
        const required = spec.endsWith('*'), [k, type = 'text'] = spec.replace('*', '').split(':'), value = draft[k] ?? ''
        const common = { className: 'field', required, value }
        return <label key={k} className="block">{label(k)}
          {type === 'area' ? <textarea {...common} rows={3} onChange={e => set(k, e.target.value)} />
          : ['categories', 'nav', 'pages'].includes(type) ? <select {...common} onChange={e => set(k, e.target.value ? +e.target.value : null)}><option value="">{required ? 'Choose one' : 'None'}</option>{cats.map(c => <option key={c.id} value={c.id}>{title(c)}</option>)}</select>
          : type === 'type' ? <select {...common} onChange={e => set(k, e.target.value)}><option value="">Choose a type</option>{types.map(t => <option key={t}>{t}</option>)}</select>
          : type === 'checkbox' ? <input type="checkbox" className="ml-2" checked={!!value} onChange={e => set(k, e.target.checked)} />
          : <input {...common} type={type} onChange={e => set(k, e.target.value === '' ? null : type === 'number' ? +e.target.value : e.target.value)} />}
          {k === 'avatarUrl' && <PhotoUpload onDone={url => set(k, url)} />}
          {/(avatar|icon|logo|file|image|resume)Url$/i.test(k) && <MediaPicker onPick={url => set(k, url)} />}
        </label>
      })}
      {!single && <>
        <label className="block">Display order<input type="number" className="field" value={draft.order} onChange={e => set('order', +e.target.value)} /></label>
        <label className="flex gap-2"><input type="checkbox" checked={draft.visible} onChange={e => set('visible', e.target.checked)} />Visible on site</label>
      </>}
      <button className="btn" disabled={busy}>{single || draft.id ? 'Save changes' : 'Add'}</button>
      {draft.id && !single ? <button type="button" className="ml-4" onClick={() => setDraft(blank)}>Cancel</button> : null}
    </form>
    {!single && list.controls}
    {list.shown.map(r => <div key={r.id} draggable={!busy && list.manual} onDragStart={e => e.dataTransfer.setData('text', String(r.id))} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); drop(+e.dataTransfer.getData('text'), r) }} className="flex cursor-grab gap-4 border-t border-neutral-800 py-2">
      <span className="grow">{title(r)}{!r.visible && ' (hidden)'}</span>
      <button onClick={() => setDraft(r)}>Edit</button>
      <button className="text-red-400" disabled={busy} onClick={() => confirm(`Delete "${title(r)}"?`) && run(() => api(`/api/admin/${kind}/${r.id}`, 'DELETE'), 'Deleted.')}>Delete</button>
    </div>)}
    {!single && list.pager}
  </div>
}

// Cloudinary removes the background on first request, so retry while it is processing
function Cutout({ src, alt }: { src: string; alt: string }) {
  const [tries, setTries] = useState(0)
  useEffect(() => setTries(0), [src])
  const cloud = src.includes('res.cloudinary.com') && src.includes('/image/upload/')
  const url = cloud && tries < 8 ? src.replace('/image/upload/', '/image/upload/e_background_removal/f_png/') + `?try=${tries}` : src
  return <img src={url} alt={alt} onError={() => { if (cloud && tries < 8) setTimeout(() => setTries(t => t + 1), 3000) }} />
}

function Typing({ text }: { text: string }) {
  const [n, setN] = useState(0)
  useEffect(() => { const t = setInterval(() => setN(x => x + 1), 90); return () => clearInterval(t) }, [])
  const phrases = text.split('\n').filter(Boolean)
  if (!phrases.length) return null
  const total = phrases.reduce((s, p) => s + p.length + 20, 0)
  let i = 0, left = n % total
  while (left >= phrases[i].length + 20) left -= phrases[i++].length + 20
  return <p className="h-7 text-teal-300">{phrases[i].slice(0, left)}</p>
}

export function Sections({ only }: { only?: string }) {
  const [site, setSite] = useState<any>(), [error, setError] = useState('')
  useEffect(() => { api('/api/site').then(setSite, e => setError(e.message)) }, [])
  useEffect(() => {
    if (!site || only) return
    const s = site.settings ?? {}
    document.title = s.seoTitle || s.siteTitle || site.profile?.name || 'Portfolio'
    for (const [attr, key, value] of [['name', 'description', s.seoDescription], ['property', 'og:title', document.title], ['property', 'og:description', s.seoDescription], ['property', 'og:image', s.ogImageUrl]]) {
      if (!value) continue
      let tag = document.querySelector(`meta[${attr}="${key}"]`)
      if (!tag) { tag = document.createElement('meta'); tag.setAttribute(attr, key); document.head.append(tag) }
      tag.setAttribute('content', value)
    }
  }, [site])
  useEffect(() => { if (site && !only) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 300) }, [site])
  if (!site) return <p role="status">{error || 'Loading…'}</p>
  const p: Row = site.profile ?? {}
  const block = (title: string, rows: Row[], render: (r: Row) => React.ReactNode) => rows.length > 0 && (!only || only === title) &&
    <section id={title.toLowerCase()}><h2 className="mb-4 text-2xl font-semibold">{title}</h2>{rows.map(r => <div key={r.id} className="border-t border-neutral-800 py-4">{render(r)}</div>)}</section>
  return <div className="mb-16 space-y-12 whitespace-pre-line">
    {(!only || only === 'Hero') && <header id="home" className="space-y-3">
      {p.avatarUrl ? <Cutout src={p.avatarUrl} alt={p.name} />
        : p.name && <div className="grid size-48 shrink-0 place-items-center rounded-full bg-teal-400 text-3xl text-neutral-950">{p.name.split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('')}</div>}
      <div className="space-y-3">
      <h1 className="text-5xl font-semibold">{p.name}</h1><p className="text-xl">{p.designation}</p>
      <Typing text={p.typingText ?? ''} /><p>{p.intro}</p>
      {site.settings?.resumeUrl && <a className="btn inline-block" href={site.settings.resumeUrl}>{site.settings.resumeButtonText || 'Download resume'}</a>}
      </div>
    </header>}
    {(!only || only === 'About') && (p.biography || p.objective || p.summary || p.interests) && <section id="about" className="space-y-3"><h2 className="text-2xl font-semibold">About</h2>
      {['biography', 'objective', 'summary', 'interests'].map(k => p[k] && <div key={k}><h3 className="text-teal-300">{label(k)}</h3><p>{p[k]}</p></div>)}</section>}
    {block('Skills', site.categories.filter((c: Row) => site.skills.some((s: Row) => s.categoryId === c.id)), c => <><h3 className="text-teal-300">{c.name}</h3>
      <ul className="flex flex-wrap gap-4">{site.skills.filter((s: Row) => s.categoryId === c.id).map((s: Row) => <li key={s.id} className="flex items-center gap-2">
        {s.iconUrl && <img src={s.iconUrl} alt="" className="size-5" />}{s.name}{s.level != null && ` (${s.level}%)`}</li>)}</ul></>)}
    {block('Experience', site.experiences, x => <>{x.logoUrl && <img src={x.logoUrl} alt="" className="size-10" />}<h3 className="text-teal-300">{x.jobTitle}, {x.company}</h3>
      <p className="text-neutral-400">{x.startDate} to {x.isCurrent ? 'present' : x.endDate} {x.employmentType} {x.location}</p><p>{x.responsibilities}</p><p className="text-neutral-400">{x.tech}</p></>)}
    {block('Education', site.education, x => <><h3 className="text-teal-300">{x.degree} {x.department}</h3><p>{x.institution} {x.university}</p>
      <p className="text-neutral-400">{[x.startYear, x.endYear].filter(Boolean).join(' to ')} {x.score}</p><p>{x.description}</p></>)}
    {block('Certifications', site.certifications, x => <><h3 className="text-teal-300">{x.name}</h3><p>{x.issuer}</p>
      <p className="text-neutral-400">{x.issueDate}{x.expiryDate && `, expires ${x.expiryDate}`} {x.certificateId}</p>
      <div className="flex gap-4 underline">{x.fileUrl && <a href={x.fileUrl}>Certificate</a>}{x.verifyUrl && <a href={x.verifyUrl}>Verify</a>}</div></>)}
  </div>
}

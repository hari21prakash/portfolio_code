import { FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from './api'
import { Sections } from './content'

type Row = Record<string, any>

function Layout({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<{ nav: Row[]; social: Row[] }>({ nav: [], social: [] })
  useEffect(() => { api<typeof data>('/api/layout').then(setData, () => {}) }, [])
  const link = (n: Row) => <a className="hover:text-teal-300" href={n.target}>{n.label}</a>
  return <>
    <nav aria-label="Main" className="sticky top-0 z-10 backdrop-blur mx-auto flex max-w-3xl flex-wrap gap-4 px-6 py-4">
      {data.nav.filter(n => !n.parentId).map(n => {
        const kids = data.nav.filter(k => k.parentId === n.id)
        return kids.length ? <details key={n.id}><summary className="cursor-pointer">{n.label}</summary><div className="flex flex-col">{link(n)}{kids.map(k => <span key={k.id}>{link(k)}</span>)}</div></details>
          : <span key={n.id}>{link(n)}</span>
      })}
    </nav>
    <main className="mx-auto max-w-3xl px-6 py-8">{children}</main>
    <footer className="mx-auto flex max-w-3xl flex-wrap gap-4 px-6 py-8 underline">{data.social.map(s => <a key={s.id} href={s.url}>{s.name}</a>)}</footer>
  </>
}

function Projects() {
  const [items, setItems] = useState<Row[]>(), [error, setError] = useState('')
  useEffect(() => { api<Row[]>('/api/projects').then(setItems, e => setError(e.message)) }, [])
  return <section id="projects" className="mb-12"><h2 className="text-2xl font-semibold">Projects</h2>
    <p role="status" className="text-neutral-400">{error || (!items ? 'Loading…' : !items.length && 'No projects published yet.')}</p>
    {items?.map(p => <article key={p.id} className="card my-4">
      {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="max-w-full rounded-md" />}
      <h3 className="text-xl text-teal-300">{p.title}{p.featured && ' (featured)'}</h3><p className="text-neutral-400">{p.category}</p>
      {(p.fullDescription || p.images?.length > 0) && <details><summary className="cursor-pointer">More about this project</summary><p className="whitespace-pre-line">{p.fullDescription}</p>
        {p.images?.map((u: string) => <img key={u} src={u} alt={`${p.title} screenshot`} loading="lazy" className="mt-2 max-w-full" />)}</details>}<p className="whitespace-pre-line">{p.summary}</p><p className="text-neutral-400">{p.tech}</p>
      <div className="flex gap-4 underline">{p.githubUrl && <a href={p.githubUrl}>GitHub</a>}{p.demoUrl && <a href={p.demoUrl}>Live demo</a>}</div>
    </article>)}
  </section>
}

function Contact() {
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [p, setP] = useState<Row>({})
  useEffect(() => { api<any>('/api/site').then(s => setP(s.profile ?? {}), () => {}) }, [])
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true)
    try { await api('/api/contact', 'POST', Object.fromEntries(new FormData(form))); form.reset(); setMsg('Message sent.') }
    catch (x) { setMsg((x as Error).message) }
    setBusy(false)
  }
  return <section id="contact" className="space-y-3"><h2 className="text-2xl font-semibold">Contact</h2>
    {[p.email, p.phone, p.location].filter(Boolean).map(v => <p key={v}>{v}</p>)}
    <form onSubmit={send} className="space-y-3">
      <label className="block">Name<input name="name" required maxLength={100} className="field" /></label>
      <label className="block">Email<input name="email" type="email" required className="field" /></label>
      <label className="block">Message<textarea name="body" required maxLength={3000} rows={5} className="field" /></label>
      <button className="btn" disabled={busy}>Send message</button><p role="status">{msg}</p>
    </form>
  </section>
}

export const Home = () => <Layout><Sections /><Projects /><Contact /></Layout>

export function PageView() {
  const { slug } = useParams()
  const [data, setData] = useState<{ page: Row; sections: Row[] }>(), [missing, setMissing] = useState(false)
  useEffect(() => { api<NonNullable<typeof data>>(`/api/pages/${slug}`).then(d => {
    setData(d); document.title = d.page.seoTitle || d.page.title
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'description'); document.head.append(meta) }
    meta.setAttribute('content', d.page.seoDescription || d.page.description || '')
  }, () => setMissing(true)) }, [slug])
  return <Layout>{!data ? <p>{missing ? 'This page is not available.' : 'Loading…'}</p> : <>
    <h1 className="text-4xl font-semibold">{data.page.title}</h1><p className="mb-8 text-neutral-400">{data.page.description}</p>
    {data.sections.map(s => <div key={s.id} className="mb-8">
      {s.heading && <h2 className="text-2xl">{s.heading}</h2>}
      {s.imageUrl && <img src={s.imageUrl} alt={s.heading ?? ''} loading="lazy" className="max-w-full" />}
      {s.body && <p className="whitespace-pre-line">{s.body}</p>}
      {s.type === 'Projects' ? <Projects /> : s.type === 'Contact' ? <Contact /> : !['Text', 'Image', 'Custom'].includes(s.type) && <Sections only={s.type} />}
    </div>)}
  </>}</Layout>
}

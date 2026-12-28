import './hero.css'

// Edit these lines to change the code card
const focus = ['Full stack web apps', 'REST APIs', 'Responsive UI']
const stack = ['React / TypeScript', 'ASP.NET Core', 'EF Core', 'PostgreSQL']

const list = (name: string, items: string[]) =>
  `  <i>${name}</i>: [\n${items.map(v => `    <b>'${v}'</b>,`).join('\n')}\n  ],\n`
const extras = `<div class="hero-actions"><a class="btn" href="#projects">View projects →</a><a class="btn ghost" href="#contact">Contact me</a></div>
<pre class="hero-code"><i>const</i> developer = {\n${list('focus', focus)}${list('stack', stack)}  <i>goal</i>: <b>'Build reliable software'</b>\n}</pre>`

function attach() {
  const home = document.getElementById('home')
  if (home && !home.querySelector('.hero-code')) home.insertAdjacentHTML('beforeend', extras)
  document.body.classList.toggle('hero', !!home)
}
new MutationObserver(attach).observe(document.body, { childList: true, subtree: true })
attach()

// particle cloud
const canvas = document.createElement('canvas')
canvas.id = 'cloud'
canvas.setAttribute('aria-hidden', 'true')
document.body.prepend(canvas)
const g = canvas.getContext('2d')!
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
const dots = Array.from({ length: innerWidth < 700 ? 1200 : 3500 }, (_, i) => {
  const core = i % 4 === 0
  const along = bell()
  return { x: along * .55 + bell() * (core ? .08 : .4), y: -along * .8 + bell() * (core ? .08 : .45),
    z: bell() * .5, core, p: Math.random() * 6.3 }
})
let mx = -999, my = -999
addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY })

function draw(ms: number) {
  requestAnimationFrame(draw)
  const w = innerWidth, h = innerHeight
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  const show = document.body.classList.contains('hero')
  g.clearRect(0, 0, w, h)
  if (!show) return
  const light = document.documentElement.dataset.theme === 'light'
  const t = still ? 0 : ms / 1000, turn = Math.sin(t * .25) * .9
  const size = Math.min(w, h) * .55
  g.globalCompositeOperation = light ? 'source-over' : 'lighter'
  g.globalAlpha = Math.max(.25, 1 - scrollY / h)
  for (const d of dots) {
    let x = w * .52 + (d.x * Math.cos(turn) - d.z * Math.sin(turn)) * size + Math.sin(t + d.p) * 6
    let y = h * .52 + d.y * size + Math.cos(t * .8 + d.p) * 6
    const dx = x - mx, dy = y - my, near = Math.hypot(dx, dy)
    if (near < 110 && near > 0) { x += dx / near * (110 - near) * .6; y += dy / near * (110 - near) * .6 }
    g.fillStyle = light ? (d.core ? '#4338ca' : '#818cf8') : (d.core ? '#c7d2fe99' : '#4f5bd599')
    const s = d.core ? 2.2 : 1.4
    g.fillRect(x, y, s, s)
  }
}
requestAnimationFrame(draw)

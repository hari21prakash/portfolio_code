import './space.css'

// Planet colour: 265 violet, 0 red, 190 cyan
const HUE = 265
const canvas = document.createElement('canvas')
canvas.id = 'space'
canvas.setAttribute('aria-hidden', 'true')
document.body.prepend(canvas)
const g = canvas.getContext('2d')!
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const stars = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random(), r: rand(.3, 1.5), p: rand(0, 6.3) }))
const spots = Array.from({ length: 70 }, () => ({ a: rand(0, 6.3), y: rand(-.95, .95), r: rand(.05, .25), l: rand(8, 45) }))
const rocks = Array.from({ length: 110 }, () => ({ a: rand(0, 6.3), d: rand(1.35, 2.1), s: rand(2, 11), v: rand(.05, .14), y: rand(-.09, .09),
  shape: Array.from({ length: 7 }, () => rand(.6, 1.2)) }))

let w = 0, h = 0, mx = 0, my = 0
function size() {
  const d = Math.min(devicePixelRatio, 2)
  w = innerWidth; h = innerHeight
  canvas.width = w * d; canvas.height = h * d
  g.setTransform(d, 0, 0, d, 0, 0)
}
addEventListener('resize', size)
addEventListener('pointermove', e => { mx = e.clientX / w - .5; my = e.clientY / h - .5 })
size()

const circle = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill() }

function draw(ms: number) {
  requestAnimationFrame(draw)
  const on = location.pathname === '/' && document.documentElement.dataset.theme !== 'light'
  document.body.classList.toggle('space', on)
  canvas.style.display = on ? 'block' : 'none'
  if (!on) return
  const t = still ? 0 : ms / 1000
  g.clearRect(0, 0, w, h)
  g.fillStyle = '#fff'
  for (const s of stars) {
    g.globalAlpha = .35 + .35 * Math.sin(t * 1.5 + s.p)
    circle(s.x * w - mx * s.r * 20, s.y * h - my * s.r * 20, s.r)
  }
  // planet fades and drifts up while scrolling
  const fade = Math.max(.25, 1 - scrollY / h)
  const R = Math.min(w, h) * .3, cx = w / 2 + mx * 30, cy = h / 2 + my * 30 - scrollY * .2
  g.globalAlpha = fade
  const glow = g.createRadialGradient(cx, cy, R * .9, cx, cy, R * (1.6 + .08 * Math.sin(t)))
  glow.addColorStop(0, `hsla(${HUE},100%,60%,.85)`); glow.addColorStop(1, `hsla(${HUE},100%,40%,0)`)
  g.fillStyle = glow; circle(cx, cy, R * 1.8)

  const ring = (front: boolean) => {
    for (const k of rocks) {
      const a = k.a + t * k.v
      if ((Math.sin(a) > 0) !== front) continue
      const x = Math.cos(a) * k.d * R, y = Math.sin(a) * k.d * R * .28 + k.y * R
      const near = 1 + Math.sin(a) * .4
      g.fillStyle = `hsl(${HUE},12%,${14 + near * 10}%)`
      g.beginPath()
      k.shape.forEach((m, i) => {
        const q = i / k.shape.length * 6.3 + t * k.v * 4
        g.lineTo(cx + x * .97 - y * .24 + Math.cos(q) * k.s * m * near, cy + x * .24 + y * .97 + Math.sin(q) * k.s * m * near)
      })
      g.fill()
    }
  }
  ring(false)
  g.save()
  g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.clip()
  g.fillStyle = `hsl(${HUE},70%,12%)`; g.fillRect(cx - R, cy - R, R * 2, R * 2)
  for (const s of spots) {
    const a = s.a + t * .08, depth = Math.cos(a)
    if (depth < 0) continue
    const half = Math.sqrt(1 - s.y * s.y)
    g.fillStyle = `hsla(${HUE},85%,${s.l}%,.35)`
    g.beginPath(); g.ellipse(cx + Math.sin(a) * half * R, cy + s.y * R, s.r * R * depth, s.r * R * .6, 0, 0, 6.3); g.fill()
  }
  const shade = g.createRadialGradient(cx - R * .4, cy - R * .4, R * .2, cx, cy, R)
  shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.85)')
  g.fillStyle = shade; g.fillRect(cx - R, cy - R, R * 2, R * 2)
  g.restore()
  ring(true)
  g.globalAlpha = 1
}
requestAnimationFrame(draw)

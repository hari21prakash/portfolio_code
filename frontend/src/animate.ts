import './animate.css'

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const targets = [
  'nav[aria-label="Main"] a', '#home > *', '#home > div > *', 'section > h2', 'section > div', 'section > form',
  '.card', 'section li', 'footer', 'aside a', 'main h1', 'main form', 'tbody tr'
].join(',')
const seen = new WeakSet<Element>()

const watcher = new IntersectionObserver(entries => {
  entries.filter(e => e.isIntersecting).forEach((e, i) => {
    const el = e.target as HTMLElement
    watcher.unobserve(el)
    el.style.opacity = ''
    // headings slide from the left, the photo zooms, everything else rises
    const from = el.matches('h1, h2') ? { translate: '-60px 0' }
      : el.matches('img') ? { scale: '.7' }
      : { translate: '0 40px' }
    el.animate([{ opacity: 0, filter: 'blur(6px)', ...from }, { opacity: 1, filter: 'blur(0)', translate: '0 0', scale: '1' }],
      { duration: 700, delay: Math.min(i, 10) * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })
  })
}, { threshold: .05 })

function scan() {
  document.querySelectorAll<HTMLElement>(targets).forEach(el => {
    if (seen.has(el)) return
    seen.add(el)
    el.style.opacity = '0'
    watcher.observe(el)
  })
}

if (!still) {
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true })
  scan()
}

// progress bar at the top while scrolling
const bar = document.createElement('div')
bar.id = 'progress'
document.body.append(bar)
addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight
  bar.style.scale = `${max > 0 ? scrollY / max : 0} 1`
}, { passive: true })

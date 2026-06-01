// Aireado - shared front-end (EN/DE/PL). Loaded with defer.

// scroll reveal
const io = new IntersectionObserver((es) => {
  es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } })
}, { threshold: .12 })
document.querySelectorAll('.rv').forEach((el, i) => { el.style.transitionDelay = (Math.min(i % 4, 3) * 60) + 'ms'; io.observe(el) })

// gauge count-up paired with the CSS ring draw (rests at 92)
;(function () {
  const num = document.getElementById('gnum')
  if (!num || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const target = 92, t0 = performance.now() + 350, dur = 1500
  const tick = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3)
    num.textContent = Math.round(e * target)
    if (k < 1) requestAnimationFrame(tick)
    else num.textContent = String(target)
  }
  requestAnimationFrame(tick)
})()

// inquiry form: progressive enhancement (degrades to a native POST without JS)
;(function () {
  const form = document.querySelector('.inq')
  if (!form) return
  const T = (window.AIREADO_I18N && window.AIREADO_I18N.form) || {}
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const status = document.getElementById('i-status')
    const btn = form.querySelector('button[type=submit]')
    const data = Object.fromEntries(new FormData(form).entries())
    data.consent = form.querySelector('#i-consent').checked
    status.className = 'inq-status'; status.textContent = T.sending || 'Sending...'; btn.disabled = true
    try {
      const r = await fetch('/api/inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      if (r.ok) { form.reset(); status.className = 'inq-status ok'; status.textContent = T.ok || 'Thanks, we will be in touch.' }
      else { const j = await r.json().catch(() => ({})); status.className = 'inq-status err'; status.textContent = (T.check || 'Please check: ') + ((j.errors || ['try again']).join(', ')) }
    } catch { status.className = 'inq-status err'; status.textContent = T.err || 'Network error, email us instead.' }
    btn.disabled = false
  })
})()

// ambient particle network - cheap, pointer-reactive, pauses when hidden, off for reduced-motion
;(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = document.getElementById('bg'); if (!c) return
  const ctx = c.getContext('2d'); let parts = [], raf, mouse = { x: -9999, y: -9999 }, dpr = 1
  const size = () => { dpr = Math.min(window.devicePixelRatio || 1, 1.5); c.width = innerWidth * dpr; c.height = innerHeight * dpr; c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px' }
  const init = () => { const n = Math.min(56, Math.floor(innerWidth / 26)); parts = Array.from({ length: n }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, vx: (Math.random() - .5) * .3 * dpr, vy: (Math.random() - .5) * .3 * dpr, r: (Math.random() * 1.5 + .6) * dpr })) }
  addEventListener('mousemove', e => { mouse.x = e.clientX * dpr; mouse.y = e.clientY * dpr }, { passive: true })
  addEventListener('mouseout', () => { mouse.x = mouse.y = -9999 })
  const frame = () => {
    const w = c.width, h = c.height; ctx.clearRect(0, 0, w, h); const maxD = 130 * dpr
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy
      if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1
      const dx = mouse.x - p.x, dy = mouse.y - p.y, dm = Math.hypot(dx, dy)
      if (dm < 150 * dpr && dm > 0) { p.x += dx / dm * .35; p.y += dy / dm * .35 }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fillStyle = 'rgba(200,255,94,.65)'; ctx.fill()
    }
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i], b = parts[j], d = Math.hypot(a.x - b.x, a.y - b.y)
      if (d < maxD) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = 'rgba(170,210,130,' + (.18 * (1 - d / maxD)) + ')'; ctx.lineWidth = dpr * .6; ctx.stroke() }
    }
    raf = requestAnimationFrame(frame)
  }
  const start = () => { size(); init(); cancelAnimationFrame(raf); frame() }
  addEventListener('resize', start, { passive: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else frame() })
  start()
})()

// scrollspy - highlight the nav link of the section you are in (always one active)
;(function () {
  const links = [...document.querySelectorAll('#nav a[href^="#"]:not(.btn)')]
  if (!links.length) return
  const secs = links.map(a => ({ a, el: document.getElementById(a.getAttribute('href').slice(1)) })).filter(x => x.el)
  if (!secs.length) return
  let ticking = false
  const update = () => {
    ticking = false
    const pos = scrollY + 120
    let cur = secs[0]
    for (const s of secs) { if (s.el.getBoundingClientRect().top + scrollY <= pos) cur = s }
    links.forEach(l => l.classList.remove('active'))
    cur.a.classList.add('active')
  }
  addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(update); ticking = true } }, { passive: true })
  addEventListener('resize', update, { passive: true })
  update()
})()

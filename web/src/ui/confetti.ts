import { SUITS } from './suits'

/** Pioggia di semi su un canvas. Usabile come {@attach confetti}. */
export function confetti(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}

  // Si parte dal fotogramma successivo: qui la finestra che contiene il canvas non e' ancora
  // aperta e le misure sarebbero zero.
  let frame = requestAnimationFrame(() => {
    frame = rain(canvas, ctx, (next) => { frame = next })
  })
  return () => cancelAnimationFrame(frame)
}

function rain(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, onframe: (id: number) => void): number {
  const scale = Math.min(devicePixelRatio, 2)
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  canvas.width = width * scale
  canvas.height = height * scale

  const colors = ['#fdf8ea', '#d9ae4f', '#e0465a', '#fdf8ea']
  const shapes = SUITS.slice(0, 4).map((s) => new Path2D(s.path))
  const pieces = Array.from({ length: 110 }, (_, i) => ({
    x: Math.random() * width,
    y: -30 - Math.random() * height * 0.9,
    size: 0.45 + Math.random() * 0.75,
    fall: 130 + Math.random() * 170,
    sway: 12 + Math.random() * 30,
    phase: Math.random() * 6.28,
    spin: 1.5 + Math.random() * 3.5,
    shape: shapes[i % shapes.length]!,
    color: colors[i % colors.length]!,
  }))

  const start = performance.now()
  return requestAnimationFrame(function draw(now) {
    const t = Math.max(0, now - start) / 1000
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    let visible = false
    for (const p of pieces) {
      const y = p.y + p.fall * t
      if (y > height + 30) continue
      visible = true
      const turn = p.phase + p.spin * t
      ctx.setTransform(scale, 0, 0, scale, (p.x + Math.sin(turn * 0.6) * p.sway) * scale, y * scale)
      ctx.rotate(Math.sin(turn) * 0.6)
      // Schiacciare in orizzontale fa sembrare che il pezzo giri nell'aria.
      ctx.scale(p.size * Math.cos(turn), p.size)
      ctx.translate(-12, -12)
      ctx.fillStyle = p.color
      ctx.fill(p.shape)
    }
    if (visible) onframe(requestAnimationFrame(draw))
  })
}

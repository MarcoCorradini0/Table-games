import { DECK, rank, RANKS, suitIndex, type CardId } from '../game/cards'
import { courtOf } from './courts'
import { spotsOf } from './pips'
import { SUITS } from './suits'

interface Pile { x: number; y: number }

const courts = new Map<CardId, HTMLImageElement>()

/** Da chiamare prima della cascata: su un canvas una figura non ancora pronta resterebbe bianca. */
export async function loadCourts(): Promise<void> {
  await Promise.allSettled(DECK.map(async (card) => {
    const src = courtOf(card)
    if (!src || courts.has(card)) return
    const image = new Image()
    image.src = src
    await image.decode()
    courts.set(card, image)
  }))
}

/**
 * La fine classica del solitario: dai quattro mucchi le carte saltano giù dal re all'asso, rimbalzano
 * e lasciano la scia. `piles` sono gli angoli in alto a sinistra dei mucchi; `done` arriva alla fine.
 */
export function cascade(canvas: HTMLCanvasElement, width: number, piles: Pile[], done: () => void): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return () => {} }

  const scale = Math.min(devicePixelRatio, 2)
  const height = width * 1.4
  const [stageWidth, stageHeight] = [canvas.clientWidth, canvas.clientHeight]
  canvas.width = stageWidth * scale
  canvas.height = stageHeight * scale
  ctx.scale(scale, scale)
  const put = (sprite: HTMLCanvasElement, x: number, y: number) => ctx.drawImage(sprite, x, y, width, height)

  const gravity = stageHeight * 2.6
  const flying: { sprite: HTMLCanvasElement; x: number; y: number; vx: number; vy: number }[] = []
  let launched = 0
  piles.forEach((p, suit) => put(drawCard(suit * 13 + 12, width, scale), p.x, p.y))

  function launch() {
    const suit = launched % 4
    const value = 12 - Math.floor(launched / 4)
    const { x, y } = piles[suit]!
    if (value > 0) put(drawCard(suit * 13 + value - 1, width, scale), x, y)
    const direction = Math.random() < 0.72 ? -1 : 1
    flying.push({
      sprite: drawCard(suit * 13 + value, width, scale), x, y,
      vx: direction * stageWidth * (0.22 + Math.random() * 0.5), vy: -Math.random() * stageHeight * 0.45,
    })
    launched++
  }

  // Passo fisso: la scia è uguale su uno schermo a 60 o a 120 Hz.
  const step = 1 / 60
  let [time, last, nextLaunch] = [0, performance.now(), 0]
  let frame = requestAnimationFrame(function draw(now) {
    for (time += Math.min(0.1, (now - last) / 1000); time >= step; time -= step) {
      if (launched < 52 && (nextLaunch -= step) <= 0) { launch(); nextLaunch = 0.11 }
      for (let i = flying.length - 1; i >= 0; i--) {
        const c = flying[i]!
        c.vy += gravity * step
        c.x += c.vx * step
        c.y += c.vy * step
        if (c.y > stageHeight - height) { c.y = stageHeight - height; c.vy *= -0.78 }
        put(c.sprite, c.x, c.y)
        if (c.x < -width || c.x > stageWidth) flying.splice(i, 1)
      }
    }
    last = now
    if (launched < 52 || flying.length) frame = requestAnimationFrame(draw)
    else done()
  })
  return () => cancelAnimationFrame(frame)
}

/** La stessa carta di PlayingCard.svelte, disegnata su un canvas. */
function drawCard(card: CardId, width: number, scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(width * 1.4 * scale)
  const ctx = canvas.getContext('2d')!
  // Da qui in poi la carta è larga 100, come i cqw del CSS.
  ctx.scale((width * scale) / 100, (width * scale) / 100)
  const suit = SUITS[suitIndex(card)]!
  const pip = (x: number, y: number, size: number, flipped = false) => {
    ctx.save()
    ctx.translate(x, y)
    if (flipped) ctx.rotate(Math.PI)
    ctx.scale(size / 24, size / 24)
    ctx.translate(-12, -12)
    ctx.fillStyle = suit.color
    ctx.fill(new Path2D(suit.path))
    ctx.restore()
  }
  ctx.beginPath()
  ctx.roundRect(0.75, 0.75, 98.5, 138.5, 9)
  ctx.fillStyle = '#fdf8ea'
  ctx.fill()

  const court = courts.get(card)
  if (court) {
    // Lo stesso taglio di object-fit e object-position nel CSS.
    const cut = (court.naturalHeight * 100) / 98
    ctx.save()
    ctx.clip()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(court, (court.naturalWidth - cut) * 0.65, 0, cut, court.naturalHeight, 0, 42, 100, 98)
    ctx.restore()
  }
  for (const { x, y, size, flipped } of spotsOf(card)) pip(x, y, size, flipped)

  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgb(0 0 0 / 0.3)'
  ctx.stroke()

  ctx.fillStyle = suit.color
  ctx.font = "700 40px 'Rokkitt Variable', Rockwell, Georgia, serif"
  ctx.letterSpacing = '-2.4px'
  ctx.fillText(RANKS[rank(card)]!, 9, 34)
  pip(79.5, 20.5, 25)
  return canvas
}

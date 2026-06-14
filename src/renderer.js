import { polygonArea, polygonCentroid } from './geometry.js'

const COLORS = [
  { fill: '#FFB3BA', stroke: '#FF6B7A' },
  { fill: '#BAFFC9', stroke: '#4CAF50' },
  { fill: '#BAE1FF', stroke: '#2196F3' },
  { fill: '#FFFFBA', stroke: '#FFC107' },
  { fill: '#E8BAFF', stroke: '#9C27B0' }
]

const CAKE_FILL = '#FFF3E0'
const CAKE_STROKE = '#E65100'
const CAKE_INNER = '#FFE0B2'
const CUT_LINE_COLOR = '#F44336'
const VIP_GOLD = '#FFD700'

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  drawBackground() {
    const ctx = this.ctx
    const gradient = ctx.createLinearGradient(0, 0, 0, this.canvas.height)
    gradient.addColorStop(0, '#FFF8E1')
    gradient.addColorStop(1, '#FFE0B2')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)

    ctx.strokeStyle = 'rgba(0,0,0,0.03)'
    ctx.lineWidth = 1
    const step = 40
    for (let x = 0; x < this.canvas.width; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, this.canvas.height)
      ctx.stroke()
    }
    for (let y = 0; y < this.canvas.height; y += step) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(this.canvas.width, y)
      ctx.stroke()
    }
  }

  drawCake(polygon) {
    if (!polygon || polygon.length < 3) return
    const ctx = this.ctx

    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.15)'
    ctx.shadowBlur = 12
    ctx.shadowOffsetX = 3
    ctx.shadowOffsetY = 3

    ctx.beginPath()
    ctx.moveTo(polygon[0].x, polygon[0].y)
    for (let i = 1; i < polygon.length; i++) {
      ctx.lineTo(polygon[i].x, polygon[i].y)
    }
    ctx.closePath()

    ctx.fillStyle = CAKE_FILL
    ctx.fill()
    ctx.restore()

    ctx.beginPath()
    ctx.moveTo(polygon[0].x, polygon[0].y)
    for (let i = 1; i < polygon.length; i++) {
      ctx.lineTo(polygon[i].x, polygon[i].y)
    }
    ctx.closePath()

    ctx.strokeStyle = CAKE_STROKE
    ctx.lineWidth = 3
    ctx.stroke()

    const inner = polygon.map(p => {
      const c = polygonCentroid(polygon)
      return {
        x: p.x + (c.x - p.x) * 0.15,
        y: p.y + (c.y - p.y) * 0.15
      }
    })

    ctx.beginPath()
    ctx.moveTo(inner[0].x, inner[0].y)
    for (let i = 1; i < inner.length; i++) {
      ctx.lineTo(inner[i].x, inner[i].y)
    }
    ctx.closePath()
    ctx.fillStyle = CAKE_INNER
    ctx.fill()
    ctx.strokeStyle = 'rgba(230,81,0,0.3)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  drawPieces(pieces, result) {
    if (!pieces || pieces.length === 0) return
    const ctx = this.ctx

    pieces.forEach((piece, idx) => {
      if (!piece || piece.length < 3) return
      const colorIdx = idx % COLORS.length
      const color = COLORS[colorIdx]

      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.12)'
      ctx.shadowBlur = 8
      ctx.shadowOffsetX = 2
      ctx.shadowOffsetY = 2

      ctx.beginPath()
      ctx.moveTo(piece[0].x, piece[0].y)
      for (let i = 1; i < piece.length; i++) {
        ctx.lineTo(piece[i].x, piece[i].y)
      }
      ctx.closePath()

      ctx.fillStyle = color.fill
      ctx.fill()
      ctx.restore()

      ctx.beginPath()
      ctx.moveTo(piece[0].x, piece[0].y)
      for (let i = 1; i < piece.length; i++) {
        ctx.lineTo(piece[i].x, piece[i].y)
      }
      ctx.closePath()
      ctx.strokeStyle = color.stroke
      ctx.lineWidth = 2.5
      ctx.stroke()

      const centroid = polygonCentroid(piece)
      const area = polygonArea(piece)
      const totalArea = pieces.reduce((s, p) => s + polygonArea(p), 0)
      const ratio = totalArea > 0 ? area / totalArea : 0
      const pct = Math.round(ratio * 100) + '%'

      ctx.font = 'bold 18px "Segoe UI", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = color.stroke
      ctx.fillText(pct, centroid.x, centroid.y)
    })
  }

  drawCutLine(line) {
    if (!line) return
    const ctx = this.ctx

    ctx.save()
    ctx.setLineDash([8, 4])
    ctx.strokeStyle = CUT_LINE_COLOR
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(line.startX, line.startY)
    ctx.lineTo(line.endX, line.endY)
    ctx.stroke()
    ctx.restore()

    ctx.fillStyle = CUT_LINE_COLOR
    ctx.beginPath()
    ctx.arc(line.startX, line.startY, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(line.endX, line.endY, 5, 0, Math.PI * 2)
    ctx.fill()
  }

  drawResult(result) {
    if (!result) return
    const ctx = this.ctx
    const w = this.canvas.width
    const h = this.canvas.height

    ctx.save()
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.fillRect(0, h / 2 - 50, w, 100)

    ctx.font = 'bold 36px "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if (result.match) {
      ctx.fillStyle = '#4CAF50'
      ctx.fillText('完美分切! +' + result.score + '分', w / 2, h / 2)
    } else {
      ctx.fillStyle = '#F44336'
      const hint = result.maxError !== Infinity
        ? '偏差: ' + Math.round(result.maxError * 100) + '%'
        : '切割失败'
      ctx.fillText(hint, w / 2, h / 2)
    }
    ctx.restore()
  }
}

export function resizeCanvas(canvas) {
  const container = canvas.parentElement
  if (!container) return
  const rect = container.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  const w = rect.width
  const h = rect.height

  canvas.width = w * dpr
  canvas.height = h * dpr
  canvas.style.width = w + 'px'
  canvas.style.height = h + 'px'

  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)

  canvas._logicalWidth = w
  canvas._logicalHeight = h
}

export function getCanvasCoords(canvas, e) {
  const rect = canvas.getBoundingClientRect()
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  }
}

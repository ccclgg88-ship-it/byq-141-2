import { cutPolygon, polygonArea } from './geometry.js'
import { judgeCut, generateOrder, formatRatio } from './judge.js'

const CUSTOMER_NAMES = [
  '小明', '小红', '小华', '小李', '小王', '小张', '小刘', '小陈',
  '大毛', '二毛', '阿花', '阿强', '小芳', '大壮', '翠花', '铁柱'
]

export const GAME_STATE = {
  MENU: 'menu',
  PLAYING: 'playing',
  CUTTING: 'cutting',
  JUDGING: 'judging',
  RESULT: 'result',
  GAME_OVER: 'game_over'
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.state = GAME_STATE.MENU
    this.score = 0
    this.level = 1
    this.combo = 0
    this.maxCombo = 0
    this.lives = 3
    this.currentShape = null
    this.pieces = []
    this.cutLine = null
    this.customer = null
    this.customerQueue = []
    this.result = null
    this.resultTimer = 0
    this.servedCount = 0
    this.onStateChange = null
  }

  start() {
    this.state = GAME_STATE.PLAYING
    this.score = 0
    this.level = 1
    this.combo = 0
    this.maxCombo = 0
    this.lives = 3
    this.servedCount = 0
    this.customerQueue = this.generateCustomerQueue()
    this.nextCustomer()
    this.emitChange()
  }

  generateCustomerQueue() {
    const queue = []
    const count = 5 + this.level
    for (let i = 0; i < count; i++) {
      queue.push(this.createCustomer())
    }
    return queue
  }

  createCustomer() {
    const isVIP = this.level >= 2 && Math.random() < 0.25
    const numPieces = this.level >= 4 && Math.random() < 0.3 ? 3 : 2
    const order = generateOrder(numPieces, this.level)
    const name = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)]
    return { name, isVIP, order, numPieces }
  }

  nextCustomer() {
    if (this.customerQueue.length === 0) {
      this.customerQueue = this.generateCustomerQueue()
    }
    this.customer = this.customerQueue.shift()
    this.pieces = []
    this.cutLine = null
    this.result = null
    this.currentShape = this.createCakeShape()
    this.state = GAME_STATE.PLAYING
    this.emitChange()
  }

  createCakeShape() {
    const w = this.canvas.width
    const h = this.canvas.height
    const cx = w / 2
    const cy = h / 2
    const rw = Math.min(w * 0.55, 350)
    const rh = Math.min(h * 0.45, 220)
    return [
      { x: cx - rw / 2, y: cy - rh / 2 },
      { x: cx + rw / 2, y: cy - rh / 2 },
      { x: cx + rw / 2, y: cy + rh / 2 },
      { x: cx - rw / 2, y: cy + rh / 2 }
    ]
  }

  startCut(x, y) {
    if (this.state !== GAME_STATE.PLAYING) return
    this.state = GAME_STATE.CUTTING
    this.cutLine = { startX: x, startY: y, endX: x, endY: y }
    this.emitChange()
  }

  updateCut(x, y) {
    if (this.state !== GAME_STATE.CUTTING || !this.cutLine) return
    this.cutLine.endX = x
    this.cutLine.endY = y
    this.emitChange()
  }

  finishCut() {
    if (this.state !== GAME_STATE.CUTTING || !this.cutLine) return

    const dx = this.cutLine.endX - this.cutLine.startX
    const dy = this.cutLine.endY - this.cutLine.startY
    if (Math.sqrt(dx * dx + dy * dy) < 20) {
      this.state = GAME_STATE.PLAYING
      this.cutLine = null
      this.emitChange()
      return
    }

    const lineStart = { x: this.cutLine.startX, y: this.cutLine.startY }
    const lineEnd = { x: this.cutLine.endX, y: this.cutLine.endY }

    let shapeToCut = this.currentShape
    const allPieces = []

    if (this.pieces.length > 0) {
      shapeToCut = null
    }

    if (shapeToCut) {
      const result = cutPolygon(shapeToCut, lineStart, lineEnd)
      if (result) {
        this.pieces = result
      }
    } else if (this.pieces.length === 2 && this.customer && this.customer.numPieces === 3) {
      const newPieces = []
      for (const piece of this.pieces) {
        const area = polygonArea(piece)
        const result = cutPolygon(piece, lineStart, lineEnd)
        if (result) {
          for (const p of result) {
            if (polygonArea(p) > area * 0.05) {
              newPieces.push(p)
            }
          }
        } else {
          newPieces.push(piece)
        }
      }
      if (newPieces.length >= 3) {
        newPieces.sort((a, b) => polygonArea(b) - polygonArea(a))
        this.pieces = newPieces.slice(0, 3)
      }
    }

    this.state = GAME_STATE.JUDGING
    this.cutLine = null
    this.judgeResult()
    this.emitChange()
  }

  judgeResult() {
    if (this.pieces.length < 2 || !this.customer) {
      this.state = GAME_STATE.PLAYING
      return
    }

    const result = judgeCut(this.pieces, this.customer.order, this.customer.isVIP)
    this.result = result

    if (result.match) {
      this.combo++
      if (this.combo > this.maxCombo) this.maxCombo = this.combo
      const comboBonus = Math.floor(this.combo * 5)
      const vipBonus = this.customer.isVIP ? 20 : 0
      this.score += result.score + comboBonus + vipBonus
      this.servedCount++
      if (this.servedCount % 5 === 0) {
        this.level++
      }
    } else {
      this.combo = 0
      this.lives--
    }

    this.state = GAME_STATE.RESULT
    this.resultTimer = Date.now()

    setTimeout(() => {
      if (this.lives <= 0) {
        this.state = GAME_STATE.GAME_OVER
        this.emitChange()
      } else {
        this.nextCustomer()
      }
    }, result.match ? 1500 : 2000)

    this.emitChange()
  }

  getCustomerDisplay() {
    if (!this.customer) return null
    return {
      name: this.customer.name,
      isVIP: this.customer.isVIP,
      label: this.customer.order.label,
      ratios: this.customer.order.ratios.map(r => formatRatio(r)),
      numPieces: this.customer.numPieces
    }
  }

  getQueueDisplay() {
    return this.customerQueue.slice(0, 3).map(c => ({
      name: c.name,
      isVIP: c.isVIP,
      label: c.order.label
    }))
  }

  emitChange() {
    if (this.onStateChange) {
      this.onStateChange({
        state: this.state,
        score: this.score,
        level: this.level,
        combo: this.combo,
        lives: this.lives,
        customer: this.getCustomerDisplay(),
        queue: this.getQueueDisplay(),
        result: this.result
      })
    }
  }
}

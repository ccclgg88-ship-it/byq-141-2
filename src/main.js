import { Game, GAME_STATE } from './game.js'
import { Renderer, resizeCanvas, getCanvasCoords } from './renderer.js'
import './style.css'

const canvas = document.getElementById('game-canvas')
const startScreen = document.getElementById('start-screen')
const startBtn = document.getElementById('start-btn')
const scoreEl = document.getElementById('score')
const levelEl = document.getElementById('level')
const comboEl = document.getElementById('combo')
const currentCustomerEl = document.getElementById('current-customer')
const queueEl = document.getElementById('customer-queue')
const messageOverlay = document.getElementById('message-overlay')

const game = new Game(canvas)
const renderer = new Renderer(canvas)

game.onStateChange = updateUI

function init() {
  resizeCanvas(canvas)
  game.canvas = canvas
  game.ctx = canvas.getContext('2d')
  renderLoop()
}

function renderLoop() {
  renderer.clear()
  renderer.drawBackground()

  if (game.state === GAME_STATE.PLAYING || game.state === GAME_STATE.CUTTING) {
    if (game.pieces.length > 0) {
      renderer.drawPieces(game.pieces, null)
    } else if (game.currentShape) {
      renderer.drawCake(game.currentShape)
    }
    if (game.cutLine) {
      renderer.drawCutLine(game.cutLine)
    }
  } else if (game.state === GAME_STATE.JUDGING || game.state === GAME_STATE.RESULT) {
    renderer.drawPieces(game.pieces, game.result)
    renderer.drawResult(game.result)
  } else if (game.state === GAME_STATE.GAME_OVER) {
    renderer.drawPieces(game.pieces, game.result)
    showGameOver()
  }

  requestAnimationFrame(renderLoop)
}

function updateUI(state) {
  scoreEl.textContent = state.score
  levelEl.textContent = state.level
  comboEl.textContent = state.combo

  if (state.customer) {
    const vip = state.customer.isVIP ? '👑 VIP ' : ''
    currentCustomerEl.innerHTML =
      '<div class="customer-card' + (state.customer.isVIP ? ' vip' : '') + '">' +
      '<div class="customer-name">' + vip + state.customer.name + '</div>' +
      '<div class="customer-order">需要: ' + state.customer.label + '</div>' +
      '<div class="customer-ratio">' + state.customer.ratios.join(' / ') + '</div>' +
      '</div>'
  }

  if (state.queue && state.queue.length > 0) {
    queueEl.innerHTML = state.queue.map(c =>
      '<div class="queue-item' + (c.isVIP ? ' vip' : '') + '">' +
      (c.isVIP ? '👑 ' : '') + c.name + ' (' + c.label + ')' +
      '</div>'
    ).join('')
  }
}

function showGameOver() {
  messageOverlay.classList.remove('hidden')
  messageOverlay.innerHTML =
    '<div class="game-over">' +
    '<h2>游戏结束</h2>' +
    '<p>最终得分: ' + game.score + '</p>' +
    '<p>最高连击: ' + game.maxCombo + '</p>' +
    '<button id="restart-btn">再来一局</button>' +
    '</div>'
  document.getElementById('restart-btn').addEventListener('click', () => {
    messageOverlay.classList.add('hidden')
    messageOverlay.innerHTML = ''
    startScreen.classList.add('hidden')
    game.start()
  })
}

startBtn.addEventListener('click', () => {
  startScreen.classList.add('hidden')
  game.start()
})

canvas.addEventListener('mousedown', (e) => {
  const pos = getCanvasCoords(canvas, e)
  game.startCut(pos.x, pos.y)
})

canvas.addEventListener('mousemove', (e) => {
  const pos = getCanvasCoords(canvas, e)
  game.updateCut(pos.x, pos.y)
})

canvas.addEventListener('mouseup', () => {
  game.finishCut()
})

canvas.addEventListener('touchstart', (e) => {
  e.preventDefault()
  const touch = e.touches[0]
  const pos = getCanvasCoords(canvas, touch)
  game.startCut(pos.x, pos.y)
}, { passive: false })

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault()
  const touch = e.touches[0]
  const pos = getCanvasCoords(canvas, touch)
  game.updateCut(pos.x, pos.y)
}, { passive: false })

canvas.addEventListener('touchend', (e) => {
  e.preventDefault()
  game.finishCut()
}, { passive: false })

window.addEventListener('resize', () => {
  resizeCanvas(canvas)
  if (game.state !== GAME_STATE.MENU && game.currentShape) {
    game.currentShape = game.createCakeShape()
  }
})

init()

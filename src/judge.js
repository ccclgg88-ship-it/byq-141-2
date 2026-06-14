import { polygonArea } from './geometry.js'

export const DEFAULT_TOLERANCE = 0.15
export const VIP_TOLERANCE_FACTOR = 0.5

export function getTolerance(isVIP) {
  return isVIP ? DEFAULT_TOLERANCE * VIP_TOLERANCE_FACTOR : DEFAULT_TOLERANCE
}

export function calculateRatios(pieces) {
  if (!pieces || pieces.length === 0) return []
  const areas = pieces.map(p => polygonArea(p))
  const total = areas.reduce((a, b) => a + b, 0)
  if (total < 1e-10) return areas.map(() => 0)
  return areas.map(a => a / total)
}

export function matchOrder(actualRatios, orderRatios, isVIP = false) {
  if (!actualRatios || !orderRatios) return { match: false, score: 0, maxError: Infinity }
  if (actualRatios.length !== orderRatios.length) {
    return { match: false, score: 0, maxError: Infinity }
  }

  const tolerance = getTolerance(isVIP)
  let maxError = 0
  let totalError = 0

  for (let i = 0; i < orderRatios.length; i++) {
    const err = Math.abs(actualRatios[i] - orderRatios[i])
    totalError += err
    if (err > maxError) maxError = err
  }

  const match = maxError <= tolerance
  const score = match ? Math.max(0, Math.round((1 - totalError) * 100)) : 0

  return { match, score, maxError, tolerance }
}

export function judgeCut(pieces, order, isVIP = false) {
  if (!pieces || pieces.length < 2) {
    return { match: false, score: 0, maxError: Infinity, ratios: [], tolerance: getTolerance(isVIP) }
  }

  const ratios = calculateRatios(pieces)
  const result = matchOrder(ratios, order.ratios, isVIP)

  return { ...result, ratios }
}

export function generateOrder(numPieces, level) {
  const templates = getTemplates(numPieces, level)
  const idx = Math.floor(Math.random() * templates.length)
  return templates[idx]
}

function getTemplates(numPieces, level) {
  if (numPieces === 2) {
    const basic = [
      { ratios: [0.5, 0.5], label: '1:1' },
      { ratios: [1 / 3, 2 / 3], label: '1:2' },
      { ratios: [2 / 3, 1 / 3], label: '2:1' },
      { ratios: [0.25, 0.75], label: '1:3' },
      { ratios: [0.75, 0.25], label: '3:1' },
      { ratios: [0.4, 0.6], label: '2:3' },
      { ratios: [0.6, 0.4], label: '3:2' },
    ]
    const hard = [
      { ratios: [1 / 5, 4 / 5], label: '1:4' },
      { ratios: [2 / 5, 3 / 5], label: '2:3' },
      { ratios: [3 / 5, 2 / 5], label: '3:2' },
      { ratios: [1 / 6, 5 / 6], label: '1:5' },
    ]
    if (level <= 3) return basic.slice(0, 4)
    if (level <= 6) return basic
    return [...basic, ...hard]
  }
  if (numPieces === 3) {
    return [
      { ratios: [1 / 3, 1 / 3, 1 / 3], label: '1:1:1' },
      { ratios: [0.5, 0.25, 0.25], label: '2:1:1' },
      { ratios: [0.25, 0.5, 0.25], label: '1:2:1' },
      { ratios: [0.25, 0.25, 0.5], label: '1:1:2' },
    ]
  }
  return [{ ratios: [0.5, 0.5], label: '1:1' }]
}

export function formatRatio(ratio) {
  return Math.round(ratio * 100) + '%'
}

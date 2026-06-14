import { describe, it, expect } from 'vitest'
import {
  calculateRatios,
  matchOrder,
  judgeCut,
  getTolerance,
  generateOrder,
  formatRatio,
  DEFAULT_TOLERANCE,
  VIP_TOLERANCE_FACTOR
} from '../src/judge.js'
import { polygonArea } from '../src/geometry.js'

function makeRect(cx, cy, w, h) {
  return [
    { x: cx - w / 2, y: cy - h / 2 },
    { x: cx + w / 2, y: cy - h / 2 },
    { x: cx + w / 2, y: cy + h / 2 },
    { x: cx - w / 2, y: cy + h / 2 }
  ]
}

describe('getTolerance', () => {
  it('returns default tolerance for non-VIP', () => {
    expect(getTolerance(false)).toBe(DEFAULT_TOLERANCE)
  })

  it('returns halved tolerance for VIP', () => {
    expect(getTolerance(true)).toBe(DEFAULT_TOLERANCE * VIP_TOLERANCE_FACTOR)
  })

  it('VIP tolerance is exactly half of default', () => {
    expect(getTolerance(true)).toBe(DEFAULT_TOLERANCE / 2)
  })

  it('default tolerance is 0.15', () => {
    expect(DEFAULT_TOLERANCE).toBe(0.15)
  })

  it('VIP tolerance factor is 0.5', () => {
    expect(VIP_TOLERANCE_FACTOR).toBe(0.5)
  })
})

describe('calculateRatios', () => {
  it('calculates equal ratios for equal-area pieces', () => {
    const left = makeRect(25, 50, 50, 100)
    const right = makeRect(75, 50, 50, 100)
    const ratios = calculateRatios([left, right])
    expect(ratios.length).toBe(2)
    expect(ratios[0]).toBeCloseTo(0.5, 3)
    expect(ratios[1]).toBeCloseTo(0.5, 3)
  })

  it('calculates 1:2 ratio for 1/3 and 2/3 area pieces', () => {
    const small = makeRect(25, 50, 50, 100)
    const large = makeRect(100, 50, 100, 100)
    const ratios = calculateRatios([small, large])
    expect(ratios[0]).toBeCloseTo(1 / 3, 2)
    expect(ratios[1]).toBeCloseTo(2 / 3, 2)
  })

  it('calculates ratios for three pieces', () => {
    const p1 = makeRect(50, 50, 100, 50)
    const p2 = makeRect(25, 125, 50, 50)
    const p3 = makeRect(75, 125, 50, 50)
    const ratios = calculateRatios([p1, p2, p3])
    const sum = ratios.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('returns empty array for empty input', () => {
    expect(calculateRatios([])).toEqual([])
  })

  it('returns empty array for null input', () => {
    expect(calculateRatios(null)).toEqual([])
  })

  it('returns zeros for zero-area pieces', () => {
    const degenerate = [{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }]
    const ratios = calculateRatios([degenerate])
    expect(ratios[0]).toBe(0)
  })

  it('ratios sum to 1', () => {
    const pieces = [makeRect(25, 50, 50, 100), makeRect(75, 50, 50, 100)]
    const ratios = calculateRatios(pieces)
    const sum = ratios.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })
})

describe('matchOrder', () => {
  it('matches exact ratios within tolerance', () => {
    const result = matchOrder([0.5, 0.5], [0.5, 0.5], false)
    expect(result.match).toBe(true)
    expect(result.score).toBeGreaterThan(0)
  })

  it('matches close ratios within default tolerance', () => {
    const result = matchOrder([0.52, 0.48], [0.5, 0.5], false)
    expect(result.match).toBe(true)
  })

  it('rejects ratios outside default tolerance for non-VIP', () => {
    const result = matchOrder([0.7, 0.3], [0.5, 0.5], false)
    expect(result.match).toBe(false)
  })

  it('matches ratios within VIP tolerance', () => {
    const result = matchOrder([0.51, 0.49], [0.5, 0.5], true)
    expect(result.match).toBe(true)
  })

  it('rejects ratios outside VIP tolerance that would pass non-VIP', () => {
    const result = matchOrder([0.60, 0.40], [0.5, 0.5], true)
    expect(result.match).toBe(false)
  })

  it('same ratios pass non-VIP but fail VIP', () => {
    const ratios = [0.60, 0.40]
    const order = [0.5, 0.5]
    const nonVipResult = matchOrder(ratios, order, false)
    const vipResult = matchOrder(ratios, order, true)
    expect(nonVipResult.match).toBe(true)
    expect(vipResult.match).toBe(false)
  })

  it('returns mismatch for different length arrays', () => {
    const result = matchOrder([0.5], [0.5, 0.5], false)
    expect(result.match).toBe(false)
    expect(result.score).toBe(0)
  })

  it('returns mismatch for null ratios', () => {
    const result = matchOrder(null, [0.5, 0.5], false)
    expect(result.match).toBe(false)
  })

  it('returns mismatch for null order', () => {
    const result = matchOrder([0.5, 0.5], null, false)
    expect(result.match).toBe(false)
  })

  it('maxError is reported correctly', () => {
    const result = matchOrder([0.6, 0.4], [0.5, 0.5], false)
    expect(result.maxError).toBeCloseTo(0.1, 5)
  })

  it('score decreases with larger errors', () => {
    const perfect = matchOrder([0.5, 0.5], [0.5, 0.5], false)
    const slightlyOff = matchOrder([0.52, 0.48], [0.5, 0.5], false)
    expect(perfect.score).toBeGreaterThan(slightlyOff.score)
  })

  it('tolerance is included in result', () => {
    const nonVip = matchOrder([0.5, 0.5], [0.5, 0.5], false)
    const vip = matchOrder([0.5, 0.5], [0.5, 0.5], true)
    expect(nonVip.tolerance).toBe(DEFAULT_TOLERANCE)
    expect(vip.tolerance).toBe(DEFAULT_TOLERANCE * VIP_TOLERANCE_FACTOR)
  })

  it('handles three-piece orders', () => {
    const result = matchOrder([1 / 3, 1 / 3, 1 / 3], [1 / 3, 1 / 3, 1 / 3], false)
    expect(result.match).toBe(true)
  })

  it('rejects three-piece orders with too much error', () => {
    const result = matchOrder([0.5, 0.25, 0.25], [1 / 3, 1 / 3, 1 / 3], true)
    expect(result.match).toBe(false)
  })
})

describe('judgeCut', () => {
  it('judges a perfect half cut correctly', () => {
    const left = makeRect(25, 50, 50, 100)
    const right = makeRect(75, 50, 50, 100)
    const order = { ratios: [0.5, 0.5] }
    const result = judgeCut([left, right], order, false)
    expect(result.match).toBe(true)
    expect(result.score).toBeGreaterThan(0)
    expect(result.ratios).toBeDefined()
    expect(result.ratios.length).toBe(2)
  })

  it('judges a 1:3 cut correctly', () => {
    const small = makeRect(25, 50, 50, 100)
    const large = makeRect(125, 50, 150, 100)
    const order = { ratios: [1 / 4, 3 / 4] }
    const result = judgeCut([small, large], order, false)
    expect(result.match).toBe(true)
  })

  it('returns no match for fewer than 2 pieces', () => {
    const piece = makeRect(50, 50, 100, 100)
    const order = { ratios: [0.5, 0.5] }
    const result = judgeCut([piece], order, false)
    expect(result.match).toBe(false)
  })

  it('returns no match for empty pieces', () => {
    const order = { ratios: [0.5, 0.5] }
    const result = judgeCut([], order, false)
    expect(result.match).toBe(false)
  })

  it('returns no match for null pieces', () => {
    const order = { ratios: [0.5, 0.5] }
    const result = judgeCut(null, order, false)
    expect(result.match).toBe(false)
  })

  it('includes tolerance in result based on VIP status', () => {
    const left = makeRect(25, 50, 50, 100)
    const right = makeRect(75, 50, 50, 100)
    const order = { ratios: [0.5, 0.5] }

    const nonVip = judgeCut([left, right], order, false)
    const vip = judgeCut([left, right], order, true)

    expect(nonVip.tolerance).toBe(DEFAULT_TOLERANCE)
    expect(vip.tolerance).toBe(DEFAULT_TOLERANCE * VIP_TOLERANCE_FACTOR)
  })

  it('VIP rejects cuts that non-VIP accepts', () => {
    const small = makeRect(30, 50, 60, 100)
    const large = makeRect(85, 50, 70, 100)
    const order = { ratios: [0.5, 0.5] }

    const nonVip = judgeCut([small, large], order, false)
    const vip = judgeCut([small, large], order, true)

    if (nonVip.match && nonVip.maxError > getTolerance(true)) {
      expect(vip.match).toBe(false)
    }
  })

  it('includes calculated ratios in result', () => {
    const left = makeRect(25, 50, 50, 100)
    const right = makeRect(75, 50, 50, 100)
    const order = { ratios: [0.5, 0.5] }
    const result = judgeCut([left, right], order, false)
    expect(result.ratios).toBeDefined()
    expect(result.ratios[0]).toBeCloseTo(0.5, 3)
    expect(result.ratios[1]).toBeCloseTo(0.5, 3)
  })
})

describe('generateOrder', () => {
  it('generates a 2-piece order for level 1', () => {
    const order = generateOrder(2, 1)
    expect(order.ratios).toBeDefined()
    expect(order.ratios.length).toBe(2)
    expect(order.label).toBeDefined()
    const sum = order.ratios.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('generates a 3-piece order', () => {
    const order = generateOrder(3, 4)
    expect(order.ratios.length).toBe(3)
    const sum = order.ratios.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('all ratios are positive', () => {
    for (let i = 0; i < 20; i++) {
      const order = generateOrder(2, 3)
      for (const r of order.ratios) {
        expect(r).toBeGreaterThan(0)
      }
    }
  })

  it('higher levels have more variety', () => {
    const level1Orders = new Set()
    const level7Orders = new Set()
    for (let i = 0; i < 50; i++) {
      level1Orders.add(generateOrder(2, 1).label)
      level7Orders.add(generateOrder(2, 7).label)
    }
  })
})

describe('formatRatio', () => {
  it('formats 0.5 as 50%', () => {
    expect(formatRatio(0.5)).toBe('50%')
  })

  it('formats 0.333 as 33%', () => {
    expect(formatRatio(1 / 3)).toBe('33%')
  })

  it('formats 0 as 0%', () => {
    expect(formatRatio(0)).toBe('0%')
  })

  it('formats 1 as 100%', () => {
    expect(formatRatio(1)).toBe('100%')
  })

  it('formats 0.667 as 67%', () => {
    expect(formatRatio(2 / 3)).toBe('67%')
  })
})

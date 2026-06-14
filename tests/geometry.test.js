import { describe, it, expect } from 'vitest'
import {
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  cutPolygon,
  sideOfLine,
  lineIntersection,
  polygonBounds
} from '../src/geometry.js'

describe('sideOfLine', () => {
  it('returns positive for points on the left of a left-to-right line', () => {
    const result = sideOfLine({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 5 })
    expect(result).toBeGreaterThan(0)
  })

  it('returns negative for points on the right of a left-to-right line', () => {
    const result = sideOfLine({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: -5 })
    expect(result).toBeLessThan(0)
  })

  it('returns zero for points on the line', () => {
    const result = sideOfLine({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 0 })
    expect(result).toBe(0)
  })

  it('works with vertical line', () => {
    const left = sideOfLine({ x: 5, y: 0 }, { x: 5, y: 10 }, { x: 0, y: 5 })
    const right = sideOfLine({ x: 5, y: 0 }, { x: 5, y: 10 }, { x: 10, y: 5 })
    expect(left).toBeGreaterThan(0)
    expect(right).toBeLessThan(0)
  })
})

describe('lineIntersection', () => {
  it('finds intersection of two crossing segments', () => {
    const result = lineIntersection(
      { x: 0, y: 0 }, { x: 10, y: 10 },
      { x: 0, y: 10 }, { x: 10, y: 0 }
    )
    expect(result).not.toBeNull()
    expect(result.x).toBeCloseTo(5, 5)
    expect(result.y).toBeCloseTo(5, 5)
  })

  it('returns null for parallel lines', () => {
    const result = lineIntersection(
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 0, y: 5 }, { x: 10, y: 5 }
    )
    expect(result).toBeNull()
  })

  it('returns null for non-intersecting segments', () => {
    const result = lineIntersection(
      { x: 0, y: 0 }, { x: 5, y: 5 },
      { x: 10, y: 10 }, { x: 15, y: 15 }
    )
    expect(result).toBeNull()
  })

  it('finds intersection at segment endpoint', () => {
    const result = lineIntersection(
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 5, y: -5 }, { x: 5, y: 0 }
    )
    expect(result).not.toBeNull()
    expect(result.x).toBeCloseTo(5, 5)
    expect(result.y).toBeCloseTo(0, 5)
  })

  it('handles collinear overlapping lines as null', () => {
    const result = lineIntersection(
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 5, y: 0 }, { x: 15, y: 0 }
    )
    expect(result).toBeNull()
  })
})

describe('pointInPolygon', () => {
  const square = [
    { x: 0, y: 0 }, { x: 10, y: 0 },
    { x: 10, y: 10 }, { x: 0, y: 10 }
  ]

  it('returns true for a point inside the polygon', () => {
    expect(pointInPolygon({ x: 5, y: 5 }, square)).toBe(true)
  })

  it('returns false for a point outside the polygon', () => {
    expect(pointInPolygon({ x: 15, y: 5 }, square)).toBe(false)
  })

  it('returns false for a point to the left of the polygon', () => {
    expect(pointInPolygon({ x: -5, y: 5 }, square)).toBe(false)
  })

  it('returns false for a point above the polygon', () => {
    expect(pointInPolygon({ x: 5, y: -5 }, square)).toBe(false)
  })

  it('returns false for a point below the polygon', () => {
    expect(pointInPolygon({ x: 5, y: 15 }, square)).toBe(false)
  })

  it('handles triangle', () => {
    const tri = [
      { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }
    ]
    expect(pointInPolygon({ x: 5, y: 3 }, tri)).toBe(true)
    expect(pointInPolygon({ x: 0, y: 10 }, tri)).toBe(false)
  })

  it('handles concave polygon', () => {
    const concave = [
      { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 },
      { x: 5, y: 5 }, { x: 0, y: 10 }
    ]
    expect(pointInPolygon({ x: 2, y: 2 }, concave)).toBe(true)
    expect(pointInPolygon({ x: 5, y: 8 }, concave)).toBe(false)
  })

  it('handles pentagon', () => {
    const pentagon = [
      { x: 50, y: 0 }, { x: 100, y: 38 }, { x: 81, y: 98 },
      { x: 19, y: 98 }, { x: 0, y: 38 }
    ]
    expect(pointInPolygon({ x: 50, y: 50 }, pentagon)).toBe(true)
    expect(pointInPolygon({ x: 50, y: 100 }, pentagon)).toBe(false)
  })
})

describe('polygonArea', () => {
  it('calculates area of a unit square', () => {
    const square = [
      { x: 0, y: 0 }, { x: 1, y: 0 },
      { x: 1, y: 1 }, { x: 0, y: 1 }
    ]
    expect(polygonArea(square)).toBeCloseTo(1, 5)
  })

  it('calculates area of a rectangle', () => {
    const rect = [
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 10, y: 5 }, { x: 0, y: 5 }
    ]
    expect(polygonArea(rect)).toBeCloseTo(50, 5)
  })

  it('calculates area of a right triangle', () => {
    const tri = [
      { x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }
    ]
    expect(polygonArea(tri)).toBeCloseTo(6, 5)
  })

  it('calculates area regardless of vertex order (CW vs CCW)', () => {
    const cw = [
      { x: 0, y: 0 }, { x: 0, y: 10 },
      { x: 10, y: 10 }, { x: 10, y: 0 }
    ]
    const ccw = [
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 10, y: 10 }, { x: 0, y: 10 }
    ]
    expect(polygonArea(cw)).toBeCloseTo(polygonArea(ccw), 5)
    expect(polygonArea(cw)).toBeCloseTo(100, 5)
  })

  it('calculates area of a pentagon', () => {
    const pentagon = [
      { x: 0, y: 0 }, { x: 4, y: 0 }, { x: 6, y: 3 },
      { x: 3, y: 6 }, { x: -1, y: 4 }
    ]
    const area = polygonArea(pentagon)
    expect(area).toBeGreaterThan(0)
    expect(area).toBeCloseTo(28.5, 0)
  })
})

describe('polygonCentroid', () => {
  it('finds centroid of a square', () => {
    const square = [
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 10, y: 10 }, { x: 0, y: 10 }
    ]
    const c = polygonCentroid(square)
    expect(c.x).toBeCloseTo(5, 5)
    expect(c.y).toBeCloseTo(5, 5)
  })

  it('finds centroid of a rectangle', () => {
    const rect = [
      { x: 0, y: 0 }, { x: 20, y: 0 },
      { x: 20, y: 10 }, { x: 0, y: 10 }
    ]
    const c = polygonCentroid(rect)
    expect(c.x).toBeCloseTo(10, 5)
    expect(c.y).toBeCloseTo(5, 5)
  })

  it('finds centroid of a triangle', () => {
    const tri = [
      { x: 0, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 6 }
    ]
    const c = polygonCentroid(tri)
    expect(c.x).toBeCloseTo(3, 5)
    expect(c.y).toBeCloseTo(2, 5)
  })
})

describe('cutPolygon', () => {
  const square = [
    { x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 100, y: 100 }, { x: 0, y: 100 }
  ]

  it('cuts a square in half vertically', () => {
    const result = cutPolygon(square, { x: 50, y: -10 }, { x: 50, y: 110 })
    expect(result).not.toBeNull()
    expect(result.length).toBe(2)
    const leftArea = polygonArea(result[0])
    const rightArea = polygonArea(result[1])
    expect(leftArea).toBeCloseTo(rightArea, 0)
    expect(leftArea + rightArea).toBeCloseTo(10000, 0)
  })

  it('cuts a square in half horizontally', () => {
    const result = cutPolygon(square, { x: -10, y: 50 }, { x: 110, y: 50 })
    expect(result).not.toBeNull()
    expect(result.length).toBe(2)
    const topArea = polygonArea(result[0])
    const botArea = polygonArea(result[1])
    expect(topArea).toBeCloseTo(botArea, 0)
  })

  it('cuts a square into 1:3 ratio with vertical line at 25%', () => {
    const result = cutPolygon(square, { x: 25, y: -10 }, { x: 25, y: 110 })
    expect(result).not.toBeNull()
    const leftArea = polygonArea(result[0])
    const rightArea = polygonArea(result[1])
    const total = leftArea + rightArea
    const leftRatio = leftArea / total
    expect(leftRatio).toBeCloseTo(0.25, 1)
  })

  it('cuts with a diagonal line', () => {
    const result = cutPolygon(square, { x: 0, y: 0 }, { x: 100, y: 100 })
    expect(result).not.toBeNull()
    expect(result.length).toBe(2)
    const totalArea = polygonArea(result[0]) + polygonArea(result[1])
    expect(totalArea).toBeCloseTo(10000, 0)
  })

  it('returns null when line does not intersect polygon', () => {
    const result = cutPolygon(square, { x: -10, y: -10 }, { x: 110, y: -10 })
    expect(result).toBeNull()
  })

  it('returns null when line only touches one edge (tangent)', () => {
    const result = cutPolygon(square, { x: -10, y: 0 }, { x: 110, y: 0 })
    expect(result).toBeNull()
  })

  it('handles triangle cutting', () => {
    const tri = [
      { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 100 }
    ]
    const result = cutPolygon(tri, { x: 50, y: -10 }, { x: 50, y: 110 })
    expect(result).not.toBeNull()
    expect(result.length).toBe(2)
    const totalArea = polygonArea(result[0]) + polygonArea(result[1])
    const originalArea = polygonArea(tri)
    expect(totalArea).toBeCloseTo(originalArea, 0)
  })

  it('preserves total area after cutting', () => {
    const originalArea = polygonArea(square)
    const result = cutPolygon(square, { x: 30, y: -10 }, { x: 70, y: 110 })
    expect(result).not.toBeNull()
    const totalArea = polygonArea(result[0]) + polygonArea(result[1])
    expect(totalArea).toBeCloseTo(originalArea, 0)
  })

  it('cuts at 1/3 point', () => {
    const result = cutPolygon(square, { x: 100 / 3, y: -10 }, { x: 100 / 3, y: 110 })
    expect(result).not.toBeNull()
    const leftArea = polygonArea(result[0])
    const rightArea = polygonArea(result[1])
    const total = leftArea + rightArea
    expect(leftArea / total).toBeCloseTo(1 / 3, 1)
    expect(rightArea / total).toBeCloseTo(2 / 3, 1)
  })
})

describe('polygonBounds', () => {
  it('calculates bounding box of a square', () => {
    const square = [
      { x: 10, y: 20 }, { x: 50, y: 20 },
      { x: 50, y: 60 }, { x: 10, y: 60 }
    ]
    const bounds = polygonBounds(square)
    expect(bounds.minX).toBe(10)
    expect(bounds.maxX).toBe(50)
    expect(bounds.minY).toBe(20)
    expect(bounds.maxY).toBe(60)
  })

  it('calculates bounding box of a triangle', () => {
    const tri = [
      { x: 5, y: 0 }, { x: 15, y: 0 }, { x: 10, y: 10 }
    ]
    const bounds = polygonBounds(tri)
    expect(bounds.minX).toBe(5)
    expect(bounds.maxX).toBe(15)
    expect(bounds.minY).toBe(0)
    expect(bounds.maxY).toBe(10)
  })
})

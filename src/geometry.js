export function sideOfLine(lineStart, lineEnd, point) {
  return (lineEnd.x - lineStart.x) * (point.y - lineStart.y) -
    (lineEnd.y - lineStart.y) * (point.x - lineStart.x)
}

export function lineIntersection(p1, p2, p3, p4) {
  const d1x = p2.x - p1.x
  const d1y = p2.y - p1.y
  const d2x = p4.x - p3.x
  const d2y = p4.y - p3.y
  const denom = d1x * d2y - d1y * d2x
  if (Math.abs(denom) < 1e-10) return null
  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom
  const u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: p1.x + t * d1x, y: p1.y + t * d1y }
  }
  return null
}

export function pointInPolygon(point, polygon) {
  let inside = false
  const n = polygon.length
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y
    const xj = polygon[j].x, yj = polygon[j].y
    if ((yi > point.y) !== (yj > point.y) &&
      point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

export function polygonArea(polygon) {
  let area = 0
  const n = polygon.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    area += polygon[i].x * polygon[j].y
    area -= polygon[j].x * polygon[i].y
  }
  return Math.abs(area) / 2
}

export function polygonCentroid(polygon) {
  const n = polygon.length
  let cx = 0, cy = 0
  for (let i = 0; i < n; i++) {
    cx += polygon[i].x
    cy += polygon[i].y
  }
  return { x: cx / n, y: cy / n }
}

export function cutPolygon(polygon, lineStart, lineEnd) {
  const left = []
  const right = []
  const n = polygon.length

  for (let i = 0; i < n; i++) {
    const curr = polygon[i]
    const next = polygon[(i + 1) % n]

    const currSide = sideOfLine(lineStart, lineEnd, curr)
    const nextSide = sideOfLine(lineStart, lineEnd, next)

    if (currSide > 0) {
      left.push({ x: curr.x, y: curr.y })
    } else if (currSide < 0) {
      right.push({ x: curr.x, y: curr.y })
    } else {
      left.push({ x: curr.x, y: curr.y })
      right.push({ x: curr.x, y: curr.y })
    }

    if ((currSide > 0 && nextSide < 0) || (currSide < 0 && nextSide > 0)) {
      const inter = lineSegmentIntersection(lineStart, lineEnd, curr, next)
      if (inter) {
        left.push(inter)
        right.push({ x: inter.x, y: inter.y })
      }
    }
  }

  if (left.length < 3 || right.length < 3) return null

  if (!validatePolygon(left) || !validatePolygon(right)) return null

  return [left, right]
}

function lineSegmentIntersection(lineStart, lineEnd, segStart, segEnd) {
  const d1x = lineEnd.x - lineStart.x
  const d1y = lineEnd.y - lineStart.y
  const d2x = segEnd.x - segStart.x
  const d2y = segEnd.y - segStart.y
  const denom = d1x * d2y - d1y * d2x
  if (Math.abs(denom) < 1e-10) return null

  const t = ((segStart.x - lineStart.x) * d2y - (segStart.y - lineStart.y) * d2x) / denom
  const u = ((segStart.x - lineStart.x) * d1y - (segStart.y - lineStart.y) * d1x) / denom

  if (u >= -1e-10 && u <= 1 + 1e-10) {
    return { x: segStart.x + u * d2x, y: segStart.y + u * d2y }
  }
  return null
}

function validatePolygon(polygon) {
  if (polygon.length < 3) return false
  const area = polygonArea(polygon)
  return area > 1e-6
}

export function polygonBounds(polygon) {
  let minX = Infinity, minY = Infinity
  let maxX = -Infinity, maxY = -Infinity
  for (const p of polygon) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}

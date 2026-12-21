import { avatarOf } from './avatars.mjs'
/* ==========================================================================
   แข่งข้ามเวลา — Horizontal 0–40 Era-Crossing SVG Board & Scoreboard Overlay
   Uses site/rules.mjs (games, leader, square, next) as single source of truth
   ========================================================================== */

import { games, leader, square, next as nextRule } from './rules.mjs'
import { PLAYER_PALETTE } from './lobby-ui.mjs'

export const MAX_TILE = 40
const BOARD_W = 2000
const BOARD_H = 470

function audio() {
  return window.TimeRaceAudio
}

export function prefersReducedMotion() {
  return Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function getInitialChar(name) {
  const clean = String(name || '').trim()
  if (!clean) return '?'
  return Array.from(clean)[0].toUpperCase()
}

export function getSeatBase(players) {
  return players.some(p => p.seat === 0) ? 0 : 1
}

export function getPlayerStyle(player, players, fallbackIdx = 0) {
  const base = getSeatBase(players)
  const rawIdx = typeof player?.seat === 'number' ? player.seat - base : fallbackIdx
  const idx = ((rawIdx % PLAYER_PALETTE.length) + PLAYER_PALETTE.length) % PLAYER_PALETTE.length
  const spec = PLAYER_PALETTE[idx]
  const av = avatarOf(player)
  return {
    ...spec,
    shape: 'circle',
    dashed: false,
    color: av.color,
    short: av.icon
  }
}

export function getTokenClass(shape, extra = '') {
  let cls = 'token'
  if (shape === 'square') cls += ' token--square'
  else if (shape === 'hex') cls += ' token--hex'
  else if (shape === 'shield') cls += ' token--shield'
  if (extra) cls += ' ' + extra
  return cls
}

export function renderHtmlToken(player, players, extra = '') {
  const st = getPlayerStyle(player, players)
  const dashedStyle = st.dashed ? 'box-shadow:0 0 0 2px #fff, 0 0 0 4px ' + st.color + ';' : ''
  return (
    '<span class="' + getTokenClass(st.shape, extra) + '" style="background:' + st.color + ';' + dashedStyle + '">' +
      escapeHtml(st.short) +
    '</span>'
  )
}

/* --------------------------------------------------------------------------
   Game Type Metadata keyed directly by rules.mjs game keys
   -------------------------------------------------------------------------- */
export const GAME_META = {
  start: {
    key: 'start',
    name: 'จุดเริ่มต้น (สุ่มมินิเกม)',
    shortName: 'เริ่มเกม',
    color: '#1a2234',
    desc: 'ออกเดินทางที่ช่อง 0 • รอบแรกสุ่มมินิเกมจากชุด 5 เกม'
  },
  finish: {
    key: 'finish',
    name: 'เส้นชัยช่อง 40!',
    shortName: 'เส้นชัย',
    color: '#e11d48',
    desc: 'ถึงหรือผ่านช่อง 40 ก่อนชนะทันที (ถึงรอบเดียวกันชนะร่วมกัน)'
  },
  random: {
    key: 'random',
    name: 'สุ่มมินิเกม (?)',
    shortName: 'สุ่มเกม',
    color: '#4e5970',
    desc: 'ช่องสุ่ม — สุ่มมินิเกม 1 จาก 5 แบบในชุดรอบนี้'
  },
  code: {
    key: 'code',
    name: games.code,
    shortName: games.code,
    color: '#d43d1d',
    desc: 'พิมพ์ปี ค.ศ. 4 หลัก ถูกตำแหน่งละ 1 ช่อง (สูงสุด 4 ช่อง)'
  },
  order: {
    key: 'order',
    name: games.order,
    shortName: games.order,
    color: '#1d4ed8',
    desc: 'เรียงไพ่ 4 เหตุการณ์จากเก่าไปใหม่ ถูกตำแหน่งละ 1 ช่อง (สูงสุด 4 ช่อง)'
  },
  closest: {
    key: 'closest',
    name: games.closest,
    shortName: 'ใกล้สุด',
    color: '#0f9f6e',
    desc: 'ทายปีเหตุการณ์เดียว ใกล้สุดได้ +4 ช่อง (คลาดไม่เกิน 5 ปีได้ +2)'
  },
  gap: {
    key: 'gap',
    name: games.gap,
    shortName: 'ระยะห่าง',
    color: '#b45309',
    desc: 'ทายจำนวนปีที่ห่างกันของ 2 เหตุการณ์ ใกล้สุดได้ +4 ช่อง'
  },
  ranges: {
    key: 'ranges',
    name: games.ranges,
    shortName: 'จับคู่ช่วง',
    color: '#6d28d9',
    desc: 'จับคู่ 4 เหตุการณ์กับช่วงปีหมายเลข 0–9 ถูกใบละ 1 ช่อง (สูงสุด 4 ช่อง)'
  },
  duel: {
    key: 'duel',
    name: games.duel,
    shortName: 'ดวล',
    color: '#e11d48',
    desc: 'ผลัดกันทายปีครั้งละ 10 วินาที ระบบบอกมากกว่า/น้อยกว่า ทายตรงปีพุ่ง +6 ช่อง!'
  }
}

/* Uses rules.mjs square(tileNum) — never hardcodes the 5-game cycle */
export function getTileGame(tileNum) {
  if (tileNum <= 0) return GAME_META.start
  if (tileNum >= MAX_TILE) return GAME_META.finish
  const fixedKey = square(tileNum)
  if (fixedKey && GAME_META[fixedKey]) return GAME_META[fixedKey]
  return GAME_META.random
}

export function isDuelTile(tileNum) {
  return tileNum === 20 || tileNum === 30
}

export function getEraMeta(tileNum) {
  if (tileNum <= 0) {
    return { id: 0, name: 'จุดเริ่มต้น', fill: '#1a2234', stroke: '#0f172a', ink: '#ffffff' }
  }
  if (tileNum <= 10) {
    return { id: 1, name: 'ยุครุ่งอรุณ', fill: '#fef3c7', stroke: '#f59e0b', ink: '#92400e' }
  }
  if (tileNum <= 20) {
    return { id: 2, name: 'ยุคสำรวจ', fill: '#ccfbf1', stroke: '#14b8a6', ink: '#115e59' }
  }
  if (tileNum <= 30) {
    return { id: 3, name: 'ยุคประดิษฐ์', fill: '#dbeafe', stroke: '#3b82f6', ink: '#1e40af' }
  }
  if (tileNum < MAX_TILE) {
    return { id: 4, name: 'ยุคเชื่อมต่อ', fill: '#ede9fe', stroke: '#8b5cf6', ink: '#5b21b6' }
  }
  return { id: 5, name: 'เส้นชัย', fill: '#facc15', stroke: '#e11d48', ink: '#1a2234' }
}

export function getGameIconPaths(key, strokeColor = 'currentColor') {
  const c = strokeColor
  if (key === 'start') {
    return (
      '<path d="M6 20V5" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M6 5h10l-2.2 3.8L16 12.5H6" fill="' + c + '" opacity="0.28" stroke="' + c + '" stroke-width="2.2" stroke-linejoin="round"/>'
    )
  }
  if (key === 'finish') {
    return (
      '<path d="M4 18h16l-1.5-9-4 3.5L12 6l-2.5 6.5-4-3.5L4 18z" fill="' + c + '" opacity="0.28" stroke="' + c + '" stroke-width="2.1" stroke-linejoin="round"/>' +
      '<line x1="5" y1="20.5" x2="19" y2="20.5" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/>'
    )
  }
  if (key === 'code') {
    return (
      '<rect x="3" y="6" width="18" height="12" rx="3" fill="none" stroke="' + c + '" stroke-width="2.2"/>' +
      '<line x1="7.5" y1="9.5" x2="7.5" y2="14.5" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '<line x1="12" y1="9.5" x2="12" y2="14.5" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '<line x1="16.5" y1="9.5" x2="16.5" y2="14.5" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/>'
    )
  }
  if (key === 'order') {
    return (
      '<rect x="3" y="13" width="4.5" height="7" rx="1.2" fill="' + c + '"/>' +
      '<rect x="9.7" y="9" width="4.5" height="11" rx="1.2" fill="' + c + '"/>' +
      '<rect x="16.4" y="5" width="4.5" height="15" rx="1.2" fill="' + c + '"/>' +
      '<path d="M4 9L13 3.5M10 3.2h3.5v3.5" fill="none" stroke="' + c + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    )
  }
  if (key === 'closest') {
    return (
      '<circle cx="12" cy="12" r="8.5" fill="none" stroke="' + c + '" stroke-width="2.1"/>' +
      '<circle cx="12" cy="12" r="4.5" fill="none" stroke="' + c + '" stroke-width="2.1"/>' +
      '<circle cx="12" cy="12" r="1.8" fill="' + c + '"/>'
    )
  }
  if (key === 'gap') {
    return (
      '<line x1="4.5" y1="12" x2="19.5" y2="12" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<polyline points="8.5 8 4.5 12 8.5 16" fill="none" stroke="' + c + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<polyline points="15.5 8 19.5 12 15.5 16" fill="none" stroke="' + c + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>'
    )
  }
  if (key === 'ranges') {
    return (
      '<rect x="3" y="4.5" width="7" height="6" rx="1.8" fill="none" stroke="' + c + '" stroke-width="2.1"/>' +
      '<rect x="14" y="13.5" width="7" height="6" rx="1.8" fill="none" stroke="' + c + '" stroke-width="2.1"/>' +
      '<circle cx="17.5" cy="7.5" r="2.7" fill="' + c + '"/>' +
      '<circle cx="6.5" cy="16.5" r="2.7" fill="' + c + '"/>' +
      '<path d="M10 8.5L14 15.5" stroke="' + c + '" stroke-width="2.1" stroke-linecap="round"/>'
    )
  }
  if (key === 'duel') {
    return (
      '<path d="M6 18L18 6M14 6h4v4" fill="none" stroke="' + c + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M18 18L6 6M10 6H6v4" fill="none" stroke="' + c + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>'
    )
  }
  return '<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="900" fill="' + c + '">?</text>'
}

export function renderIconSVG(key, size = 20, color = 'currentColor') {
  return (
    '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true">' +
      getGameIconPaths(key, color) +
    '</svg>'
  )
}

/* --------------------------------------------------------------------------
   Horizontal Left->Right Winding Geometry (41 Nodes + Smooth Catmull-Rom)
   -------------------------------------------------------------------------- */
function buildHorizontalBoardCoords() {
  const samples = 800
  const startX = 68
  const spanX = 1864
  const midY = 248
  const ampY = 86
  const curvePts = []
  const cumLen = [0]

  for (let s = 0; s <= samples; s++) {
    const t = s / samples
    const x = startX + spanX * t
    const y = midY - ampY * Math.sin(t * Math.PI * 8)
    curvePts.push({ x, y })
    if (s > 0) {
      const dx = x - curvePts[s - 1].x
      const dy = y - curvePts[s - 1].y
      cumLen.push(cumLen[s - 1] + Math.hypot(dx, dy))
    }
  }

  const totalLen = cumLen[samples]
  const coords = []
  for (let i = 0; i <= MAX_TILE; i++) {
    const target = (i / MAX_TILE) * totalLen
    let lo = 0
    let hi = samples
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cumLen[mid] < target) lo = mid + 1
      else hi = mid
    }
    const idx = Math.max(1, lo)
    const segLen = cumLen[idx] - cumLen[idx - 1] || 1
    const frac = (target - cumLen[idx - 1]) / segLen
    const pA = curvePts[idx - 1]
    const pB = curvePts[idx]
    coords.push({
      x: Number((pA.x + (pB.x - pA.x) * frac).toFixed(1)),
      y: Number((pA.y + (pB.y - pA.y) * frac).toFixed(1))
    })
  }
  return coords
}

const TILE_COORDS = buildHorizontalBoardCoords()

function buildWindingRoadPath() {
  const pts = TILE_COORDS
  let d = 'M ' + pts[0].x + ' ' + pts[0].y
  for (let k = 0; k < pts.length - 1; k++) {
    const p0 = pts[k === 0 ? k : k - 1]
    const p1 = pts[k]
    const p2 = pts[k + 1]
    const p3 = pts[k + 2 < pts.length ? k + 2 : k + 1]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d +=
      ' C ' +
      cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' +
      cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' +
      p2.x.toFixed(1) + ' ' + p2.y.toFixed(1)
  }
  return d
}

const WINDING_ROAD_D = buildWindingRoadPath()

function renderEraScenerySVG() {
  const finishPt = TILE_COORDS[MAX_TILE]
  return (
    '<g class="era-scenery" aria-hidden="true">' +
      /* Era 1: ยุครุ่งอรุณ */
      '<rect x="0" y="0" width="554" height="470" fill="#fff9e8"/>' +
      '<path d="M0 398 Q140 356 280 392 T554 382 L554 470 L0 470 Z" fill="#fef0c2" opacity="0.78"/>' +
      '<circle cx="94" cy="68" r="24" fill="#fde047" opacity="0.88"/>' +
      '<g stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round" opacity="0.65">' +
        '<line x1="94" y1="34" x2="94" y2="40"/>' +
        '<line x1="64" y1="68" x2="58" y2="68"/>' +
        '<line x1="72" y1="46" x2="67" y2="41"/>' +
        '<line x1="116" y1="46" x2="121" y2="41"/>' +
        '<line x1="124" y1="68" x2="130" y2="68"/>' +
      '</g>' +
      '<g transform="translate(154,370)" fill="#f3c86a" opacity="0.68">' +
        '<rect x="10" y="34" width="38" height="10" rx="2"/>' +
        '<polygon points="15,34 43,34 38,22 20,22"/>' +
        '<polygon points="20,22 38,22 33,12 25,12"/>' +
        '<polygon points="26,12 32,12 29,2"/>' +
      '</g>' +
      '<g transform="translate(454,380)" fill="#f5c969" opacity="0.62">' +
        '<rect x="0" y="14" width="10" height="24" rx="2"/>' +
        '<rect x="28" y="14" width="10" height="24" rx="2"/>' +
        '<rect x="-4" y="6" width="46" height="9" rx="3"/>' +
      '</g>' +
      '<rect x="202" y="14" width="150" height="26" rx="13" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.6"/>' +
      '<text x="277" y="31" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e">ยุค 1 • ยุครุ่งอรุณ</text>' +

      /* Era 2: ยุคสำรวจ */
      '<rect x="554" y="0" width="466" height="470" fill="#effef9"/>' +
      '<path d="M554 398 Q670 364 788 396 T1020 384 L1020 470 L554 470 Z" fill="#ccf7ec" opacity="0.76"/>' +
      '<path d="M588 424 q14 -8 28 0 t28 0 t28 0" fill="none" stroke="#5eead4" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M884 420 q14 -8 28 0 t28 0" fill="none" stroke="#5eead4" stroke-width="3" stroke-linecap="round"/>' +
      '<g transform="translate(888,52)" opacity="0.76">' +
        '<path d="M4 34 L48 34 L40 44 L12 44 Z" fill="#0f766e"/>' +
        '<line x1="25" y1="6" x2="25" y2="34" stroke="#0f766e" stroke-width="2.5"/>' +
        '<polygon points="27,8 46,29 27,29" fill="#fb923c"/>' +
        '<polygon points="23,12 10,29 23,29" fill="#fde68a"/>' +
      '</g>' +
      '<g transform="translate(616,80)" stroke="#14b8a6" stroke-width="1.8" fill="none" opacity="0.48">' +
        '<circle cx="0" cy="0" r="22"/>' +
        '<polygon points="0,-18 5,0 0,18 -5,0" fill="#14b8a6" opacity="0.45"/>' +
        '<polygon points="-18,0 0,-5 18,0 0,5" fill="#14b8a6" opacity="0.25"/>' +
      '</g>' +
      '<rect x="717" y="14" width="140" height="26" rx="13" fill="#ccfbf1" stroke="#14b8a6" stroke-width="1.6"/>' +
      '<text x="787" y="31" text-anchor="middle" font-size="12" font-weight="800" fill="#115e59">ยุค 2 • ยุคสำรวจ</text>' +

      /* Era 3: ยุคประดิษฐ์ */
      '<rect x="1020" y="0" width="466" height="470" fill="#f1f7ff"/>' +
      '<path d="M1020 398 Q1140 362 1260 396 T1486 382 L1486 470 L1020 470 Z" fill="#dbeafe" opacity="0.78"/>' +
      '<g transform="translate(1078,76)" fill="none" stroke="#60a5fa" stroke-width="4" stroke-dasharray="6 5" opacity="0.68">' +
        '<circle cx="0" cy="0" r="20"/>' +
        '<circle cx="0" cy="0" r="8" stroke-dasharray="none" stroke-width="2.5"/>' +
        '<circle cx="24" cy="22" r="13"/>' +
      '</g>' +
      '<g transform="translate(1414,54)" opacity="0.72">' +
        '<circle cx="16" cy="16" r="13" fill="#fde047" stroke="#f59e0b" stroke-width="2"/>' +
        '<rect x="11" y="29" width="10" height="7" rx="2" fill="#64748b"/>' +
        '<path d="M12 17 q4 -6 8 0" fill="none" stroke="#b45309" stroke-width="2"/>' +
      '</g>' +
      '<g transform="translate(1224,394)" fill="#93c5fd" opacity="0.78">' +
        '<polygon points="0,16 44,4 24,22 21,30 15,20"/>' +
      '</g>' +
      '<rect x="1178" y="14" width="150" height="26" rx="13" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.6"/>' +
      '<text x="1253" y="31" text-anchor="middle" font-size="12" font-weight="800" fill="#1e40af">ยุค 3 • ยุคประดิษฐ์</text>' +

      /* Era 4: ยุคเชื่อมต่อ */
      '<rect x="1486" y="0" width="514" height="470" fill="#f7f3ff"/>' +
      '<path d="M1486 398 Q1620 364 1760 396 T2000 382 L2000 470 L1486 470 Z" fill="#e9d5ff" opacity="0.74"/>' +
      '<g stroke="#a78bfa" stroke-width="1.8" opacity="0.6">' +
        '<line x1="1534" y1="62" x2="1578" y2="80"/>' +
        '<line x1="1578" y1="80" x2="1556" y2="112"/>' +
        '<line x1="1534" y1="62" x2="1556" y2="112"/>' +
        '<circle cx="1534" cy="62" r="5" fill="#8b5cf6"/>' +
        '<circle cx="1578" cy="80" r="4" fill="#c4b5fd"/>' +
        '<circle cx="1556" cy="112" r="5" fill="#8b5cf6"/>' +
      '</g>' +
      '<g transform="translate(1854,54) rotate(22)" opacity="0.76">' +
        '<path d="M18 4 C26 12 26 26 24 34 L12 34 C10 26 10 12 18 4 Z" fill="#fb7185" stroke="#be123c" stroke-width="1.8"/>' +
        '<circle cx="18" cy="18" r="4" fill="#fff"/>' +
        '<polygon points="10,28 4,36 12,34" fill="#f59e0b"/>' +
        '<polygon points="26,28 32,36 24,34" fill="#f59e0b"/>' +
      '</g>' +
      '<circle cx="' + finishPt.x + '" cy="' + finishPt.y + '" r="48" fill="#fde047" opacity="0.24"/>' +
      '<circle cx="' + finishPt.x + '" cy="' + finishPt.y + '" r="38" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-dasharray="5 5" opacity="0.72"/>' +
      '<rect x="1663" y="14" width="160" height="26" rx="13" fill="#ede9fe" stroke="#8b5cf6" stroke-width="1.6"/>' +
      '<text x="1743" y="31" text-anchor="middle" font-size="12" font-weight="800" fill="#5b21b6">ยุค 4 • ยุคเชื่อมต่อ</text>' +

      /* Soft Vertical Era Dividers */
      '<g stroke="#d9ccb4" stroke-width="2" stroke-dasharray="6 6" opacity="0.72">' +
        '<line x1="554" y1="0" x2="554" y2="470"/>' +
        '<line x1="1020" y1="0" x2="1020" y2="470"/>' +
        '<line x1="1486" y1="0" x2="1486" y2="470"/>' +
      '</g>' +
    '</g>'
  )
}

function getTokenClusterOffsets(count) {
  if (count <= 1) return [{ dx: -16, dy: -22 }]
  if (count === 2) return [{ dx: -20, dy: -22 }, { dx: 18, dy: -22 }]
  if (count === 3) return [{ dx: -22, dy: -20 }, { dx: 0, dy: -28 }, { dx: 22, dy: -20 }]
  if (count === 4) return [{ dx: -22, dy: -24 }, { dx: 22, dy: -24 }, { dx: -24, dy: 4 }, { dx: 24, dy: 4 }]
  const pts = []
  const radius = count <= 6 ? 27 : 31
  for (let i = 0; i < count; i++) {
    const angle = (-Math.PI * 0.85) + (i / (count - 1)) * (Math.PI * 1.2)
    pts.push({
      dx: Number((Math.cos(angle) * radius).toFixed(1)),
      dy: Number((Math.sin(angle) * radius - 10).toFixed(1))
    })
  }
  return pts
}

function renderSvgToken(player, players, x, y, isHopping, isBoosting) {
  const st = getPlayerStyle(player, players)
  let cls = 'svg-token-group'
  if (isBoosting) cls += ' is-boosting'
  else if (isHopping) cls += ' is-hopping'

  let shapeSvg = ''
  if (st.shape === 'square') {
    shapeSvg = '<rect x="-12" y="-12" width="24" height="24" rx="6" fill="' + st.color + '" stroke="#ffffff" stroke-width="2.5"/>'
  } else if (st.shape === 'hex') {
    shapeSvg = '<polygon points="0,-13 12,-6 12,6 0,13 -12,6 -12,-6" fill="' + st.color + '" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>'
  } else if (st.shape === 'shield') {
    shapeSvg = '<path d="M-11,-11 H11 V2 C11,8 5,12 0,14 C-5,12 -11,8 -11,2 Z" fill="' + st.color + '" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>'
  } else {
    shapeSvg = '<circle cx="0" cy="0" r="12.5" fill="' + st.color + '" stroke="#ffffff" stroke-width="2.5"/>'
  }

  const dashedRing = st.dashed
    ? '<circle cx="0" cy="0" r="15.5" fill="none" stroke="' + st.color + '" stroke-width="2" stroke-dasharray="4 3"/>'
    : ''

  return (
    '<g transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')" pointer-events="none">' +
      '<g class="' + cls + '">' +
        '<ellipse cx="0" cy="14" rx="9" ry="3.2" fill="rgba(26,34,52,0.25)"/>' +
        (isBoosting ? '<circle cx="0" cy="0" r="18" fill="#facc15" opacity="0.45"/>' : '') +
        shapeSvg +
        dashedRing +
        '<text x="0" y="4.5" text-anchor="middle" font-size="11.5" font-weight="900" fill="#ffffff">' + escapeHtml(st.short) + '</text>' +
      '</g>' +
    '</g>'
  )
}

/* --------------------------------------------------------------------------
   Board Widget State & Walk Animation Controller
   -------------------------------------------------------------------------- */
let boardZoomed = false
let inspectedTile = null
let activeLegendKey = null
let walkTimers = []
let currentBoardRoot = null
let currentDisplayPlayers = []
let currentStateRef = null
let lastGainsBySeat = {}
let scoreboardOpen = false
let previousFocus = null

export function clearBoardWalkTimers() {
  for (const t of walkTimers) clearTimeout(t)
  walkTimers = []
}

export function setLastRoundGains(scores) {
  if (!Array.isArray(scores)) return
  const map = {}
  for (const b of scores) {
    map[b.seat] = b.pts || 0
  }
  lastGainsBySeat = map
}

export function resetBoardCache() {
  clearBoardWalkTimers()
  inspectedTile = null
  activeLegendKey = null
  lastGainsBySeat = {}
  currentBoardRoot = null
  currentDisplayPlayers = []
  currentStateRef = null
  closeScoreboard()
}

export function getBottomDuelGroup(players) {
  const sorted = [...players].sort((a, b) => a.pos - b.pos || a.seat - b.seat)
  if (sorted.length < 2) return { fighters: sorted, spectators: [] }
  const cutoff = sorted[1].pos
  const fighters = sorted.filter(p => p.pos <= cutoff)
  const fighterSeats = new Set(fighters.map(p => p.seat))
  const spectators = sorted.filter(p => !fighterSeats.has(p.seat))
  return { fighters, spectators }
}

function getLeaderSummary(players) {
  if (!players.length) return { pos: 0, clampedPos: 0, leaders: [] }
  const rawPos = leader(players)
  const clampedPos = Math.max(0, Math.min(MAX_TILE, rawPos))
  const leaders = players.filter(p => p.pos === rawPos)
  return { pos: rawPos, clampedPos, leaders }
}

export function scrollBoardToTile(scrollWrap, tileNum, instant = false) {
  if (!scrollWrap) return
  if (scrollWrap.scrollWidth <= scrollWrap.clientWidth + 4) return

  const idx = Math.max(0, Math.min(MAX_TILE, tileNum || 0))
  const pt = TILE_COORDS[idx]
  if (!pt) return

  const tilePxX = (pt.x / BOARD_W) * scrollWrap.scrollWidth
  const maxLeft = scrollWrap.scrollWidth - scrollWrap.clientWidth
  const targetLeft = Math.max(0, Math.min(maxLeft, tilePxX - scrollWrap.clientWidth * 0.5))

  try {
    scrollWrap.scrollTo({
      left: targetLeft,
      behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth'
    })
  } catch (_) {
    scrollWrap.scrollLeft = targetLeft
  }
}

function renderNextGameBannerInto(bannerEl, players, stateObj, marksHint) {
  if (!bannerEl || !players.length) return
  const info = getLeaderSummary(players)
  const rawPos = info.pos
  const clampedPos = info.clampedPos

  let nextKey = null
  if (typeof marksHint === 'number') {
    nextKey = nextRule(players, marksHint)
  } else if (rawPos >= MAX_TILE) {
    nextKey = 'finish'
  } else {
    nextKey = square(rawPos) ?? 'random'
  }

  const duelCheckpointHere = nextKey === 'duel' || stateObj?.phase === 'duel'
  const game = duelCheckpointHere ? GAME_META.duel : GAME_META[nextKey]

  const leaderNames = info.leaders.map(p => p.name).join(', ')
  bannerEl.classList.toggle('is-duel-alert', duelCheckpointHere && rawPos < MAX_TILE)

  let nextLabel = 'เกมรอบหน้า: ' + game.name
  if (rawPos >= MAX_TILE) {
    nextLabel = 'เข้าเส้นชัยช่อง 40 แล้ว!'
  } else if (stateObj?.phase === 'duel') {
    nextLabel = 'กำลังดวลพิเศษ (+6 ช่อง)!'
  }

  bannerEl.innerHTML =
    '<div class="next-game-left">' +
      '<div class="next-game-icon-box" style="background:' + game.color + '">' +
        renderIconSVG(game.key, 24, '#ffffff') +
      '</div>' +
      '<div class="next-game-meta">' +
        '<div class="next-game-kicker">' +
          '<span>👑 ผู้นำ: ' + escapeHtml(leaderNames) + ' (ช่อง ' + rawPos + ')</span>' +
          (duelCheckpointHere && rawPos < MAX_TILE
            ? '<span class="badge duel-pill-badge">⚔ จุดดวลพิเศษ 2 อันดับท้าย!</span>'
            : '') +
        '</div>' +
        '<div class="next-game-title">' + escapeHtml(nextLabel) + '</div>' +
        '<div class="next-game-desc">' + escapeHtml(game.desc) + '</div>' +
      '</div>' +
    '</div>'
}

function renderGameIconLegendInto(legendEl) {
  if (!legendEl) return
  const keys = ['random', 'code', 'order', 'closest', 'gap', 'ranges']
  legendEl.innerHTML = keys
    .map(key => {
      const g = GAME_META[key]
      const activeCls = activeLegendKey === key ? ' is-active' : ''
      return (
        '<button type="button" class="legend-icon-btn' + activeCls + '" data-legend-game="' + key + '">' +
          '<span class="legend-icon-dot" style="background:' + g.color + '">' +
            renderIconSVG(key, 13, '#ffffff') +
          '</span>' +
          '<span>' + escapeHtml(g.shortName) + '</span>' +
        '</button>'
      )
    })
    .join('')
}

function renderTileInspectorInto(box, players, tileNum) {
  if (!box) return
  inspectedTile = tileNum
  activeLegendKey = null

  const game = getTileGame(tileNum)
  const era = getEraMeta(tileNum)
  const duelHere = isDuelTile(tileNum)
  const info = getLeaderSummary(players)
  const isLeaderHere = info.clampedPos === tileNum
  const playersHere = players.filter(p => Math.max(0, Math.min(MAX_TILE, p.pos)) === tileNum)

  box.className = 'tile-inspector' + (duelHere ? ' is-duel' : ' is-highlight')

  let tags =
    '<span class="badge" style="background:' + era.fill + ';color:' + era.ink + ';border:1px solid ' + era.stroke + '">' +
      escapeHtml(era.name) +
    '</span>'
  if (duelHere) {
    tags += '<span class="badge duel-pill-badge">⚔ จุดดวลพิเศษ (+6 ช่อง)</span>'
  }
  if (isLeaderHere) {
    tags += '<span class="badge" style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b">👑 ช่องผู้นำ</span>'
  }
  if (playersHere.length) {
    tags +=
      '<span class="badge badge-topic-world">หมากตรงนี้: ' +
      escapeHtml(playersHere.map(p => p.name).join(', ')) +
      '</span>'
  }

  box.innerHTML =
    '<div class="tile-inspector-main">' +
      '<div class="tile-inspector-badge" style="background:' + game.color + '">' +
        renderIconSVG(game.key, 20, '#ffffff') +
      '</div>' +
      '<div>' +
        '<div class="tile-inspector-title">ช่อง ' + tileNum + ' — ' + escapeHtml(game.name) + '</div>' +
        '<div class="tile-inspector-desc">' + escapeHtml(game.desc) + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="tile-inspector-tags">' + tags + '</div>'
}

function renderGameLegendInspectorInto(box, legendEl, gameKey) {
  if (!box) return
  const game = GAME_META[gameKey]
  if (!game) return

  activeLegendKey = gameKey
  inspectedTile = null
  renderGameIconLegendInto(legendEl)

  const tilesWithGame = []
  for (let t = 1; t < MAX_TILE; t++) {
    if (getTileGame(t).key === gameKey) tilesWithGame.push(t)
  }

  const whereText =
    gameKey === 'random'
      ? 'ช่องทั่วไปที่ไม่ใช่ 5, 10, 15, 20, 25, 30, 35'
      : 'ปรากฏที่ช่อง: ' + tilesWithGame.join(', ')

  box.className = 'tile-inspector is-highlight'
  box.innerHTML =
    '<div class="tile-inspector-main">' +
      '<div class="tile-inspector-badge" style="background:' + game.color + '">' +
        renderIconSVG(game.key, 20, '#ffffff') +
      '</div>' +
      '<div>' +
        '<div class="tile-inspector-title">ไอคอน: ' + escapeHtml(game.name) + '</div>' +
        '<div class="tile-inspector-desc">' + escapeHtml(game.desc + ' • ' + whereText) + '</div>' +
      '</div>' +
    '</div>'
}

function drawBoardSvgInto(trackWrap, players, hoppingSeat = null, landingTile = null, isBoosting = false) {
  if (!trackWrap) return
  const info = getLeaderSummary(players)
  const leaderTile = info.clampedPos

  const tokensByTile = {}
  for (const pl of players) {
    const clamped = Math.max(0, Math.min(MAX_TILE, pl.pos))
    if (!tokensByTile[clamped]) tokensByTile[clamped] = []
    tokensByTile[clamped].push(pl)
  }

  let tilesSvg = ''
  let tokensSvg = ''

  for (let i = 0; i <= MAX_TILE; i++) {
    const pt = TILE_COORDS[i]
    const era = getEraMeta(i)
    const fixedKey = square(i)
    const game = getTileGame(i)
    const duel = isDuelTile(i)
    const isFixed = Boolean(fixedKey)
    const isLeader = i === leaderTile
    const isLanding = i === landingTile
    const isInspected = i === inspectedTile

    let r = 20
    if (i === 0 || i === MAX_TILE) r = 27
    else if (duel) r = 26
    else if (isFixed) r = 23.5

    let fill = era.fill
    let stroke = era.stroke
    let iconColor = isFixed ? '#ffffff' : era.ink

    if (i === 0) {
      fill = '#1a2234'
      stroke = '#0f172a'
      iconColor = '#ffffff'
    } else if (i === MAX_TILE) {
      fill = '#facc15'
      stroke = '#e11d48'
      iconColor = '#1a2234'
    } else if (duel) {
      fill = '#fff1f2'
      stroke = '#e11d48'
      iconColor = '#ffffff'
    }

    let tileCls = 'map-tile'
    if (isLeader) tileCls += ' is-leader-tile'
    if (duel) tileCls += ' is-duel-tile'
    if (isLanding) tileCls += ' is-landing'
    if (isInspected) tileCls += ' is-inspected'

    let inner = ''

    if (duel) {
      inner +=
        '<circle class="duel-pulse-ring" cx="0" cy="0" r="' + (r + 9) + '" fill="rgba(225,29,72,0.14)" stroke="#e11d48" stroke-width="2" stroke-dasharray="4 3"/>'
    }

    if (isLeader) {
      inner +=
        '<circle class="leader-halo" cx="0" cy="0" r="' + (r + 12) + '" fill="rgba(245,158,11,0.18)" stroke="#f59e0b" stroke-width="3.2"/>' +
        '<circle cx="0" cy="0" r="' + (r + 6) + '" fill="none" stroke="#d97706" stroke-width="2" stroke-dasharray="5 3"/>'
    }

    if (isLanding) {
      inner +=
        '<circle cx="0" cy="0" r="' + (r + 8) + '" fill="rgba(255,90,54,0.22)" stroke="#ff5a36" stroke-width="2.5"/>'
    }

    inner +=
      '<g class="map-tile-hit">' +
        '<circle cx="0" cy="3.5" r="' + r + '" fill="rgba(26,34,52,0.18)"/>' +
        '<circle cx="0" cy="0" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (duel || i === MAX_TILE ? '3.5' : '2.6') + '"/>'

    if (isFixed) {
      inner += '<circle cx="0" cy="0" r="' + (r - 4.5) + '" fill="' + game.color + '"/>'
    }

    const iconScale = i === 0 || i === MAX_TILE ? 0.96 : isFixed ? 0.86 : 0.78
    const iconOffset = -12 * iconScale
    inner +=
      '<g transform="translate(' + iconOffset.toFixed(1) + ',' + iconOffset.toFixed(1) + ') scale(' + iconScale + ')">' +
        getGameIconPaths(game.key, iconColor) +
      '</g>'

    const numBg = duel ? '#e11d48' : i === MAX_TILE ? '#e11d48' : isFixed ? '#1a2234' : '#ffffff'
    const numInk = duel || i === MAX_TILE || isFixed ? '#ffffff' : '#1a2234'
    inner +=
      '<g transform="translate(' + (r * 0.72).toFixed(1) + ',' + (r * 0.72).toFixed(1) + ')">' +
        '<rect x="-12" y="-8.5" width="24" height="17" rx="8.5" fill="' + numBg + '" stroke="' + (numBg === '#ffffff' ? stroke : '#ffffff') + '" stroke-width="1.6"/>' +
        '<text x="0" y="3.8" text-anchor="middle" font-size="10.2" font-weight="900" fill="' + numInk + '">' + i + '</text>' +
      '</g>' +
    '</g>'

    if (duel) {
      inner +=
        '<g transform="translate(0,' + (r + 17) + ')">' +
          '<rect x="-32" y="-10" width="64" height="20" rx="10" fill="#e11d48" stroke="#ffffff" stroke-width="2"/>' +
          '<text x="0" y="4" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">⚔ ดวล</text>' +
        '</g>'
    }

    if (i === 0) {
      inner +=
        '<g transform="translate(0,' + (r + 16) + ')">' +
          '<rect x="-26" y="-9" width="52" height="18" rx="9" fill="#1a2234" stroke="#ffffff" stroke-width="1.5"/>' +
          '<text x="0" y="3.8" text-anchor="middle" font-size="10" font-weight="900" fill="#ffffff">เริ่มต้น</text>' +
        '</g>'
    } else if (i === MAX_TILE) {
      inner +=
        '<g transform="translate(0,' + (r + 17) + ')">' +
          '<rect x="-34" y="-10" width="68" height="20" rx="10" fill="#e11d48" stroke="#fde047" stroke-width="2"/>' +
          '<text x="0" y="4" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">★ เส้นชัย</text>' +
        '</g>'
    }

    if (isLeader) {
      inner +=
        '<g transform="translate(0,' + -(r + 18) + ')">' +
          '<rect x="-31" y="-10" width="62" height="19" rx="9.5" fill="#f59e0b" stroke="#ffffff" stroke-width="1.8"/>' +
          '<text x="0" y="3.5" text-anchor="middle" font-size="10.2" font-weight="900" fill="#1a2234">👑 ผู้นำ</text>' +
        '</g>'
    }

    const ariaLabel =
      'ช่อง ' + i + ' ' + game.name + (duel ? ' จุดดวลพิเศษ' : '') + (isLeader ? ' ตำแหน่งผู้นำ' : '')

    tilesSvg +=
      '<g class="' + tileCls + '" data-tile="' + i + '" tabindex="0" role="button" aria-label="' + escapeHtml(ariaLabel) + '" transform="translate(' + pt.x + ',' + pt.y + ')">' +
        inner +
      '</g>'

    const list = tokensByTile[i] || []
    if (list.length) {
      const offsets = getTokenClusterOffsets(list.length)
      list.forEach((tok, k) => {
        const off = offsets[k] || { dx: 0, dy: -22 }
        const hop = tok.seat === hoppingSeat && i === landingTile
        tokensSvg += renderSvgToken(tok, players, pt.x + off.dx, pt.y + off.dy, hop, hop && isBoosting)
      })
    }
  }

  trackWrap.innerHTML =
    '<svg class="board-svg" viewBox="0 0 ' + BOARD_W + ' ' + BOARD_H + '" role="img" aria-label="แผนที่เส้นทางแนวนอน 0 ถึง 40 ช่อง ผ่าน 4 ยุคจากซ้ายไปขวา">' +
      renderEraScenerySVG() +
      '<g class="winding-road" aria-hidden="true">' +
        '<path d="' + WINDING_ROAD_D + '" fill="none" stroke="rgba(26,34,52,0.12)" stroke-width="46" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,4)"/>' +
        '<path d="' + WINDING_ROAD_D + '" fill="none" stroke="#d9ccb4" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + WINDING_ROAD_D + '" fill="none" stroke="#fffdf7" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + WINDING_ROAD_D + '" fill="none" stroke="#e8dcc6" stroke-width="3" stroke-dasharray="10 10" stroke-linecap="round"/>' +
      '</g>' +
      '<g class="board-tiles-layer">' + tilesSvg + '</g>' +
      '<g class="board-tokens-layer">' + tokensSvg + '</g>' +
    '</svg>'
}

/**
 * Mounts the full Horizontal Era-Crossing Board section inside parentEl.
 * Returns a controller handle allowing smooth step-by-step walk animations.
 */
export function mountHorizontalBoard(parentEl, s, options = {}) {
  const {
    displayPlayers = s.players,
    marksHint = null,
    compact = false,
    replayWalk = null
  } = options

  currentStateRef = s
  currentDisplayPlayers = displayPlayers.map(p => ({ ...p }))

  const section = document.createElement('section')
  section.className = 'panel-card panel-card--board' + (compact ? ' panel-card--board-compact' : '')
  section.setAttribute('aria-label', 'กระดานแข่งข้ามเวลา 0 ถึง 40 ช่อง')

  section.innerHTML =
    '<div class="section-head">' +
      '<div>' +
        '<h2 class="section-title">แผนที่เส้นทางข้ามยุค (ช่อง 0 → 40)</h2>' +
        '<p class="section-desc">ช่องของผู้นำกำหนดเกมรอบหน้า • แตะหรือชี้ช่องเพื่อดูรายละเอียดเกม</p>' +
      '</div>' +
      '<div class="board-head-actions">' +
        (replayWalk
          ? '<button type="button" class="btn btn-ghost btn-sm" data-board-replay>▶ ดูหมากเดินซ้ำ</button>'
          : '') +
        '<button type="button" class="btn btn-ghost btn-sm" data-board-zoom aria-pressed="' + String(boardZoomed) + '">' +
          (boardZoomed ? '🔎 พอดีหน้าจอ' : '🔍 ขยายแผนที่') +
        '</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-open-scoreboard aria-haspopup="dialog" aria-controls="scoreboard-modal">' +
          '📊 คะแนน' +
        '</button>' +
      '</div>' +
    '</div>' +
    '<div class="next-game-banner" data-next-banner aria-live="polite"></div>' +
    '<div class="era-legend" aria-label="คำอธิบายโซนยุค">' +
      '<span class="era-chip era-chip--1">1–10 ยุครุ่งอรุณ</span>' +
      '<span class="era-chip era-chip--2">11–20 ยุคสำรวจ</span>' +
      '<span class="era-chip era-chip--3">21–30 ยุคประดิษฐ์</span>' +
      '<span class="era-chip era-chip--4">31–39 ยุคเชื่อมต่อ</span>' +
      '<span class="era-chip era-chip--duel">⚔ 20 &amp; 30 จุดดวล</span>' +
    '</div>' +
    '<div class="game-icon-legend" data-game-legend aria-label="คำอธิบายไอคอนช่องมินิเกม"></div>' +
    '<div class="board-map-shell">' +
      '<div class="tile-inspector" data-tile-inspector role="status" aria-live="polite">' +
        '<span class="tile-inspector-hint">👆 แตะหรือชี้ที่ช่องบนเส้นทาง (หรือไอคอนด้านบน) เพื่อดูรายละเอียดมินิเกม</span>' +
      '</div>' +
      '<div class="board-scroll-hint" aria-hidden="true">' +
        '<span>↔ ปัดเลื่อนแนวนอนเพื่อชมเส้นทาง 0 → 40 (กล้องเลื่อนตามหมากอัตโนมัติตอนเดิน)</span>' +
      '</div>' +
      '<div class="board-map-scroll' + (boardZoomed ? ' is-zoomed' : '') + '" data-board-scroll>' +
        '<div class="board-track-svg-wrap" data-board-track aria-live="polite"></div>' +
      '</div>' +
    '</div>'

  parentEl.append(section)
  currentBoardRoot = section

  const bannerEl = section.querySelector('[data-next-banner]')
  const legendEl = section.querySelector('[data-game-legend]')
  const inspectorEl = section.querySelector('[data-tile-inspector]')
  const scrollWrap = section.querySelector('[data-board-scroll]')
  const trackWrap = section.querySelector('[data-board-track]')
  const zoomBtn = section.querySelector('[data-board-zoom]')
  const scoreBtn = section.querySelector('[data-open-scoreboard]')
  const replayBtn = section.querySelector('[data-board-replay]')

  renderNextGameBannerInto(bannerEl, s.players, s, marksHint)
  renderGameIconLegendInto(legendEl)
  drawBoardSvgInto(trackWrap, currentDisplayPlayers)

  if (inspectedTile !== null) {
    renderTileInspectorInto(inspectorEl, currentDisplayPlayers, inspectedTile)
  }

  requestAnimationFrame(() => {
    scrollBoardToTile(scrollWrap, getLeaderSummary(currentDisplayPlayers).clampedPos, true)
  })

  /* Interactive Tile Inspection */
  trackWrap.addEventListener('pointerover', e => {
    const tile = e.target.closest('.map-tile')
    if (!tile) return
    const num = parseInt(tile.getAttribute('data-tile'), 10)
    if (!Number.isNaN(num) && num !== inspectedTile) {
      renderTileInspectorInto(inspectorEl, currentDisplayPlayers, num)
    }
  })

  trackWrap.addEventListener('click', e => {
    const tile = e.target.closest('.map-tile')
    if (!tile) return
    const num = parseInt(tile.getAttribute('data-tile'), 10)
    if (!Number.isNaN(num)) {
      audio()?.uiClick()
      renderTileInspectorInto(inspectorEl, currentDisplayPlayers, num)
      drawBoardSvgInto(trackWrap, currentDisplayPlayers)
    }
  })

  trackWrap.addEventListener('focusin', e => {
    const tile = e.target.closest('.map-tile')
    if (!tile) return
    const num = parseInt(tile.getAttribute('data-tile'), 10)
    if (!Number.isNaN(num)) {
      renderTileInspectorInto(inspectorEl, currentDisplayPlayers, num)
    }
  })

  /* Interactive Legend */
  legendEl.addEventListener('click', e => {
    const btn = e.target.closest('.legend-icon-btn')
    if (!btn) return
    audio()?.uiClick()
    renderGameLegendInspectorInto(inspectorEl, legendEl, btn.getAttribute('data-legend-game'))
  })

  legendEl.addEventListener('pointerover', e => {
    const btn = e.target.closest('.legend-icon-btn')
    if (!btn) return
    renderGameLegendInspectorInto(inspectorEl, legendEl, btn.getAttribute('data-legend-game'))
  })

  if (zoomBtn) {
    zoomBtn.addEventListener('click', () => {
      audio()?.uiClick()
      boardZoomed = !boardZoomed
      scrollWrap.classList.toggle('is-zoomed', boardZoomed)
      zoomBtn.setAttribute('aria-pressed', String(boardZoomed))
      zoomBtn.textContent = boardZoomed ? '🔎 พอดีหน้าจอ' : '🔍 ขยายแผนที่'
      requestAnimationFrame(() => {
        scrollBoardToTile(scrollWrap, getLeaderSummary(currentDisplayPlayers).clampedPos, false)
      })
    })
  }

  if (scoreBtn) {
    scoreBtn.addEventListener('click', () => {
      audio()?.uiClick()
      openScoreboard(currentStateRef)
    })
  }

  if (replayBtn && replayWalk) {
    replayBtn.addEventListener('click', () => {
      audio()?.uiClick()
      replayWalk()
    })
  }

  return {
    section,
    scrollWrap,
    trackWrap,
    bannerEl,
    updatePlayers(nextPlayers, hoppingSeat = null, landingTile = null, isBoosting = false) {
      currentDisplayPlayers = nextPlayers.map(p => ({ ...p }))
      drawBoardSvgInto(trackWrap, currentDisplayPlayers, hoppingSeat, landingTile, isBoosting)
    },
    scrollTo(tileNum, instant = false) {
      scrollBoardToTile(scrollWrap, tileNum, instant)
    }
  }
}

/**
 * Walks players step-by-step on the mounted horizontal board with auto camera follow.
 * startPlayers: snapshot before round points were added
 * moveList: [{ seat, steps, boost }]
 */
export function animateBoardMoves(boardHandle, startPlayers, moveList, finalPlayers, initialDelayMs = 0) {
  clearBoardWalkTimers()
  if (!boardHandle) return

  const working = startPlayers.map(p => ({ ...p }))
  boardHandle.updatePlayers(working)

  const queue = []
  for (const m of moveList) {
    const count = Math.max(0, m.steps || 0)
    for (let stepIdx = 0; stepIdx < count; stepIdx++) {
      queue.push({ seat: m.seat, stepIdx, boost: Boolean(m.boost) })
    }
  }

  if (queue.length === 0 || prefersReducedMotion()) {
    boardHandle.updatePlayers(finalPlayers)
    boardHandle.scrollTo(getLeaderSummary(finalPlayers).clampedPos, true)
    return
  }

  const anyBoost = moveList.some(m => m.boost)
  const stepDelay = anyBoost ? 165 : 230

  const startTimer = setTimeout(() => {
    if (anyBoost) {
      audio()?.duelBoost()
    }

    let idx = 0
    function tick() {
      if (idx >= queue.length) {
        boardHandle.updatePlayers(finalPlayers)
        boardHandle.scrollTo(getLeaderSummary(finalPlayers).clampedPos, false)
        return
      }

      const cur = queue[idx]
      const pl = working.find(p => p.seat === cur.seat)
      if (pl) {
        pl.pos = pl.pos + 1
        const visualTile = Math.max(0, Math.min(MAX_TILE, pl.pos))
        if (!cur.boost) {
          audio()?.step(cur.stepIdx)
        }
        boardHandle.updatePlayers(working, pl.seat, visualTile, cur.boost)
        boardHandle.scrollTo(visualTile, false)
      }

      idx++
      const t = setTimeout(tick, stepDelay)
      walkTimers.push(t)
    }

    tick()
  }, initialDelayMs)

  walkTimers.push(startTimer)
}

/* --------------------------------------------------------------------------
   Scoreboard Overlay Panel (#scoreboard-modal)
   -------------------------------------------------------------------------- */
export function renderScoreboard(s) {
  if (!s || !Array.isArray(s.players) || !s.players.length) return
  currentStateRef = s

  const tbody = document.getElementById('scoreboard-tbody')
  const duelBox = document.getElementById('standings-duel-box')
  if (!tbody) return

  const sorted = [...s.players].sort((a, b) => b.pos - a.pos || a.seat - b.seat)
  const topPos = sorted[0].pos
  const bottom = s.phase === 'duel' && s.queue?.length
    ? { fighters: s.queue.map(seat => s.players.find(p => p.seat === seat)).filter(Boolean) }
    : getBottomDuelGroup(s.players)
  const fighterSeats = new Set(bottom.fighters.map(f => f.seat))

  let currentRank = 1
  tbody.innerHTML = sorted
    .map((pl, idx) => {
      if (idx > 0 && pl.pos < sorted[idx - 1].pos) {
        currentRank = idx + 1
      }
      const st = getPlayerStyle(pl, s.players, idx)
      const clampedPos = Math.max(0, Math.min(MAX_TILE, pl.pos))
      const pct = Math.min(100, Math.round((clampedPos / MAX_TILE) * 100))
      const isLeader = pl.pos === topPos && topPos > 0
      const isMe = pl.seat === s.me
      const isBottom = s.phase === 'duel' && fighterSeats.has(pl.seat)
      const remain = Math.max(0, MAX_TILE - pl.pos)
      const hasGain = Object.prototype.hasOwnProperty.call(lastGainsBySeat, pl.seat)
      const gain = hasGain ? lastGainsBySeat[pl.seat] : null

      const tags = []
      if (isMe) tags.push('<span class="badge badge-topic-thai" style="font-size:0.65rem;padding:1px 6px">คุณ</span>')
      if (pl.host) tags.push('<span class="badge badge-kind-invention" style="font-size:0.65rem;padding:1px 6px">★ โฮสต์</span>')
      if (isBottom) tags.push('<span class="badge" style="background:#ffe4ea;color:#ad1235;font-size:0.65rem;padding:1px 6px">⚔ คู่ดวล</span>')
      if (pl.online === false) tags.push('<span class="badge" style="background:#f4ecdc;color:#768199;font-size:0.65rem;padding:1px 6px">ออฟไลน์</span>')

      return (
        '<tr class="' + (isLeader ? 'is-leader-row' : '') + (isMe ? ' is-me-row' : '') + '">' +
          '<td><span class="scoreboard-rank-pill">' + (isLeader ? '👑 ' + currentRank : currentRank) + '</span></td>' +
          '<td class="scoreboard-player-cell">' +
            '<div>' + escapeHtml(pl.name) + '</div>' +
            (tags.length ? '<div class="scoreboard-player-tags">' + tags.join('') + '</div>' : '') +
          '</td>' +
          '<td>' +
            '<span class="scoreboard-color-cell">' +
              renderHtmlToken(pl, s.players) +
              '<span class="scoreboard-color-label">' + escapeHtml(st.name) + '</span>' +
            '</span>' +
          '</td>' +
          '<td class="scoreboard-pos-cell">' +
            '<div class="scoreboard-pos-num">' + pl.pos + ' / 40</div>' +
            '<div class="player-progress">' +
              '<div class="player-progress-bar" style="width:' + pct + '%;background:' + st.color + '"></div>' +
            '</div>' +
          '</td>' +
          '<td>' +
            '<span class="scoreboard-remain' + (remain === 0 ? ' is-done' : '') + '">' +
              (remain === 0 ? '★ เส้นชัย!' : 'อีก ' + remain + ' ช่อง') +
            '</span>' +
          '</td>' +
          '<td>' +
            (gain === null
              ? '<span class="scoreboard-gain is-zero">—</span>'
              : '<span class="scoreboard-gain' + (gain === 0 ? ' is-zero' : '') + '">+' + gain + ' ช่อง</span>') +
          '</td>' +
        '</tr>'
      )
    })
    .join('')

  if (duelBox) {
    if (s.phase !== 'finish' && bottom.fighters.length >= 2) {
      const listText = bottom.fighters
        .map(f => '<strong>' + escapeHtml(f.name) + '</strong> (ช่อง ' + f.pos + ')')
        .join(' VS ')
      duelBox.innerHTML =
        '<div class="standings-duel-title">⚔ ผู้เข้าดวล 2 อันดับท้ายปัจจุบัน (จุดดวลช่อง 20 และ 30)</div>' +
        '<div class="standings-duel-sub">' + listText + ' • ผู้ชนะพุ่ง +6 ช่อง</div>'
      duelBox.hidden = false
    } else {
      duelBox.hidden = true
    }
  }
}

export function openScoreboard(s = currentStateRef) {
  const modal = document.getElementById('scoreboard-modal')
  if (!modal) return
  if (s) renderScoreboard(s)
  if (!scoreboardOpen) previousFocus = document.activeElement
  for (const selector of ['main', '.lobby-topbar']) {
    const region = document.querySelector(selector)
    if (region) region.inert = true
  }
  scoreboardOpen = true
  modal.hidden = false
  const closeBtn = document.getElementById('btn-close-scoreboard')
  if (closeBtn) closeBtn.focus()
}

export function closeScoreboard() {
  const modal = document.getElementById('scoreboard-modal')
  if (!modal || modal.hidden) return
  scoreboardOpen = false
  modal.hidden = true
  for (const selector of ['main', '.lobby-topbar']) {
    const region = document.querySelector(selector)
    if (region) region.inert = false
  }
  if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
  previousFocus = null
}

export function isScoreboardOpen() {
  return scoreboardOpen
}

export function initScoreboardModal() {
  const topBtn = document.getElementById('btn-scoreboard-top')
  const closeBtn = document.getElementById('btn-close-scoreboard')
  const backdrop = document.getElementById('scoreboard-backdrop')

  if (topBtn) {
    topBtn.addEventListener('click', () => {
      audio()?.uiClick()
      openScoreboard()
    })
  }
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      audio()?.uiClick()
      closeScoreboard()
    })
  }
  if (backdrop) {
    backdrop.addEventListener('click', () => {
      audio()?.uiClick()
      closeScoreboard()
    })
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && scoreboardOpen) {
      e.preventDefault()
      closeScoreboard()
    }
  })
}

// Board intro shown for the first ~6 s of each round: pieces hop to their new squares,
// the camera zooms to the leader, then a banner shows the mini-game name and how to play.
import { games } from './rules.mjs'
import { MODE_INSTRUCTIONS } from './game-ui.mjs'
import { avatarOf } from './avatars.mjs'

export const INTRO_MS = 6000
const ICON = { code: '🔢', order: '🧩', closest: '🎯', gap: '📏', ranges: '🗂️', duel: '⚔️' }
const FIXED = { 5: 'code', 10: 'order', 15: 'closest', 20: 'duel', 25: 'gap', 30: 'duel', 35: 'ranges' }
let lastPos = null          // seat -> pos at the previous intro
let playedKey = null
let timers = []
const later = (f, ms) => timers.push(setTimeout(f, ms))

function esc(t) { return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]) }

// Remember positions while the game is in other phases, so the next intro walks from them.
export function trackPositions(s) {
  if (!s?.players) return
  if (s.phase === 'lobby') { lastPos = null; playedKey = null; return }
  if (!lastPos) lastPos = Object.fromEntries(s.players.map(p => [p.seat, s.phase === 'reveal' ? p.pos - (s.results?.scores?.find(x => x.seat === p.seat)?.pts || 0) : p.pos]))
}

export function stopIntro() {
  timers.forEach(clearTimeout); timers = []
  document.getElementById('m3-intro')?.remove()
  document.body.classList.remove('m3-intro-on')
}

// msLeft: server time left in the round. The intro uses the part above the normal answer time.
export function maybePlayIntro(s, msLeft) {
  if (!s || !['answer', 'duel'].includes(s.phase) || (s.phase === 'duel' && s.turn > 0)) return
  const key = s.room + ':' + s.n
  if (playedKey === key) return
  playedKey = key
  const normal = s.tpct === 0 ? 3600000 : Math.round((s.phase === 'duel' ? 15 : 35) * (s.tpct ?? 100) / 100) * 1000
  const budget = Math.min(INTRO_MS, msLeft - normal)
  const from = lastPos || {}
  lastPos = Object.fromEntries(s.players.map(p => [p.seat, p.pos]))
  if (!(budget > 1500) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  play(s, from, budget)
}

function layout(width) {
  const cols = 10, padX = 46, rowH = 112, top = 64
  const sx = (width - padX * 2) / (cols - 1)
  return k => { // k = 0..39 (square k+1)
    const row = Math.floor(k / cols), col = k % cols, x = row % 2 === 0 ? col : cols - 1 - col
    return { x: padX + x * sx, y: top + (3 - row) * rowH }
  }
}

function boardHtml(s, W, H, pos, lead) {
  let path = ''
  for (let k = 0; k < 40; k++) { const p = pos(k); path += (k ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y }
  let squares = ''
  for (let k = 0; k < 40; k++) {
    const n = k + 1, p = pos(k), g = FIXED[n]
    const cls = n === 40 ? 'is-goal' : g === 'duel' ? 'is-duel' : g ? 'is-fixed' : ''
    squares += '<div class="m3-sq ' + cls + (n === lead ? ' is-lead' : '') + '" style="left:' + p.x + 'px;top:' + p.y + 'px">' +
      (n === 40 ? '<i>🏁</i>' : g ? '<i>' + ICON[g] + '</i>' : '') + n + '</div>'
  }
  const toks = s.players.map((p, i) => {
    const a = avatarOf(p)
    return '<div class="m3-tok" data-seat="' + p.seat + '" style="background:' + a.color + ';z-index:' + (10 + i) + '"><span class="m3-tok-nm">' + esc(p.name) + '</span>' + a.icon + '</div>'
  }).join('')
  return '<svg class="m3-path" width="' + W + '" height="' + H + '"><path d="' + path + '"/></svg>' + squares + toks
}
function placeToken(pos, el, p, i, hop) {
  const q = p > 0 ? pos(Math.min(39, p - 1)) : { x: pos(0).x - 40, y: pos(0).y + 40 }
  el.style.left = q.x + ((i % 3) - 1) * 14 + 'px'
  el.style.top = q.y - 30 - Math.floor(i / 3) * 10 + 'px'
  if (hop) { el.classList.remove('is-hop'); void el.offsetWidth; el.classList.add('is-hop') }
}

// The snake board on demand (🗺️ button): current squares, scaled to fit the screen.
export function showBoard(s) {
  document.getElementById('m3-board')?.remove()
  const W = 960, H = 64 + 3 * 112 + 70, pos = layout(W)
  const lead = Math.max(0, ...s.players.map(p => p.pos))
  const scale = Math.min(1, (window.innerWidth - 20) / W, (window.innerHeight - 150) / H)
  const ov = document.createElement('div')
  ov.id = 'm3-board'
  ov.className = 'm3-intro m3-board-view'
  ov.setAttribute('role', 'dialog')
  ov.setAttribute('aria-label', 'กระดาน')
  const rows = [...s.players].sort((a, b) => b.pos - a.pos).map(p => '<span>' + avatarOf(p).icon + ' ' + esc(p.name) + ' <b>' + p.pos + '</b></span>').join('')
  ov.innerHTML = '<div class="m3-board-head"><strong>🗺️ กระดาน (ช่อง 0 → 40)</strong><button type="button" class="btn btn-ghost btn-sm" data-close>✕ ปิด</button></div>' +
    '<div class="m3-board-fit" style="width:' + W * scale + 'px;height:' + H * scale + 'px"><div class="m3-stage" style="width:' + W + 'px;height:' + H + 'px;transform:scale(' + scale + ');transform-origin:0 0"><div class="m3-world">' + boardHtml(s, W, H, pos, lead) + '</div></div></div>' +
    '<div class="m3-board-legend">' + rows + '</div>' +
    '<p class="m3-board-key">🔢 🧩 🎯 📏 🗂️ ช่องมินิเกมประจำ · ⚔️ ช่องดวล 20 และ 30 · 🏁 เส้นชัย</p>'
  document.body.append(ov)
  s.players.forEach((p, i) => placeToken(pos, ov.querySelector('.m3-tok[data-seat="' + p.seat + '"]'), p.pos, i))
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey) }
  const onKey = e => { if (e.key === 'Escape') close() }
  document.addEventListener('keydown', onKey)
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) close() })
}

function play(s, from, budget) {
  stopIntro()
  document.getElementById('m3-board')?.remove()
  const mode = s.phase === 'duel' ? 'duel' : s.mode
  const lead = Math.max(...s.players.map(p => p.pos))
  const ov = document.createElement('div')
  ov.id = 'm3-intro'
  ov.className = 'm3-intro'
  ov.setAttribute('aria-hidden', 'true')
  document.body.append(ov)
  document.body.classList.add('m3-intro-on')
  const W = Math.min(1000, window.innerWidth - 24), H = 64 + 3 * 112 + 70
  const pos = layout(W)
  ov.innerHTML =
    '<div class="m3-stage" style="width:' + W + 'px;height:' + H + 'px">' +
      '<div class="m3-world">' + boardHtml(s, W, H, pos, lead) + '</div>' +
      '<div class="m3-banner"><div class="m3-banner-ic">' + (ICON[mode] || '🎲') + '</div>' +
        '<small>รอบ ' + s.n + (lead > 0 ? ' · ผู้นำอยู่ช่อง ' + lead : '') + '</small>' +
        '<h2>' + esc(games[mode] || mode) + '</h2>' +
        '<p>' + esc(MODE_INSTRUCTIONS[mode] || '') + '</p></div>' +
    '</div>'
  const world = ov.querySelector('.m3-world')
  const place = (el, p, i, hop) => placeToken(pos, el, p, i, hop)
  const f = budget / INTRO_MS
  s.players.forEach((p, i) => {
    const el = ov.querySelector('.m3-tok[data-seat="' + p.seat + '"]')
    const start = Math.min(p.pos, from[p.seat] ?? p.pos)
    place(el, start, i)
    const steps = p.pos - start
    const stepMs = Math.min(300, (1900 * f) / Math.max(1, steps))
    for (let k = 1; k <= steps; k++) later(() => { place(el, start + k, i, true); if (k === steps) window.TimeRaceAudio?.cardDraw?.() }, 250 + k * stepMs)
  })
  const target = lead > 0 ? pos(Math.min(39, lead - 1)) : pos(0)
  const sc = 1.7
  later(() => { world.style.transform = 'translate(' + (W / 2 - target.x * sc) + 'px,' + (H / 2 - target.y * sc) + 'px) scale(' + sc + ')' }, 2100 * f)
  later(() => { ov.classList.add('is-banner'); window.TimeRaceAudio?.uiClick?.() }, 2700 * f)
  later(() => ov.classList.add('is-out'), budget - 500)
  later(stopIntro, budget)
}

/* ==========================================================================
   แข่งข้ามเวลา — Active Gameplay UI Module (Sunlit Era-Passport — Prototype v3)
   Covers: waiting, answer (all 5 minigames + submitted), duel, reveal, finish
   ========================================================================== */

import { games, active, winners, leader } from './rules.mjs'
import {
  MAX_TILE,
  GAME_META,
  escapeHtml,
  prefersReducedMotion,
  getPlayerStyle,
  renderHtmlToken,
  renderIconSVG,
  mountHorizontalBoard,
  animateBoardMoves,
  clearBoardWalkTimers,
  setLastRoundGains,
  resetBoardCache,
  renderScoreboard,
  isScoreboardOpen,
  initScoreboardModal
} from './board.mjs'

const TOPIC_META = {
  thai: { label: 'ไทย', cls: 'badge-topic-thai', icon: '★' },
  world: { label: 'โลก', cls: 'badge-topic-world', icon: '◎' }
}

const KIND_META = {
  history: { label: 'ประวัติศาสตร์', short: 'ประวัติฯ', cls: 'badge-kind-history' },
  invention: { label: 'สิ่งประดิษฐ์', short: 'สิ่งประดิษฐ์', cls: 'badge-kind-invention' },
  culture: { label: 'วัฒนธรรมและสังคม', short: 'วัฒนธรรม', cls: 'badge-kind-culture' },
  discovery: { label: 'การค้นพบ', short: 'การค้นพบ', cls: 'badge-kind-discovery' }
}

/* Official 0–9 Time Ranges from DESIGN.md */
const TIME_RANGES = [
  { id: 0, start: 1000, end: 1399, label: '1000–1399', short: '1000–1399' },
  { id: 1, start: 1400, end: 1599, label: '1400–1599', short: '1400–1599' },
  { id: 2, start: 1600, end: 1799, label: '1600–1799', short: '1600–1799' },
  { id: 3, start: 1800, end: 1869, label: '1800–1869', short: '1800–1869' },
  { id: 4, start: 1870, end: 1913, label: '1870–1913', short: '1870–1913' },
  { id: 5, start: 1914, end: 1945, label: '1914–1945', short: '1914–1945' },
  { id: 6, start: 1946, end: 1969, label: '1946–1969', short: '1946–1969' },
  { id: 7, start: 1970, end: 1989, label: '1970–1989', short: '1970–1989' },
  { id: 8, start: 1990, end: 2009, label: '1990–2009', short: '1990–2009' },
  { id: 9, start: 2010, end: 2026, label: '2010–2026', short: '2010–2026' }
]

export const MODE_INSTRUCTIONS = {
  code: 'พิมพ์ปี ค.ศ. 4 หลัก ถูกตำแหน่งละ +1 ช่อง (สูงสุด 4 ช่อง)',
  closest: 'ทายปี ค.ศ. 4 หลัก ใกล้สุดรับ +4 ช่อง • คลาดไม่เกิน 5 ปีรับ +2 ช่อง',
  gap: 'ทายจำนวนปีที่ห่างกันของ 2 เหตุการณ์ (1–4 หลัก) ใกล้สุดรับ +4 ช่อง',
  order: 'เรียง 4 เหตุการณ์จากเก่าสุด → ใหม่สุด ถูกตำแหน่งละ +1 ช่อง (ลากหรือแตะ 2 ใบเพื่อสลับ)',
  ranges: 'จับคู่เหตุการณ์ทั้ง 4 ใบกับช่วงเวลาหมายเลข 0–9 ถูกใบละ +1 ช่อง (สูงสุด 4 ช่อง)',
  duel: 'ผลัดกันทายปี ค.ศ. 4 หลัก ครั้งละ 15 วินาที ระบบบอกมากกว่า/น้อยกว่า ทายตรงปีพุ่ง +6 ช่อง!'
}

const CARD_LETTERS = ['A', 'B', 'C', 'D']

/* Module-scoped UI runtime cache (no game logic mutated) */
let lastScreenKey = null
let activeKeydownHandler = null
let revealTimers = []
let confettiRaf = null
let lastClockTick = { key: null, left: null }
let draftKey = null
let autoSentKey = null
function roundKey(s) { return [s.phase, s.n, s.turn].join('/') }
function markDraft(e) {
  const s = window.__raceState
  if (!s || !['answer', 'duel'].includes(s.phase)) return
  if (e.target?.closest?.('#lb-drawer, .game-topbar, [data-no-draft]')) return
  draftKey = roundKey(s)
}
for (const t of ['pointerdown', 'keydown', 'input']) document.addEventListener(t, markDraft, true)
let lastSubmittedByRound = new Map()
let duelHistoryState = { key: null, entries: [], seenTurns: new Set() }
let lastRenderedState = null

function audio() {
  return window.TimeRaceAudio
}

function clearRevealTimers() {
  for (const t of revealTimers) {
    clearTimeout(t)
    clearInterval(t)
  }
  revealTimers = []
}

function stopConfetti() {
  if (confettiRaf) {
    cancelAnimationFrame(confettiRaf)
    confettiRaf = null
  }
}

function detachKeydownHandler() {
  if (activeKeydownHandler) {
    document.removeEventListener('keydown', activeKeydownHandler)
    activeKeydownHandler = null
  }
}

export function resetGameUiCache() {
  lastScreenKey = null
  detachKeydownHandler()
  clearRevealTimers()
  clearBoardWalkTimers()
  stopConfetti()
  lastClockTick = { key: null, left: null }
  lastSubmittedByRound.clear()
  duelHistoryState = { key: null, entries: [], seenTurns: new Set() }
  lastRenderedState = null
  resetBoardCache()
  setGameViewChrome(false, null)
}

export function initGameShell() {
  initScoreboardModal()
}

function setGameViewChrome(inGame, s) {
  document.body.classList.toggle('is-game-view', Boolean(inGame))
  const scoreTopBtn = document.getElementById('btn-scoreboard-top')
  if (scoreTopBtn) scoreTopBtn.hidden = !inGame
  const boardTopBtn = document.getElementById('btn-board-top')
  if (boardTopBtn) boardTopBtn.hidden = !inGame

  const brandSub = document.querySelector('.lobby-brand-sub')
  if (brandSub) {
    if (inGame && s) {
      const me = s.players?.find(p => p.seat === s.me)
      brandSub.textContent =
        'ห้อง ' + s.code + ' • รอบ ' + s.n + (me ? ' • ' + me.name : '')
    } else {
      brandSub.textContent = 'แผนที่เดินทางข้ามยุค · ออนไลน์ 2–8 คน'
    }
  }
}

/* --------------------------------------------------------------------------
   Card Badges, Image + Credit & Kind Fallback SVG Icons (Req 5)
   -------------------------------------------------------------------------- */
function renderBadgesHtml(card, compact = false) {
  const topic = TOPIC_META[card?.topic] || TOPIC_META.world
  const kind = KIND_META[card?.kind] || KIND_META.history
  return (
    '<div class="badge-row">' +
      '<span class="badge ' + topic.cls + '">' + topic.icon + ' ' + topic.label + '</span>' +
      '<span class="badge ' + kind.cls + '">' + (compact ? kind.short : kind.label) + '</span>' +
    '</div>'
  )
}

function getKindIllustrationSvg(kind) {
  if (kind === 'invention') {
    return (
      '<svg viewBox="0 0 64 64" class="kind-art-svg" aria-hidden="true">' +
        '<circle cx="32" cy="24" r="14" fill="#FDE047" stroke="#B45309" stroke-width="3"/>' +
        '<path d="M24 37h16v6a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4v-6z" fill="#F59E0B" stroke="#92400E" stroke-width="2.6"/>' +
        '<path d="M27 25c2-4 8-4 10 0" fill="none" stroke="#92400E" stroke-width="2.8" stroke-linecap="round"/>' +
        '<g stroke="#D97706" stroke-width="2.6" stroke-linecap="round">' +
          '<line x1="32" y1="4" x2="32" y2="8"/>' +
          '<line x1="12" y1="24" x2="16" y2="24"/>' +
          '<line x1="48" y1="24" x2="52" y2="24"/>' +
          '<line x1="18" y1="10" x2="21" y2="13"/>' +
          '<line x1="46" y1="10" x2="43" y2="13"/>' +
        '</g>' +
      '</svg>'
    )
  }
  if (kind === 'culture') {
    return (
      '<svg viewBox="0 0 64 64" class="kind-art-svg" aria-hidden="true">' +
        '<rect x="12" y="14" width="40" height="36" rx="10" fill="#F5D0FE" stroke="#86198F" stroke-width="3"/>' +
        '<path d="M22 28c2.5-3 5.5-3 8 0M34 28c2.5-3 5.5-3 8 0" fill="none" stroke="#86198F" stroke-width="2.8" stroke-linecap="round"/>' +
        '<path d="M23 37c4 5 14 5 18 0" fill="none" stroke="#A21CAF" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="19" cy="18" r="4" fill="#F472B6"/>' +
        '<circle cx="45" cy="18" r="4" fill="#C084FC"/>' +
      '</svg>'
    )
  }
  if (kind === 'discovery') {
    return (
      '<svg viewBox="0 0 64 64" class="kind-art-svg" aria-hidden="true">' +
        '<circle cx="28" cy="28" r="15" fill="#A7F3D0" stroke="#065F46" stroke-width="3"/>' +
        '<circle cx="28" cy="28" r="7" fill="#ECFDF5" stroke="#10B981" stroke-width="2.4"/>' +
        '<line x1="39" y1="39" x2="52" y2="52" stroke="#065F46" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M47 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" fill="#F59E0B"/>' +
      '</svg>'
    )
  }
  /* history (default) */
  return (
    '<svg viewBox="0 0 64 64" class="kind-art-svg" aria-hidden="true">' +
      '<rect x="10" y="46" width="44" height="7" rx="3" fill="#FCA5A5" stroke="#991B1B" stroke-width="2.6"/>' +
      '<polygon points="32,10 54,22 10,22" fill="#FECACA" stroke="#991B1B" stroke-width="2.8" stroke-linejoin="round"/>' +
      '<rect x="16" y="22" width="6" height="24" fill="#FEE2E2" stroke="#991B1B" stroke-width="2.4"/>' +
      '<rect x="29" y="22" width="6" height="24" fill="#FEE2E2" stroke="#991B1B" stroke-width="2.4"/>' +
      '<rect x="42" y="22" width="6" height="24" fill="#FEE2E2" stroke="#991B1B" stroke-width="2.4"/>' +
    '</svg>'
  )
}

function isSafeImageUrl(url) {
  if (typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed) return false
  try {
    const u = new URL(trimmed)
    return u.origin === 'https://upload.wikimedia.org' && !u.username && !u.password
  } catch {
    return false
  }
}

function formatImageCreditHtml(credit) {
  if (typeof credit !== 'string' || !credit.trim()) return ''
  const raw = credit.trim()
  const parts = raw.split(/\s*·\s*/).filter(Boolean)
  const formatted = parts.map(part => {
    if (/^https?:\/\//i.test(part)) {
      return (
        '<a class="card-credit-link" href="' + escapeHtml(part) + '" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>'
      )
    }
    return escapeHtml(part)
  })
  return formatted.join(' · ')
}

function renderCardMediaHtml(card, options = {}) {
  const { compact = false, showCredit = true } = options
  const kind = KIND_META[card?.kind] ? card.kind : 'history'
  const kindInfo = KIND_META[kind]
  const imgUrl = isSafeImageUrl(card?.image) ? card.image.trim() : ''
  const creditHtml = showCredit ? formatImageCreditHtml(card?.imageCredit) : ''

  const fallbackHtml =
    '<div class="card-media-fallback is-kind-' + kind + (compact ? ' is-compact' : '') + '"' + (imgUrl ? ' hidden' : '') + '>' +
      getKindIllustrationSvg(kind) +
      (!compact ? '<span class="card-media-kind-label">' + escapeHtml(kindInfo.label) + '</span>' : '') +
    '</div>'

  if (!imgUrl) {
    return '<div class="card-media' + (compact ? ' card-media--compact' : '') + '">' + fallbackHtml + '</div>'
  }

  return (
    '<figure class="card-media' + (compact ? ' card-media--compact' : '') + '">' +
      '<div class="card-media-frame">' +
        '<span class="card-media-backdrop" aria-hidden="true" style="background-image:url(&quot;' + escapeHtml(imgUrl) + '&quot;)"></span>' +
        '<img class="card-media-img" src="' + escapeHtml(imgUrl) + '" alt="' + escapeHtml(card?.title || '') + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
        fallbackHtml +
      '</div>' +
      (creditHtml
        ? '<figcaption class="card-media-credit">' + creditHtml + '</figcaption>'
        : '') +
    '</figure>'
  )
}

function bindCardImageFallbacks(rootEl) {
  if (!rootEl) return
  const imgs = rootEl.querySelectorAll('img.card-media-img')
  for (const img of imgs) {
    const activateFallback = () => {
      img.hidden = true
      img.closest('.card-media-frame')?.classList.add('is-broken')
      const media = img.closest('.card-media')
      const fb = media?.querySelector('.card-media-fallback')
      const cap = media?.querySelector('.card-media-credit')
      if (fb) fb.hidden = false
      if (cap) cap.hidden = true
    }
    img.addEventListener('error', activateFallback, { once: true })
    if (img.complete && img.naturalWidth === 0) {
      activateFallback()
    }
  }
}

/* --------------------------------------------------------------------------
   Server-Synced SVG Ring Countdown Timer
   -------------------------------------------------------------------------- */
// Seconds to answer (room setting tpct: percent of normal, 0 = no limit)
export function roundSeconds(s) {
  const tpct = s?.tpct ?? 100
  if (tpct === 0) return Infinity
  return Math.round((s?.phase === 'duel' ? 15 : 35) * tpct / 100)
}
const noLimit = s => s?.tpct === 0 && (s.phase === 'answer' || s.phase === 'duel')
function getTimerMaxSeconds(s) {
  if (!s) return 35
  if (s.phase === 'reveal') return 15
  const sec = roundSeconds(s)
  return Number.isFinite(sec) ? sec : 3600
}
const turnSecText = s => noLimit(s) ? 'ไม่จำกัดเวลา' : roundSeconds(s) + ' วินาที'

function renderTimerWidgetHtml(s, initialLabel = 'เวลาที่เหลือ') {
  const maxSec = getTimerMaxSeconds(s)
  return (
    '<div id="game-timer-widget" class="timer-widget" role="timer" aria-live="polite" data-timer-max="' + maxSec + '">' +
      '<div class="timer-ring" aria-hidden="true">' +
        '<svg viewBox="0 0 44 44">' +
          '<circle class="timer-ring-bg" cx="22" cy="22" r="18"></circle>' +
          '<circle id="game-timer-ring-fg" class="timer-ring-fg" cx="22" cy="22" r="18"></circle>' +
        '</svg>' +
        '<span id="game-timer-digits" class="timer-digits">' + maxSec + '</span>' +
      '</div>' +
      '<div class="timer-meta">' +
        '<span class="timer-label">' + escapeHtml(initialLabel) + '</span>' +
        '<span id="game-timer-status" class="timer-status">กำลังจับเวลา</span>' +
      '</div>' +
    '</div>'
  )
}

/**
 * Called from main.mjs 150ms interval with server-synced `left` seconds.
 */
export function updateGameClock(left, s) {
  // The keypad can be several screens below the round header on a phone.
  const brand = document.querySelector('.lobby-brand-title')
  if (brand) brand.dataset.clock = left != null && ['answer','duel','reveal'].includes(s?.phase)
    ? (noLimit(s) && left > 3 ? '⏱ ∞' : '⏱ ' + left + ' วิ') : ''
  const widget = document.getElementById('game-timer-widget')
  if (!widget || !s) return

  const digits = document.getElementById('game-timer-digits')
  const ring = document.getElementById('game-timer-ring-fg')
  const status = document.getElementById('game-timer-status')

  if (left === null || left === undefined) {
    widget.hidden = true
    return
  }
  widget.hidden = false
  if (noLimit(s) && left > 3) {
    widget.classList.remove('is-warn', 'is-danger')
    if (digits) digits.textContent = '∞'
    if (ring) ring.style.strokeDashoffset = '0'
    if (status) status.textContent = s.phase === 'answer' && s.sent ? 'ส่งแล้ว รอเพื่อน' : 'ไม่จำกัดเวลา'
    document.getElementById('m3-countdown')?.remove()
    return
  }

  const maxSec = parseInt(widget.getAttribute('data-timer-max'), 10) || getTimerMaxSeconds(s)
  const clamped = Math.min(maxSec, Math.max(0, left))
  const warnAt = maxSec <= 15 ? 5 : 15
  const dangerAt = maxSec <= 10 ? 3 : 5

  if (digits) digits.textContent = String(clamped)

  if (ring) {
    const circumference = 2 * Math.PI * 18
    ring.style.strokeDasharray = String(circumference)
    const ratio = Math.max(0, Math.min(1, clamped / maxSec))
    ring.style.strokeDashoffset = String(circumference * (1 - ratio))
  }

  const isActiveTurn = (s.phase === 'answer' && !s.sent) ||
    (s.phase === 'duel' && s.queue?.length && active(s.queue, s.turn) === s.me)

  const tickKey = roundKey(s)
  window.__raceState = s
  const online = (s.players || []).filter(p => p.online !== false)
  const allIn = s.phase === 'answer' && online.length > 0 && online.every(p => p.sent)
  let cd = document.getElementById('m3-countdown')
  if (allIn && clamped > 0 && clamped <= 3) {
    if (!cd) { cd = document.createElement('div'); cd.id = 'm3-countdown'; cd.className = 'm3-countdown'; document.body.append(cd) }
    if (cd.dataset.n !== String(clamped)) {
      cd.dataset.n = String(clamped)
      cd.innerHTML = '<small>ทุกคนส่งแล้ว เฉลยใน</small><b>' + clamped + '</b>'
      cd.classList.remove('is-pop'); void cd.offsetWidth; cd.classList.add('is-pop')
      audio()?.timerLow(clamped)
    }
  } else if (cd) cd.remove()
  if (isActiveTurn && clamped <= 1 && draftKey === tickKey && autoSentKey !== tickKey) {
    const btn = document.querySelector('#btn-yg-submit, #btn-submit-order, #btn-submit-ranges')
    if (btn && !btn.disabled) { autoSentKey = tickKey; btn.click() }
  }
  const prevLeft = lastClockTick.key === tickKey ? lastClockTick.left : null
  const changed = prevLeft !== clamped

  widget.classList.toggle('is-warn', clamped <= warnAt && clamped > dangerAt)
  widget.classList.toggle('is-danger', clamped <= dangerAt)

  if (changed && isActiveTurn) {
    if (clamped <= 10 && clamped > 0) {
      audio()?.timerLow(clamped)
      if (clamped <= 5) setTimeout(() => audio()?.timerLow(clamped), 500)
      if (!prefersReducedMotion()) {
        widget.classList.remove('is-shaking')
        void widget.offsetWidth
        widget.classList.add('is-shaking')
      }
    } else if (clamped === 0 && prevLeft !== null && prevLeft > 0) {
      audio()?.timeUp()
    }
  }

  lastClockTick = { key: tickKey, left: clamped }

  if (status) {
    if (s.phase === 'reveal') {
      status.textContent = clamped === 0 ? 'กำลังเปิดรอบถัดไป...' : 'รอบถัดไปอัตโนมัติ'
    } else if (s.phase === 'answer' && s.sent) {
      status.textContent = clamped === 0 ? 'กำลังเปิดเฉลย...' : 'ส่งแล้ว รอเพื่อน'
    } else if (clamped === 0) {
      status.textContent = 'หมดเวลาแล้ว!'
    } else if (s.phase === 'duel' && !isActiveTurn) {
      status.textContent = 'กำลังชมการดวล'
    } else if (clamped <= dangerAt) {
      status.textContent = 'รีบส่งคำตอบ!'
    } else {
      status.textContent = 'กำลังจับเวลา'
    }
  }
}

/* --------------------------------------------------------------------------
   Shared Numeric Helpers & Duel History Tracker
   -------------------------------------------------------------------------- */
function sanitizeNumericString(raw) {
  const str = String(raw || '')
  const thaiDigits = '๐๑๒๓๔๕๖๗๘๙'
  let out = ''
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]
    const thaiIdx = thaiDigits.indexOf(ch)
    if (thaiIdx !== -1) out += String(thaiIdx)
    else if (ch >= '0' && ch <= '9') out += ch
    if (out.length >= 4) break
  }
  return out
}

function parseDuelHint(hintStr) {
  if (!hintStr) return null
  const text = String(hintStr).trim()
  if (text.includes('หมดเวลา')) {
    return { type: 'timeout', guess: null, label: 'หมดเวลา', raw: text }
  }
  const m = text.match(/(\d{1,4})/)
  const guess = m ? parseInt(m[1], 10) : null
  if (text.includes('มากกว่า')) {
    return { type: 'higher', guess, label: 'มากกว่า', raw: text }
  }
  if (text.includes('น้อยกว่า')) {
    return { type: 'lower', guess, label: 'น้อยกว่า', raw: text }
  }
  return { type: 'info', guess, label: text, raw: text }
}

function syncDuelHistory(s) {
  const key = s.room + ':' + s.n
  if (duelHistoryState.key !== key) {
    duelHistoryState = { key, entries: [], seenTurns: new Set() }
  }
  if (s.phase === 'duel' && s.turn > 0 && s.hint && !duelHistoryState.seenTurns.has(s.turn)) {
    duelHistoryState.seenTurns.add(s.turn)
    const prevSeat = Array.isArray(s.queue) && s.queue.length
      ? active(s.queue, s.turn - 1)
      : null
    const parsed = parseDuelHint(s.hint)
    duelHistoryState.entries.push({
      turn: s.turn,
      seat: prevSeat,
      parsed
    })
    return true /* newly added turn entry */
  }
  return false
}

function computeDuelBounds(entries) {
  let minYear = 1000
  let maxYear = 2026
  let hasBound = false
  for (const item of entries) {
    const p = item.parsed
    if (!p || p.guess == null) continue
    if (p.type === 'higher') {
      minYear = Math.max(minYear, p.guess + 1)
      hasBound = true
    } else if (p.type === 'lower') {
      maxYear = Math.min(maxYear, p.guess - 1)
      hasBound = true
    }
  }
  if (!hasBound || minYear > maxYear) return null
  return { minYear, maxYear }
}

// A normal round starts only after prior checkpoints have been resolved.
// During reveal, reconstruct that starting position even after a reload.
function getInferredMarks(s) {
  if (typeof s.marks === 'number') return s.marks
  if (s.phase === 'waiting') return null
  const gains = new Map((s.phase === 'reveal' ? s.results?.scores ?? [] : [])
    .map(b => [b.seat, b.pts]))
  const before = leader(s.players.map(p => ({pos: p.pos - (gains.get(p.seat) ?? 0)})))
  return Number(before >= 20) + Number(before >= 30)
}

function renderSubmittedPillHtml(s) {
  const total = s.players.length
  const done = Math.min(total, s.count || 0)
  let dots = ''
  for (let i = 0; i < total; i++) {
    dots += '<span class="submitted-dot' + (i < done ? ' is-done' : '') + '"></span>'
  }
  const text = done >= total
    ? 'ส่งครบ ' + done + '/' + total + ' คนแล้ว'
    : 'ส่งแล้ว ' + done + '/' + total + ' คน'

  return (
    '<div class="submitted-pill" data-submitted-pill>' +
      '<span class="submitted-dots" aria-hidden="true">' + dots + '</span>' +
      '<span data-submitted-text>' + text + '</span>' +
    '</div>'
  )
}

function patchSubmittedIndicators(container, s) {
  const pill = container.querySelector('[data-submitted-pill]')
  if (pill) {
    const tmp = document.createElement('div')
    tmp.innerHTML = renderSubmittedPillHtml(s)
    pill.replaceWith(tmp.firstElementChild)
  }
  const waitGrid = container.querySelector('[data-wait-roster]')
  if (waitGrid) {
    renderWaitRosterInto(waitGrid, s)
  }
  const waitBar = container.querySelector('[data-wait-progress]')
  if (waitBar) {
    const pct = s.players.length ? Math.round(((s.count || 0) / s.players.length) * 100) : 0
    waitBar.style.width = pct + '%'
  }
  const waitCountLabel = container.querySelector('[data-wait-count-label]')
  if (waitCountLabel) {
    const remain = Math.max(0, s.players.length - (s.count || 0))
    waitCountLabel.textContent =
      remain === 0
        ? 'ส่งครบทุกคนแล้ว! เฉลยใน 3 วิ...'
        : 'ส่งแล้ว ' + (s.count || 0) + ' / ' + s.players.length + ' คน (รออีก ' + remain + ' คน)'
  }
}

/* --------------------------------------------------------------------------
   Mini-Game 1, 2, 3: Code / Closest (4-digit Year) & Gap (2-Card 1–4 digits)
   -------------------------------------------------------------------------- */
function renderYearOrGapMinigame(parent, s, { onSubmit }) {
  const mode = s.mode
  const isGap = mode === 'gap'
  const meta = GAME_META[mode] || GAME_META.code
  const cards = s.cards || []

  const panel = document.createElement('section')
  panel.className = 'panel-card panel-card--yearguess'

  /* Card Stage */
  let stageHtml = ''
  if (!isGap) {
    const card = cards[0]
    stageHtml =
      '<div class="yg-card-stage">' +
        '<article class="yg-event-card is-popping">' +
          '<div class="yg-event-card-head">' +
            renderBadgesHtml(card) +
            '<span class="yg-event-year-tag">ค.ศ. ????</span>' +
          '</div>' +
          renderCardMediaHtml(card) +
          '<h3 class="yg-event-title">' + escapeHtml(card?.title) + '</h3>' +
          '<p class="yg-event-hint">' + escapeHtml(MODE_INSTRUCTIONS[mode]) + '</p>' +
        '</article>' +
      '</div>'
  } else {
    const cA = cards[0]
    const cB = cards[1]
    stageHtml =
      '<div class="yg-card-stage">' +
        '<div class="yg-gap-pair">' +
          '<article class="yg-event-card is-popping">' +
            '<div class="yg-event-card-head">' +
              renderBadgesHtml(cA, true) +
              '<span class="yg-event-year-tag">การ์ด A • ????</span>' +
            '</div>' +
            renderCardMediaHtml(cA) +
            '<h3 class="yg-event-title">' + escapeHtml(cA?.title) + '</h3>' +
          '</article>' +
          '<div class="yg-gap-connector">' +
            '<span class="yg-gap-connector-pill">↔ ห่างกันกี่ปี?</span>' +
          '</div>' +
          '<article class="yg-event-card is-popping">' +
            '<div class="yg-event-card-head">' +
              renderBadgesHtml(cB, true) +
              '<span class="yg-event-year-tag">การ์ด B • ????</span>' +
            '</div>' +
            renderCardMediaHtml(cB) +
            '<h3 class="yg-event-title">' + escapeHtml(cB?.title) + '</h3>' +
          '</article>' +
        '</div>' +
      '</div>'
  }

  panel.innerHTML =
    stageHtml +
    '<div class="yg-answer-box">' +
      '<div class="yg-input-header">' +
        '<label for="yg-native-input" class="yg-input-label">' +
          (isGap
            ? 'กรอกจำนวนปีที่ห่างกัน 1–4 หลัก (แตะช่องตัวเลขเพื่อใช้แป้นมือถือได้)'
            : 'กรอกปี ค.ศ. 4 หลัก (แตะช่องตัวเลขเพื่อใช้แป้นมือถือได้)') +
        '</label>' +
        '<span id="yg-digit-count" class="yg-digit-count">' + (isGap ? '0 หลัก (1–4 หลัก)' : '0 / 4 หลัก') + '</span>' +
      '</div>' +
      '<div id="yg-digit-display" class="yg-digit-display" role="group" aria-label="ช่องกรอกตัวเลขคำตอบ">' +
        (!isGap ? '<span class="yg-unit-pill">ค.ศ.</span>' : '') +
        '<div id="yg-digit-slots" class="yg-digit-slots"></div>' +
        (isGap ? '<span class="yg-unit-pill yg-unit-pill--suffix">ปี</span>' : '') +
        '<input type="text" id="yg-native-input" class="yg-native-input" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="กรอกตัวเลขคำตอบ">' +
      '</div>' +
      '<div id="yg-keypad" class="yg-keypad" role="group" aria-label="แป้นตัวเลข 0 ถึง 9">' +
        '<button type="button" class="yg-key" data-key="1">1</button>' +
        '<button type="button" class="yg-key" data-key="2">2</button>' +
        '<button type="button" class="yg-key" data-key="3">3</button>' +
        '<button type="button" class="yg-key" data-key="4">4</button>' +
        '<button type="button" class="yg-key" data-key="5">5</button>' +
        '<button type="button" class="yg-key" data-key="6">6</button>' +
        '<button type="button" class="yg-key" data-key="7">7</button>' +
        '<button type="button" class="yg-key" data-key="8">8</button>' +
        '<button type="button" class="yg-key" data-key="9">9</button>' +
        '<button type="button" class="yg-key yg-key--clear" data-key="clear">ล้าง</button>' +
        '<button type="button" class="yg-key" data-key="0">0</button>' +
        '<button type="button" class="yg-key yg-key--back" data-key="backspace" aria-label="ลบตัวเลขหลักล่าสุด">⌫ ลบ</button>' +
      '</div>' +
      '<div class="minigame-footer yg-footer">' +
        renderSubmittedPillHtml(s) +
        '<div class="yg-footer-actions">' +
          '<button type="button" id="btn-yg-submit" class="btn btn-primary btn-lg" disabled>' +
            (isGap ? 'ส่งคำตอบ (กรอก 1–4 หลัก)' : 'ส่งคำตอบ (ครบ 4 หลัก)') +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>'

  parent.append(panel)
  bindCardImageFallbacks(panel)

  wireNumericPad(panel, {
    isGap,
    onCommit(val) {
      lastSubmittedByRound.set(s.room + ':' + s.n, { mode, value: val })
      audio()?.yearLock()
      return onSubmit(val)
    }
  })

  return meta
}

function wireNumericPad(scopeEl, { isGap, submitLabelFn, onCommit }) {
  const slotsEl = scopeEl.querySelector('#yg-digit-slots')
  const nativeInput = scopeEl.querySelector('#yg-native-input')
  const countEl = scopeEl.querySelector('#yg-digit-count')
  const keypadEl = scopeEl.querySelector('#yg-keypad')
  const submitBtn = scopeEl.querySelector('#btn-yg-submit')

  let value = ''
  let locked = false

  function isValid() {
    return isGap ? (value.length >= 1 && value.length <= 4) : value.length === 4
  }

  function renderSlots(popIdx = -1) {
    const ready = isValid()
    if (nativeInput && nativeInput.value !== value) nativeInput.value = value
    if (nativeInput) nativeInput.disabled = locked

    if (slotsEl) {
      let html = ''
      for (let i = 0; i < 4; i++) {
        const ch = value[i]
        const cls = ['yg-digit-slot']
        if (ch !== undefined) {
          cls.push('is-filled')
          if (i === popIdx && !prefersReducedMotion()) cls.push('is-pop')
        } else {
          cls.push('is-empty')
          if (!locked && i === value.length) cls.push('is-current')
        }
        const ph = isGap && i > 0 ? '·' : '—'
        html += '<span class="' + cls.join(' ') + '" aria-hidden="true">' + (ch !== undefined ? ch : ph) + '</span>'
      }
      slotsEl.innerHTML = html
    }

    if (countEl) {
      countEl.classList.toggle('is-ready', ready || locked)
      if (locked) countEl.textContent = 'กำลังส่ง...'
      else if (isGap) countEl.textContent = value.length + ' หลัก (1–4 หลัก)'
      else countEl.textContent = value.length + ' / 4 หลัก'
    }

    if (keypadEl) {
      const keys = keypadEl.querySelectorAll('.yg-key')
      for (const btn of keys) {
        const k = btn.getAttribute('data-key')
        if (locked) btn.disabled = true
        else if (k === 'clear' || k === 'backspace') btn.disabled = value.length === 0
        else btn.disabled = value.length >= 4
      }
    }

    if (submitBtn) {
      submitBtn.disabled = locked || !ready
      if (locked) {
        submitBtn.textContent = 'กำลังส่งคำตอบ...'
      } else if (submitLabelFn) {
        submitBtn.textContent = submitLabelFn(value, ready)
      } else if (isGap) {
        submitBtn.textContent = ready
          ? 'ส่งคำตอบ (' + parseInt(value, 10) + ' ปี)'
          : 'ส่งคำตอบ (กรอก 1–4 หลัก)'
      } else {
        submitBtn.textContent = ready
          ? 'ส่งคำตอบ (ค.ศ. ' + value + ')'
          : 'ส่งคำตอบ (ครบ 4 หลัก)'
      }
    }
  }

  function setValue(next, popIdx = -1) {
    if (locked) return
    value = sanitizeNumericString(next)
    renderSlots(popIdx)
  }

  async function doSubmit() {
    if (locked || !isValid()) return
    locked = true
    renderSlots(-1)
    try {
      await Promise.resolve(onCommit(value))
    } finally {
      if (scopeEl.isConnected) {
        locked = false
        renderSlots(-1)
      }
    }
  }

  keypadEl?.addEventListener('click', e => {
    const btn = e.target.closest('.yg-key')
    if (!btn || btn.disabled || locked) return
    const key = btn.getAttribute('data-key')
    audio()?.uiClick()
    if (key === 'clear') setValue('', -1)
    else if (key === 'backspace') setValue(value.slice(0, -1), -1)
    else if (value.length < 4) setValue(value + key, value.length)
  })

  nativeInput?.addEventListener('input', () => {
    if (locked) return
    const cleaned = sanitizeNumericString(nativeInput.value)
    const grew = cleaned.length > value.length
    if (grew) audio()?.uiClick()
    setValue(cleaned, grew ? cleaned.length - 1 : -1)
  })

  nativeInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !locked && isValid()) {
      e.preventDefault()
      doSubmit()
    }
  })

  submitBtn?.addEventListener('click', doSubmit)

  detachKeydownHandler()
  activeKeydownHandler = e => {
    if (locked || isScoreboardOpen() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Enter' && e.target?.closest?.('button, a, [role="button"]')) return
    const tag = e.target?.tagName
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
    if (e.key >= '0' && e.key <= '9' && value.length < 4) {
      e.preventDefault()
      audio()?.uiClick()
      setValue(value + e.key, value.length)
    } else if (e.key === 'Backspace' && value.length > 0) {
      e.preventDefault()
      audio()?.uiClick()
      setValue(value.slice(0, -1), -1)
    } else if (e.key === 'Delete' && value.length > 0) {
      e.preventDefault()
      audio()?.uiClick()
      setValue('', -1)
    } else if (e.key === 'Enter' && isValid()) {
      e.preventDefault()
      doSubmit()
    }
  }
  document.addEventListener('keydown', activeKeydownHandler)

  renderSlots(-1)
}

/* --------------------------------------------------------------------------
   Mini-Game 4: Order (เรียงเวลา — 4 Horizontal Cards, Pointer Drag + Tap Swap)
   -------------------------------------------------------------------------- */
/* Phone layout (prototype v5 option B): 4 slots on top, one big card in the middle, the list of all cards below.
   Tap a list item to see it big; tap a slot (or drag the big card / a list item onto a slot) to place it. */
function renderOrderPhone(parent, s, { onSubmit }) {
  const cards = s.cards || []
  const ids = cards.map((_, i) => CARD_LETTERS[i])
  const prev = lastSubmittedByRound.get(s.room + ':' + s.n)
  let slots = prev?.mode === 'order' && prev.value?.length === ids.length ? [...prev.value] : ids.map(() => null)
  let focus = ids.find(id => !slots.includes(id)) || ids[0]
  let locked = false
  const panel = document.createElement('section')
  panel.className = 'panel-card m3-op'
  parent.append(panel)
  const card = id => cards[ids.indexOf(id)]
  const short = t => { t = String(t || ''); return t.length > 26 ? t.slice(0, 25) + '…' : t }
  function place(id, i) {
    if (locked || i < 0 || i >= slots.length) return
    const from = slots.indexOf(id), there = slots[i]
    if (from === i) { slots[i] = null; focus = id; draw(); return } // tap own slot: take it back
    slots[i] = id
    if (from >= 0) slots[from] = there        // moved between slots: swap
    audio()?.cardDraw()
    const next = ids.find(x => !slots.includes(x))
    focus = there && from < 0 ? there : next || id
    draw()
  }
  function draw() {
    const left = ids.filter(x => !slots.includes(x)).length
    const c = card(focus)
    panel.innerHTML =
      '<div class="m3-op-slots">' + slots.map((id, i) =>
        '<button type="button" class="m3-op-slot' + (id ? ' is-on' : '') + (id && id === focus ? ' is-focus' : '') + '" data-slot="' + i + '">' +
          '<small>' + (i === 0 ? '#1 เก่าสุด' : i === slots.length - 1 ? '#' + (i + 1) + ' ใหม่สุด' : '#' + (i + 1)) + '</small>' +
          (id ? '<b>' + id + '</b><span>' + escapeHtml(short(card(id)?.title)) + '</span>' : '<i>แตะเพื่อวาง</i>') +
        '</button>').join('') + '</div>' +
      '<div class="m3-op-big" data-drag="' + focus + '">' +
        '<div class="m3-op-tag"><b>' + focus + '</b>' + (slots.includes(focus) ? 'อยู่ช่อง #' + (slots.indexOf(focus) + 1) + ' · แตะช่องอื่นเพื่อย้าย' : 'แตะช่องด้านบนเพื่อวางใบนี้') + '</div>' +
        renderCardMediaHtml(c, { showCredit: false }) +
        '<h3 class="m3-op-title">' + escapeHtml(c?.title) + '</h3>' +
      '</div>' +
      '<div class="m3-op-list" role="list">' + ids.map(id => {
        const at = slots.indexOf(id)
        return '<button type="button" role="listitem" class="m3-op-item' + (id === focus ? ' is-focus' : '') + (at >= 0 ? ' is-placed' : '') + '" data-pick="' + id + '" data-drag="' + id + '">' +
          '<b>' + id + '</b><span>' + escapeHtml(card(id)?.title) + '</span><em>' + (at >= 0 ? '#' + (at + 1) : 'ยังไม่วาง') + '</em></button>'
      }).join('') + '</div>' +
      '<div class="minigame-footer">' + renderSubmittedPillHtml(s) +
        '<button type="button" id="btn-submit-order" class="btn btn-primary btn-lg"' + (locked ? ' disabled' : '') + '>' +
          (locked ? 'กำลังส่งคำตอบ...' : left ? 'ส่งคำตอบ (เหลือ ' + left + ' ใบ เรียงตามรายการ)' : 'ส่งคำตอบ (ล็อกลำดับ)') + '</button></div>'
    bindCardImageFallbacks(panel)
  }
  let drag = null
  panel.addEventListener('pointerdown', e => {
    const src = e.target.closest('[data-drag]')
    if (!src || locked) return
    drag = { id: src.dataset.drag, x: e.clientX, y: e.clientY, ghost: null }
  })
  window.addEventListener('pointermove', e => {
    if (!drag) return
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return
      drag.ghost = document.createElement('div')
      drag.ghost.className = 'm3-op-ghost'
      drag.ghost.textContent = drag.id + ' · ' + short(card(drag.id)?.title)
      document.body.append(drag.ghost)
    }
    drag.ghost.style.left = e.clientX + 'px'
    drag.ghost.style.top = e.clientY + 'px'
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.m3-op-slot')
    panel.querySelectorAll('.m3-op-slot').forEach(x => x.classList.toggle('is-over', x === over))
  })
  const endDrag = e => {
    if (!drag) return
    const d = drag; drag = null
    if (!d.ghost) return
    d.ghost.remove()
    panel.dataset.dragged = '1'
    const over = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.m3-op-slot')
    if (over) { focus = d.id; place(d.id, Number(over.dataset.slot)) } else draw()
  }
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
  panel.addEventListener('click', async e => {
    if (panel.dataset.dragged) { delete panel.dataset.dragged; return }
    const slot = e.target.closest('[data-slot]')
    if (slot) return place(focus, Number(slot.dataset.slot))
    const pick = e.target.closest('[data-pick]')
    if (pick) { focus = pick.dataset.pick; audio()?.uiClick(); return draw() }
    if (!e.target.closest('#btn-submit-order') || locked) return
    const rest = ids.filter(x => !slots.includes(x))
    const orderStr = slots.map(x => x || rest.shift()).join('')
    locked = true
    draw()
    lastSubmittedByRound.set(s.room + ':' + s.n, { mode: 'order', value: orderStr })
    audio()?.yearLock()
    try { await Promise.resolve(onSubmit(orderStr)) } finally { if (panel.isConnected) { locked = false; draw() } }
  })
  draw()
}

function renderOrderMinigame(parent, s, { onSubmit }) {
  if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 720px)').matches) return renderOrderPhone(parent, s, { onSubmit })
  const items = (s.cards || []).map((card, i) => ({
    id: CARD_LETTERS[i],
    card
  }))

  let selectedIdx = null
  let swappedIndices = []
  let locked = false

  const panel = document.createElement('section')
  panel.className = 'panel-card panel-card--hand'

  panel.innerHTML =
    '<div class="order-hint-bar">' +
      '<strong id="order-hint-text">หยิบไพ่แล้วลากซ้าย–ขวาเพื่อเรียง หรือแตะ 2 ใบเพื่อสลับตำแหน่ง</strong>' +
    '</div>' +
    '<div class="hand-axis" aria-hidden="true">' +
      '<span class="hand-axis-tag">เก่าสุด</span>' +
      '<span class="hand-axis-line"></span>' +
      '<span class="hand-axis-tag">ใหม่สุด</span>' +
    '</div>' +
    '<div id="hand-slot-headers" class="hand-slot-headers" aria-hidden="true">' +
      '<div class="hand-slot-pill" data-slot="0">#1 เก่าสุด</div>' +
      '<div class="hand-slot-pill" data-slot="1">#2</div>' +
      '<div class="hand-slot-pill" data-slot="2">#3</div>' +
      '<div class="hand-slot-pill" data-slot="3">#4 ใหม่สุด</div>' +
    '</div>' +
    '<div id="order-list" class="hand-row" role="list" aria-label="ไพ่ 4 ใบสำหรับเรียงเวลา"></div>' +
    '<div id="hand-focus-bar" class="hand-focus-bar" aria-live="polite">' +
      'แตะค้างแล้วลากเพื่อย้ายไพ่ (ไพ่อื่นจะเลื่อนหลบอัตโนมัติ) หรือแตะ 2 ใบเพื่อสลับ' +
    '</div>' +
    '<div class="minigame-footer">' +
      renderSubmittedPillHtml(s) +
      '<button type="button" id="btn-submit-order" class="btn btn-primary btn-lg">ส่งคำตอบ (ล็อกลำดับ)</button>' +
    '</div>'

  parent.append(panel)

  const listEl = panel.querySelector('#order-list')
  const hintEl = panel.querySelector('#order-hint-text')
  const focusBar = panel.querySelector('#hand-focus-bar')
  const submitBtn = panel.querySelector('#btn-submit-order')

  function updateSlotHeaders(targetSlot) {
    const pills = panel.querySelectorAll('#hand-slot-headers .hand-slot-pill')
    pills.forEach((el, i) => el.classList.toggle('is-target', targetSlot === i))
  }

  function updateFocusBar(itemObj, prefixText, active) {
    if (!focusBar) return
    focusBar.classList.toggle('is-active', Boolean(active))
    if (!itemObj) {
      focusBar.innerHTML = 'แตะค้างแล้วลากเพื่อย้ายไพ่ (ไพ่อื่นจะเลื่อนหลบอัตโนมัติ) หรือแตะ 2 ใบเพื่อสลับ'
      return
    }
    const credit = formatImageCreditHtml(itemObj.card?.imageCredit)
    focusBar.innerHTML =
      '<div class="hand-focus-inner">' +
        '<div><strong>' + escapeHtml(prefixText) + ' (' + itemObj.id + '):</strong> ' + escapeHtml(itemObj.card.title) + '</div>' +
        (credit ? '<div class="hand-focus-credit">' + credit + '</div>' : '') +
      '</div>'
  }

  function renderCards() {
    listEl.innerHTML = items
      .map((item, idx) => {
        const cls = ['hand-card']
        if (selectedIdx === idx) cls.push('is-selected')
        if (locked) cls.push('is-disabled')
        if (swappedIndices.includes(idx)) cls.push('is-swapped')

        return (
          '<div class="' + cls.join(' ') + '" data-idx="' + idx + '" data-id="' + item.id + '" role="listitem" tabindex="0" aria-label="ใบที่ ' + (idx + 1) + ' (' + item.id + '): ' + escapeHtml(item.card.title) + '">' +
            '<div class="hand-card-top">' +
              '<div class="hand-card-num">' +
                '<span>#' + (idx + 1) + ' · ' + item.id + '</span>' +
                '<span class="hand-card-grip" aria-hidden="true">⋮⋮</span>' +
              '</div>' +
              renderCardMediaHtml(item.card, { compact: true }) +
              renderBadgesHtml(item.card, true) +
            '</div>' +
            '<div class="hand-card-title">' + escapeHtml(item.card.title) + '</div>' +
            '<div class="hand-card-foot">' + (selectedIdx === idx ? 'เลือกอยู่' : 'ลาก / แตะ') + '</div>' +
          '</div>'
        )
      })
      .join('')

    bindCardImageFallbacks(listEl)
    updateSlotHeaders(null)

    if (selectedIdx !== null && items[selectedIdx]) {
      if (hintEl) hintEl.textContent = 'เลือกใบที่ #' + (selectedIdx + 1) + ' แล้ว — แตะไพ่อีกใบเพื่อสลับ'
      updateFocusBar(items[selectedIdx], 'ใบที่ #' + (selectedIdx + 1), true)
    } else {
      if (hintEl) hintEl.textContent = 'หยิบไพ่แล้วลากซ้าย–ขวาเพื่อเรียง หรือแตะ 2 ใบเพื่อสลับตำแหน่ง'
      updateFocusBar(null, '', false)
    }

    swappedIndices = []
  }

  function swapCards(a, b) {
    if (a === b || a < 0 || b < 0 || a >= items.length || b >= items.length) return
    const tmp = items[a]
    items[a] = items[b]
    items[b] = tmp
    swappedIndices = [a, b]
    audio()?.cardDrop()
    renderCards()
  }

  let drag = null

  listEl.addEventListener('pointerdown', e => {
    if (locked || drag || e.button !== 0 || e.target.closest('a')) return
    const cardEl = e.target.closest('.hand-card')
    if (!cardEl) return

    const idx = parseInt(cardEl.getAttribute('data-idx'), 10)
    const allCards = Array.from(listEl.querySelectorAll('.hand-card'))
    const rects = allCards.map(el => el.getBoundingClientRect())
    const centers = rects.map(r => r.left + r.width / 2)
    const stride = rects.length > 1 ? rects[1].left - rects[0].left : rects[0].width + 6

    drag = {
      fromIdx: idx,
      hoverIdx: idx,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      cardEl,
      allCards,
      centers,
      stride
    }

    try {
      cardEl.setPointerCapture(e.pointerId)
    } catch (_) {}
  })

  listEl.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY

    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true
      selectedIdx = null
      drag.cardEl.classList.remove('is-selected')
      drag.cardEl.classList.add('is-dragging')
      drag.allCards.forEach((el, k) => {
        if (k !== drag.fromIdx) {
          el.classList.remove('is-selected')
          el.classList.add('is-shifting')
        }
      })
      audio()?.cardPick()
      updateFocusBar(items[drag.fromIdx], 'กำลังถือ', true)
    }

    if (!drag.moved) return

    const tilt = Math.max(-7, Math.min(7, dx * 0.04))
    drag.cardEl.style.transform =
      'translate3d(' + dx.toFixed(1) + 'px, ' + (dy - 18).toFixed(1) + 'px, 0) scale(1.08) rotate(' + tilt.toFixed(1) + 'deg)'

    let nextHover = 0
    let bestDist = Infinity
    for (let c = 0; c < drag.centers.length; c++) {
      const dist = Math.abs(e.clientX - drag.centers[c])
      if (dist < bestDist) {
        bestDist = dist
        nextHover = c
      }
    }

    if (nextHover !== drag.hoverIdx) {
      drag.hoverIdx = nextHover
      audio()?.cardShift()
    }

    updateSlotHeaders(drag.hoverIdx)

    for (let i = 0; i < drag.allCards.length; i++) {
      if (i === drag.fromIdx) continue
      let shiftX = 0
      if (drag.fromIdx < drag.hoverIdx && i > drag.fromIdx && i <= drag.hoverIdx) {
        shiftX = -drag.stride
      } else if (drag.fromIdx > drag.hoverIdx && i >= drag.hoverIdx && i < drag.fromIdx) {
        shiftX = drag.stride
      }
      drag.allCards[i].style.transform = 'translate3d(' + shiftX.toFixed(1) + 'px, 0px, 0) rotate(0deg)'
    }
  })

  function finishPointer(e) {
    if (!drag || e.pointerId !== drag.pointerId) return
    const d = drag
    drag = null

    d.cardEl.classList.remove('is-dragging')
    d.cardEl.style.transform = ''
    for (const el of d.allCards) {
      el.classList.remove('is-shifting')
      el.style.transform = ''
    }
    updateSlotHeaders(null)

    if (e.type === 'pointercancel') {
      renderCards()
      return
    }
    if (d.moved) {
      selectedIdx = null
      if (d.hoverIdx !== d.fromIdx) {
        const [moved] = items.splice(d.fromIdx, 1)
        items.splice(d.hoverIdx, 0, moved)
        swappedIndices = [d.hoverIdx]
        audio()?.cardDrop()
      } else {
        audio()?.uiClick()
      }
      renderCards()
    } else {
      if (selectedIdx === null) {
        selectedIdx = d.fromIdx
        audio()?.cardPick()
        renderCards()
      } else if (selectedIdx === d.fromIdx) {
        selectedIdx = null
        audio()?.uiClick()
        renderCards()
      } else {
        const prev = selectedIdx
        selectedIdx = null
        swapCards(prev, d.fromIdx)
      }
    }
  }

  listEl.addEventListener('pointerup', finishPointer)
  listEl.addEventListener('pointercancel', finishPointer)

  listEl.addEventListener('keydown', e => {
    if (locked) return
    const cardEl = e.target.closest('.hand-card')
    if (!cardEl) return
    const idx = parseInt(cardEl.getAttribute('data-idx'), 10)
    if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault()
      selectedIdx = null
      swapCards(idx, idx - 1)
    } else if (e.key === 'ArrowRight' && idx < items.length - 1) {
      e.preventDefault()
      selectedIdx = null
      swapCards(idx, idx + 1)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (selectedIdx === null) {
        selectedIdx = idx
        audio()?.cardPick()
        renderCards()
      } else if (selectedIdx === idx) {
        selectedIdx = null
        renderCards()
      } else {
        const prev = selectedIdx
        selectedIdx = null
        swapCards(prev, idx)
      }
    }
  })

  submitBtn.addEventListener('click', async () => {
    if (locked) return
    locked = true
    selectedIdx = null
    submitBtn.disabled = true
    submitBtn.textContent = 'กำลังส่งคำตอบ...'
    renderCards()
    const orderStr = items.map(it => it.id).join('')
    lastSubmittedByRound.set(s.room + ':' + s.n, { mode: 'order', value: orderStr })
    audio()?.yearLock()
    try {
      await Promise.resolve(onSubmit(orderStr))
    } finally {
      if (panel.isConnected) {
        locked = false
        submitBtn.disabled = false
        submitBtn.textContent = 'ส่งคำตอบ (ล็อกลำดับ)'
        renderCards()
      }
    }
  })

  renderCards()
}

/* --------------------------------------------------------------------------
   Mini-Game 5: Ranges (จับคู่ช่วงเวลา — 4 Cards × 0–9 Tactile Selector + Reference)
   -------------------------------------------------------------------------- */
function renderRangesMinigame(parent, s, { onSubmit }) {
  const cards = s.cards || []
  const picks = cards.map(() => null)
  let locked = false

  const panel = document.createElement('section')
  panel.className = 'panel-card panel-card--ranges'

  const tableHtml =
    '<div class="ranges-ref-box">' +
      '<div class="ranges-ref-head">' +
        '<span class="ranges-ref-title">📅 ตารางช่วงเวลาหมายเลข 0–9 (นับรวมปีต้นและปีท้าย)</span>' +
      '</div>' +
      '<div class="ranges-ref-grid">' +
        TIME_RANGES.map(r =>
          '<div class="ranges-ref-chip">' +
            '<span class="ranges-ref-num">' + r.id + '</span>' +
            '<span class="ranges-ref-span">' + r.label + '</span>' +
          '</div>'
        ).join('') +
      '</div>' +
    '</div>'

  const cardsHtml = cards
    .map((c, idx) => {
      const letter = CARD_LETTERS[idx]
      const btns = TIME_RANGES.map(r =>
        '<button type="button" class="range-pick-btn" data-card-idx="' + idx + '" data-range-id="' + r.id + '" aria-pressed="false">' +
          '<span class="range-pick-num">' + r.id + '</span>' +
          '<span class="range-pick-years">' + r.short + '</span>' +
        '</button>'
      ).join('')

      return (
        '<article class="range-card" data-range-card="' + idx + '">' +
          '<div class="range-card-head">' +
            '<span class="range-card-letter">ใบ ' + letter + '</span>' +
            '<span class="range-card-chosen" data-chosen-label="' + idx + '">ยังไม่เลือกช่วงปี</span>' +
          '</div>' +
          renderCardMediaHtml(c) +
          renderBadgesHtml(c, true) +
          '<h3 class="range-card-title">' + escapeHtml(c.title) + '</h3>' +
          '<div class="range-pick-grid" role="group" aria-label="เลือกช่วงเวลา 0 ถึง 9 สำหรับใบ ' + letter + '">' +
            btns +
          '</div>' +
        '</article>'
      )
    })
    .join('')

  panel.innerHTML =
    tableHtml +
    // One event at a time: tabs to jump, back/next buttons, auto-advance after a pick
    '<div class="m3-rg-tabs" role="tablist">' + cards.map((_, i) =>
      '<button type="button" role="tab" class="m3-rg-tab" data-rg-tab="' + i + '"><b>ใบ ' + CARD_LETTERS[i] + '</b><small data-rg-tab-val="' + i + '">ยังไม่เลือก</small></button>').join('') + '</div>' +
    '<div class="ranges-cards-grid is-step">' + cardsHtml + '</div>' +
    '<div class="m3-rg-nav"><button type="button" class="btn btn-ghost" data-rg-go="-1">← ใบก่อนหน้า</button>' +
      '<span data-rg-count></span><button type="button" class="btn btn-ghost" data-rg-go="1">ใบถัดไป →</button></div>' +
    '<div class="minigame-footer ranges-footer">' +
      renderSubmittedPillHtml(s) +
      '<div class="ranges-footer-right">' +
        '<span id="ranges-progress-pill" class="yg-digit-count">เลือกแล้ว 0 / ' + cards.length + ' ใบ</span>' +
        '<button type="button" id="btn-submit-ranges" class="btn btn-primary btn-lg" disabled>ส่งคำตอบ (เลือกให้ครบ 4 ใบ)</button>' +
      '</div>' +
    '</div>'

  parent.append(panel)
  bindCardImageFallbacks(panel)

  const progressPill = panel.querySelector('#ranges-progress-pill')
  const submitBtn = panel.querySelector('#btn-submit-ranges')
  let cur = 0, advanceTimer = null
  function show(i) {
    clearTimeout(advanceTimer)
    cur = Math.max(0, Math.min(cards.length - 1, i))
    panel.querySelectorAll('[data-range-card]').forEach(el => el.classList.toggle('is-current', Number(el.dataset.rangeCard) === cur))
    panel.querySelectorAll('[data-rg-tab]').forEach(el => {
      const k = Number(el.dataset.rgTab)
      el.classList.toggle('is-current', k === cur)
      el.classList.toggle('is-done', picks[k] !== null)
      el.querySelector('small').textContent = picks[k] !== null ? '✓ ช่วง ' + picks[k] : 'ยังไม่เลือก'
    })
    panel.querySelector('[data-rg-go="-1"]').disabled = cur === 0
    panel.querySelector('[data-rg-go="1"]').disabled = cur === cards.length - 1
    panel.querySelector('[data-rg-count]').textContent = 'ใบที่ ' + (cur + 1) + ' / ' + cards.length
  }
  panel.addEventListener('click', e => {
    const tab = e.target.closest('[data-rg-tab]')
    const go = e.target.closest('[data-rg-go]')
    if (tab) show(Number(tab.dataset.rgTab))
    else if (go) show(cur + Number(go.dataset.rgGo))
    else return
    audio()?.uiClick()
  })

  function syncUi() {
    const chosenCount = picks.filter(v => v !== null).length
    const allReady = chosenCount === cards.length

    if (progressPill) {
      progressPill.textContent = 'เลือกแล้ว ' + chosenCount + ' / ' + cards.length + ' ใบ'
      progressPill.classList.toggle('is-ready', allReady)
    }
    if (submitBtn) {
      submitBtn.disabled = locked || !allReady
      submitBtn.textContent = locked
        ? 'กำลังส่งคำตอบ...'
        : allReady
          ? 'ส่งคำตอบ (' + picks.join('·') + ')'
          : 'ส่งคำตอบ (เลือกให้ครบ ' + cards.length + ' ใบ)'
    }
  }

  panel.addEventListener('click', e => {
    const btn = e.target.closest('.range-pick-btn')
    if (!btn || locked) return
    const cardIdx = parseInt(btn.getAttribute('data-card-idx'), 10)
    const rangeId = parseInt(btn.getAttribute('data-range-id'), 10)
    if (Number.isNaN(cardIdx) || Number.isNaN(rangeId)) return

    picks[cardIdx] = rangeId
    audio()?.uiClick()

    const cardEl = panel.querySelector('[data-range-card="' + cardIdx + '"]')
    if (cardEl) {
      cardEl.classList.add('is-answered')
      const groupBtns = cardEl.querySelectorAll('.range-pick-btn')
      for (const gb of groupBtns) {
        const active = parseInt(gb.getAttribute('data-range-id'), 10) === rangeId
        gb.classList.toggle('is-active', active)
        gb.setAttribute('aria-pressed', String(active))
      }
      const lbl = cardEl.querySelector('[data-chosen-label="' + cardIdx + '"]')
      if (lbl) {
        const r = TIME_RANGES[rangeId]
        lbl.textContent = '✓ ช่วง ' + r.id + ' (' + r.label + ')'
        lbl.classList.add('is-chosen')
      }
    }

    syncUi()
    show(cur)
    // go to the next card still without a pick (or stay if all are picked)
    const next = [...picks.keys()].map(k => (cardIdx + 1 + k) % picks.length).find(k => picks[k] === null)
    if (next !== undefined) advanceTimer = setTimeout(() => panel.isConnected && show(next), 450)
  })

  submitBtn.addEventListener('click', async () => {
    if (locked || picks.some(v => v === null)) return
    locked = true
    panel.querySelectorAll('.range-pick-btn').forEach(b => { b.disabled = true })
    syncUi()
    const val = picks.join('')
    lastSubmittedByRound.set(s.room + ':' + s.n, { mode: 'ranges', value: val })
    audio()?.yearLock()
    try {
      await Promise.resolve(onSubmit(val))
    } finally {
      if (panel.isConnected) {
        locked = false
        panel.querySelectorAll('.range-pick-btn').forEach(b => { b.disabled = false })
        syncUi()
      }
    }
  })

  const prev = lastSubmittedByRound.get(s.room + ':' + s.n)
  if (prev?.mode === 'ranges' && String(prev.value).length === cards.length) {
    [...String(prev.value)].forEach((d, i) => panel.querySelector('.range-pick-btn[data-card-idx="' + i + '"][data-range-id="' + d + '"]')?.click())
    clearTimeout(advanceTimer)
  }
  syncUi()
  show(0)
}

/* --------------------------------------------------------------------------
   Submitted Waiting View ("ส่งแล้ว รอคนอื่น")
   -------------------------------------------------------------------------- */
function formatAnswerPreview(mode, val) {
  if (val === null || val === undefined || val === '') return 'ไม่ได้ส่ง'
  if (mode === 'code' || mode === 'closest' || mode === 'duel') return 'ค.ศ. ' + val
  if (mode === 'gap') return parseInt(val, 10) + ' ปี'
  if (mode === 'order') return String(val).split('').join(' → ')
  if (mode === 'ranges') {
    return String(val)
      .split('')
      .map((d, i) => CARD_LETTERS[i] + ':' + d)
      .join(' · ')
  }
  return String(val)
}

function getKnownSubmittedSeats(s) {
  const set = new Set()
  if (s.sent) set.add(s.me)
  if (Array.isArray(s.submitted)) {
    for (const seat of s.submitted) set.add(seat)
  }
  for (const p of s.players || []) {
    if (p.sent === true) set.add(p.seat)
  }
  if ((s.count || 0) >= (s.players?.length || 0)) {
    for (const p of s.players || []) set.add(p.seat)
  }
  return set
}

function renderWaitRosterInto(gridEl, s) {
  if (!gridEl) return
  const submittedSeats = getKnownSubmittedSeats(s)
  const hasPerPlayerFlag =
    Array.isArray(s.submitted) ||
    s.players.some(p => typeof p.sent === 'boolean') ||
    (s.count || 0) >= s.players.length

  const sorted = [...s.players].sort((a, b) => a.seat - b.seat)
  gridEl.innerHTML = sorted
    .map(p => {
      const isMe = p.seat === s.me
      const isSent = submittedSeats.has(p.seat)
      let statusBadge = ''
      if (isSent) {
        statusBadge = '<span class="wait-status-pill is-done">✓ ส่งแล้ว</span>'
      } else if (p.online === false) {
        statusBadge = '<span class="wait-status-pill is-offline">ออฟไลน์</span>'
      } else if (hasPerPlayerFlag) {
        statusBadge = '<span class="wait-status-pill is-pending">กำลังคิด...</span>'
      } else {
        statusBadge = '<span class="wait-status-pill is-pending">ไม่ทราบสถานะ</span>'
      }

      return (
        '<div class="wait-player-chip' + (isSent ? ' is-done' : '') + (isMe ? ' is-me' : '') + '">' +
          '<div class="wait-player-left">' +
            renderHtmlToken(p, s.players) +
            '<span class="wait-player-name">' + escapeHtml(p.name) + (isMe ? ' (คุณ)' : '') + '</span>' +
          '</div>' +
          statusBadge +
        '</div>'
      )
    })
    .join('')
}

function renderSentWaitingScreen(parent, s) {
  const saved = lastSubmittedByRound.get(s.room + ':' + s.n)
  const total = s.players.length
  const done = Math.min(total, s.count || 0)
  const remain = Math.max(0, total - done)
  const pct = total ? Math.round((done / total) * 100) : 0

  const panel = document.createElement('section')
  panel.className = 'panel-card panel-card--sent-wait'

  panel.innerHTML =
    '<div class="sent-hero-banner">' +
      '<div class="sent-check-circle" aria-hidden="true">✓</div>' +
      '<div class="sent-hero-copy">' +
        '<h3 class="sent-hero-title">ส่งคำตอบเรียบร้อยแล้ว! รอเพื่อนคนอื่น...</h3>' +
        '<p class="sent-hero-sub">' +
          (saved
            ? 'คำตอบของคุณที่ล็อกไว้: <strong>' + escapeHtml(formatAnswerPreview(saved.mode, saved.value)) + '</strong>'
            : 'ระบบรับคำตอบของคุณแล้ว แก้ได้จนกว่าจะหมดเวลา') +
        '</p>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost m3-edit-btn" data-edit-answer>✏️ แก้คำตอบ</button>' +
    '</div>' +
    '<div class="sent-progress-wrap">' +
      '<div class="sent-progress-head">' +
        '<strong data-wait-count-label>' +
          (remain === 0
            ? 'ส่งครบทุกคนแล้ว! เฉลยใน 3 วิ...'
            : 'ส่งแล้ว ' + done + ' / ' + total + ' คน (รออีก ' + remain + ' คน)') +
        '</strong>' +
        renderSubmittedPillHtml(s) +
      '</div>' +
      '<div class="sent-progress-bar-bg">' +
        '<div class="sent-progress-bar-fg" data-wait-progress style="width:' + pct + '%"></div>' +
      '</div>' +
    '</div>' +
    '<div class="sent-roster-section">' +
      '<div class="sent-roster-title">สถานะผู้เล่นในรอบนี้</div>' +
      '<div class="wait-roster-grid" data-wait-roster></div>' +
    '</div>'

  parent.append(panel)
  renderWaitRosterInto(panel.querySelector('[data-wait-roster]'), s)
}

/* --------------------------------------------------------------------------
   Turn-Based Duel Screen (phase === 'duel')
   -------------------------------------------------------------------------- */
function renderDuelScreen(parent, s, { onSubmit, isNewDuelRound, isNewTurn }) {
  const queue = Array.isArray(s.queue) ? s.queue : []
  const activeSeat = queue.length ? active(queue, s.turn) : null
  const isMyTurn = activeSeat === s.me
  const activePlayer = s.players.find(p => p.seat === activeSeat)
  const queueSet = new Set(queue)
  const fighters = queue
    .map(seat => s.players.find(p => p.seat === seat))
    .filter(Boolean)
  const spectators = s.players.filter(p => !queueSet.has(p.seat))
  const card = s.cards?.[0]

  const animEntrance = isNewDuelRound && !prefersReducedMotion()
  if (isNewDuelRound) {
    audio()?.duelIntro()
  } else if (isNewTurn && s.turn > 0) {
    audio()?.duelTie()
  }

  const shell = document.createElement('div')
  shell.className = 'duel-shell'

  /* 1. Duel VS Header + Arena + Turn Order + Spectators */
  const headCard = document.createElement('section')
  headCard.className = 'panel-card panel-card--duel-head'

  let arenaHtml = ''
  if (fighters.length === 2) {
    const fA = fighters[0]
    const fB = fighters[1]
    arenaHtml =
      '<div class="duel-vs-arena">' +
        '<div class="duel-fighter duel-fighter--left' + (animEntrance ? ' is-entering' : '') + (fA.seat === activeSeat ? ' is-active-turn' : '') + '">' +
          '<span class="duel-fighter-rank">' + (fA.seat === activeSeat ? '⚡ กำลังทาย!' : 'ผู้ท้าดวล #1') + '</span>' +
          renderHtmlToken(fA, s.players, 'token--lg') +
          '<div class="duel-fighter-name">' + escapeHtml(fA.name) + (fA.seat === s.me ? ' (คุณ)' : '') + '</div>' +
          '<div class="duel-fighter-pos">ช่อง ' + fA.pos + ' / 40</div>' +
        '</div>' +
        '<div class="duel-vs-badge' + (animEntrance ? ' is-slamming' : '') + '" aria-label="ปะทะ">VS</div>' +
        '<div class="duel-fighter duel-fighter--right' + (animEntrance ? ' is-entering' : '') + (fB.seat === activeSeat ? ' is-active-turn' : '') + '">' +
          '<span class="duel-fighter-rank">' + (fB.seat === activeSeat ? '⚡ กำลังทาย!' : 'ผู้ท้าดวล #2') + '</span>' +
          renderHtmlToken(fB, s.players, 'token--lg') +
          '<div class="duel-fighter-name">' + escapeHtml(fB.name) + (fB.seat === s.me ? ' (คุณ)' : '') + '</div>' +
          '<div class="duel-fighter-pos">ช่อง ' + fB.pos + ' / 40</div>' +
        '</div>' +
      '</div>'
  } else {
    arenaHtml =
      '<div class="duel-multi-arena">' +
        fighters
          .map((f, idx) =>
            '<div class="duel-fighter' + (f.seat === activeSeat ? ' is-active-turn' : '') + '">' +
              '<span class="duel-fighter-rank">' + (f.seat === activeSeat ? '⚡ กำลังทาย!' : 'คิว #' + (idx + 1)) + '</span>' +
              renderHtmlToken(f, s.players, 'token--lg') +
              '<div class="duel-fighter-name">' + escapeHtml(f.name) + (f.seat === s.me ? ' (คุณ)' : '') + '</div>' +
              '<div class="duel-fighter-pos">ช่อง ' + f.pos + ' / 40</div>' +
            '</div>'
          )
          .join('') +
      '</div>'
  }

  const queueStripHtml =
    '<div class="duel-queue-strip">' +
      '<span class="duel-queue-label">ลำดับผลัดทาย:</span>' +
      '<div class="duel-queue-pills">' +
        fighters
          .map((f, i) =>
            (i > 0 ? '<span class="duel-queue-arrow">→</span>' : '') +
            '<span class="duel-queue-pill' + (f.seat === activeSeat ? ' is-now' : '') + '">' +
              escapeHtml(f.name) +
            '</span>'
          )
          .join('') +
      '</div>' +
    '</div>'

  const spectatorsHtml = spectators.length
    ? '<div class="duel-spectators">' +
        '<span>👀 ผู้เล่นอื่นกำลังชมการดวล:</span>' +
        '<div class="duel-spectator-chips">' +
          spectators
            .map(sp => {
              const st = getPlayerStyle(sp, s.players)
              return (
                '<span class="badge" style="background:#ffffff;border:1.5px solid var(--border-subtle);color:var(--ink-primary)">' +
                  '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + st.color + '"></span>' +
                  escapeHtml(sp.name) + ' (ช่อง ' + sp.pos + ')' +
                '</span>'
              )
            })
            .join('') +
        '</div>' +
      '</div>'
    : ''

  headCard.innerHTML =
    '<div class="minigame-bar minigame-bar--duel">' +
      '<div>' +
        '<span class="badge duel-pill-badge">⚔ ดวลพิเศษ • รอบ ' + s.n + ' • ตาที่ ' + (s.turn + 1) + '</span>' +
        '<h2 class="section-title" style="margin-top:6px">ดวลผลัดกันทายปี ชิงพุ่ง +6 ช่อง!</h2>' +
        '<p class="section-desc">' + escapeHtml(MODE_INSTRUCTIONS.duel) + '</p>' +
      '</div>' +
      renderTimerWidgetHtml(s, 'เวลาตานี้') +
    '</div>' +
    arenaHtml +
    queueStripHtml +
    spectatorsHtml

  /* Closest guesses so far: answer is above lo and below hi (from the server, survives reloads) */
  const local = computeDuelBounds(duelHistoryState.entries)
  const lo = s.lo ?? (local && local.minYear > 1000 ? local.minYear - 1 : null)
  const hi = s.hi ?? (local && local.maxYear < 2026 ? local.maxYear + 1 : null)
  const rangeBar = document.createElement('section')
  rangeBar.className = 'm3-duel-range'
  rangeBar.setAttribute('aria-live', 'polite')
  rangeBar.innerHTML =
    '<div class="m3-dr-box m3-dr-lo' + (lo != null ? ' is-set' : '') + '"><small>⬆ ปีจริงมากกว่า</small><b>' + (lo ?? '—') + '</b></div>' +
    '<div class="m3-dr-mid"><small>ปีที่ต้องทาย</small><b>?</b><span>อยู่ระหว่างกล่องซ้าย–ขวา</span></div>' +
    '<div class="m3-dr-box m3-dr-hi' + (hi != null ? ' is-set' : '') + '"><small>⬇ ปีจริงน้อยกว่า</small><b>' + (hi ?? '—') + '</b></div>'
  if (isNewTurn && !prefersReducedMotion()) {
    const changed = parseDuelHint(s.hint)?.type
    rangeBar.querySelector(changed === 'higher' ? '.m3-dr-lo' : changed === 'lower' ? '.m3-dr-hi' : 'x')?.classList.add('is-pop')
  }
  shell.append(rangeBar, headCard)

  /* 2. Latest Hint Banner + Guess History + Narrowed Bounds */
  const stageCard = document.createElement('section')
  stageCard.className = 'panel-card duel-card-stage'

  const parsedHint = parseDuelHint(s.hint)
  let hintBannerHtml = ''
  if (parsedHint) {
    const cls =
      parsedHint.type === 'higher'
        ? 'duel-hint-banner--higher'
        : parsedHint.type === 'lower'
          ? 'duel-hint-banner--lower'
          : 'duel-hint-banner--timeout'
    const icon =
      parsedHint.type === 'higher'
        ? '⬆️'
        : parsedHint.type === 'lower'
          ? '⬇️'
          : '⏱'
    const bigText =
      parsedHint.type === 'timeout'
        ? 'หมดเวลา! เปลี่ยนตาถัดไป'
        : parsedHint.guess != null
          ? 'ปีจริง ' + parsedHint.label + ' ' + parsedHint.guess + '!'
          : parsedHint.raw

    hintBannerHtml =
      '<div class="duel-hint-banner ' + cls + '" role="status" aria-live="polite">' +
        '<span class="duel-hint-icon" aria-hidden="true">' + icon + '</span>' +
        '<div>' +
          '<div class="duel-hint-main">' + escapeHtml(bigText) + '</div>' +
          '<div class="duel-hint-sub">ผลจากตาล่าสุด: ' + escapeHtml(s.hint) + '</div>' +
        '</div>' +
      '</div>'
  } else {
    hintBannerHtml =
      '<div class="duel-hint-banner duel-hint-banner--start" role="status">' +
        '<span class="duel-hint-icon" aria-hidden="true">🎯</span>' +
        '<div>' +
          '<div class="duel-hint-main">เริ่มการดวล! ตาแรกของ ' + escapeHtml(activePlayer?.name || 'ผู้ท้าดวล') + '</div>' +
          '<div class="duel-hint-sub">ทายปี ค.ศ. 4 หลักภายใน ' + turnSecText(s) + ' ระบบจะบอก มากกว่า หรือ น้อยกว่า ทันที</div>' +
        '</div>' +
      '</div>'
  }

  /* Duel History Box */
  const entries = duelHistoryState.entries
  const bounds = computeDuelBounds(entries)
  let historyHtml = ''
  if (entries.length > 0) {
    const rows = [...entries]
      .reverse()
      .map(item => {
        const who = s.players.find(p => p.seat === item.seat)
        const p = item.parsed
        const badgeCls =
          p?.type === 'higher'
            ? 'duel-hist-dir--higher'
            : p?.type === 'lower'
              ? 'duel-hist-dir--lower'
              : 'duel-hist-dir--timeout'
        const dirText =
          p?.type === 'higher'
            ? '⬆️ มากกว่า'
            : p?.type === 'lower'
              ? '⬇️ น้อยกว่า'
              : '⏱ หมดเวลา'
        return (
          '<li class="duel-hist-item">' +
            '<span class="duel-hist-turn">#' + item.turn + '</span>' +
            '<span class="duel-hist-who">' +
              (who ? renderHtmlToken(who, s.players, 'token--xs') : '') +
              '<span>' + escapeHtml(who?.name || 'ผู้เล่น') + '</span>' +
            '</span>' +
            '<span class="duel-hist-guess">' + (p?.guess != null ? 'ค.ศ. ' + p.guess : '—') + '</span>' +
            '<span class="duel-hist-dir ' + badgeCls + '">' + dirText + '</span>' +
          '</li>'
        )
      })
      .join('')

    historyHtml =
      '<div class="duel-history-box">' +
        '<div class="duel-history-head">' +
          '<strong>📜 ประวัติการทาย (' + entries.length + ' ครั้ง)</strong>' +
          (bounds
            ? '<span class="duel-bounds-pill">ช่วงที่เป็นไปได้: ค.ศ. ' + bounds.minYear + ' – ' + bounds.maxYear + '</span>'
            : '') +
        '</div>' +
        '<ul class="duel-history-list">' + rows + '</ul>' +
      '</div>'
  }

  /* Event Card */
  const cardHtml =
    '<div class="duel-card-box' + (animEntrance ? ' is-drawing' : '') + '">' +
      '<div class="duel-card-body">' +
        renderBadgesHtml(card) +
        '<h3 class="duel-card-title">' + escapeHtml(card?.title) + '</h3>' +
        '<p class="duel-card-fact">ทายปี ค.ศ. ให้ตรงเป๊ะเพื่อชนะดวลและพุ่งหมาก +6 ช่อง!</p>' +
      '</div>' +
      '<div class="duel-card-side">' +
        renderCardMediaHtml(card) +
        '<div class="year-roller">' +
          '<span class="year-prefix">ค.ศ.</span>' +
          '<span class="year-digit">?</span>' +
          '<span class="year-digit">?</span>' +
          '<span class="year-digit">?</span>' +
          '<span class="year-digit">?</span>' +
        '</div>' +
      '</div>' +
    '</div>'

  /* Turn Input (Active player) OR Spectator Watching Box */
  let turnAreaHtml = ''
  if (isMyTurn) {
    turnAreaHtml =
      '<div class="duel-my-turn-box">' +
        '<div class="duel-turn-callout is-mine">⚡ ตาของคุณแล้ว! พิมพ์ปี ค.ศ. 4 หลักแล้วกดส่ง (' + turnSecText(s) + ')</div>' +
        '<div class="yg-answer-box">' +
          '<div class="yg-input-header">' +
            '<label for="yg-native-input" class="yg-input-label">กรอกปี ค.ศ. 4 หลัก</label>' +
            '<span id="yg-digit-count" class="yg-digit-count">0 / 4 หลัก</span>' +
          '</div>' +
          '<div id="yg-digit-display" class="yg-digit-display" role="group" aria-label="ช่องกรอกปีดวล">' +
            '<span class="yg-unit-pill">ค.ศ.</span>' +
            '<div id="yg-digit-slots" class="yg-digit-slots"></div>' +
            '<input type="text" id="yg-native-input" class="yg-native-input" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="กรอกปีดวล 4 หลัก">' +
          '</div>' +
          '<div id="yg-keypad" class="yg-keypad" role="group" aria-label="แป้นตัวเลข 0 ถึง 9">' +
            '<button type="button" class="yg-key" data-key="1">1</button>' +
            '<button type="button" class="yg-key" data-key="2">2</button>' +
            '<button type="button" class="yg-key" data-key="3">3</button>' +
            '<button type="button" class="yg-key" data-key="4">4</button>' +
            '<button type="button" class="yg-key" data-key="5">5</button>' +
            '<button type="button" class="yg-key" data-key="6">6</button>' +
            '<button type="button" class="yg-key" data-key="7">7</button>' +
            '<button type="button" class="yg-key" data-key="8">8</button>' +
            '<button type="button" class="yg-key" data-key="9">9</button>' +
            '<button type="button" class="yg-key yg-key--clear" data-key="clear">ล้าง</button>' +
            '<button type="button" class="yg-key" data-key="0">0</button>' +
            '<button type="button" class="yg-key yg-key--back" data-key="backspace" aria-label="ลบตัวเลขหลักล่าสุด">⌫ ลบ</button>' +
          '</div>' +
          '<div style="display:flex;justify-content:center">' +
            '<button type="button" id="btn-yg-submit" class="btn btn-primary btn-lg" disabled>⚔ ส่งปีทาย (ครบ 4 หลัก)</button>' +
          '</div>' +
        '</div>' +
      '</div>'
  } else {
    turnAreaHtml =
      '<div class="duel-watching-box">' +
        '<span class="lobby-wait-dot" aria-hidden="true"></span>' +
        '<div>' +
          '<div class="duel-watching-title">👀 ตาของ ' + escapeHtml(activePlayer?.name || 'คู่ดวล') + ' กำลังทายปี...</div>' +
          '<div class="duel-watching-sub">' +
            (queueSet.has(s.me)
              ? 'เตรียมตัวให้พร้อม! ตาต่อไปอาจเป็นตาของคุณ'
              : 'คุณกำลังชมการดวลพิเศษ — ผลจะอัปเดตสดทันทีที่ทาย') +
          '</div>' +
        '</div>' +
      '</div>'
  }

  stageCard.innerHTML = hintBannerHtml + cardHtml + turnAreaHtml + historyHtml
  shell.append(stageCard)
  parent.append(shell)
  bindCardImageFallbacks(stageCard)

  if (isMyTurn) {
    wireNumericPad(stageCard, {
      isGap: false,
      submitLabelFn(val, ready) {
        return ready ? '⚔ ส่งปีทาย (ค.ศ. ' + val + ')' : '⚔ ส่งปีทาย (ครบ 4 หลัก)'
      },
      onCommit(val) {
        audio()?.yearLock()
        return onSubmit(val)
      }
    })
  }
}

/* --------------------------------------------------------------------------
   Reveal Screen (phase === 'reveal') — Rolling Year Odometer + Scores + Board Walk
   -------------------------------------------------------------------------- */
function formatScoreAnswerHtml(mode, val, key, pts) {
  if (mode === 'duel') {
    return pts > 0
      ? '<span class="score-ans-win">🏆 ทายตรงปี ค.ศ. ' + escapeHtml(key) + '!</span>'
      : '<span class="score-ans-muted">—</span>'
  }
  if (val === null || val === undefined || val === '') {
    return '<span class="score-ans-muted">ไม่ได้ส่ง</span>'
  }
  if (mode === 'code') {
    const kStr = String(key || '')
    const vStr = String(val)
    let html = '<span class="code-compare-digits">'
    for (let i = 0; i < vStr.length; i++) {
      const ok = kStr[i] === vStr[i]
      html += '<span class="code-digit-chip ' + (ok ? 'is-ok' : 'is-no') + '">' + escapeHtml(vStr[i]) + '</span>'
    }
    html += '</span>'
    return html
  }
  if (mode === 'closest') {
    const diff = Math.abs(parseInt(val, 10) - parseInt(key, 10))
    return 'ค.ศ. ' + escapeHtml(val) + (Number.isFinite(diff) ? ' <small class="score-diff">(คลาด ' + diff + ' ปี)</small>' : '')
  }
  if (mode === 'gap') {
    const diff = Math.abs(parseInt(val, 10) - parseInt(key, 10))
    return parseInt(val, 10) + ' ปี' + (Number.isFinite(diff) ? ' <small class="score-diff">(คลาด ' + diff + ' ปี)</small>' : '')
  }
  if (mode === 'order') {
    return '<span class="order-ans-seq">' + escapeHtml(String(val).split('').join(' → ')) + '</span>'
  }
  if (mode === 'ranges') {
    const kStr = String(key || '')
    const vStr = String(val)
    return (
      '<span class="ranges-compare-chips">' +
      vStr
        .split('')
        .map((d, i) => {
          const ok = kStr[i] === d
          return '<span class="code-digit-chip ' + (ok ? 'is-ok' : 'is-no') + '">' + CARD_LETTERS[i] + ':' + escapeHtml(d) + '</span>'
        })
        .join('') +
      '</span>'
    )
  }
  return escapeHtml(val)
}

function renderSolutionPillText(mode, key) {
  if (mode === 'code' || mode === 'closest' || mode === 'duel') return 'ปีจริง: ค.ศ. ' + key
  if (mode === 'gap') return 'ระยะห่างจริง: ' + key + ' ปี'
  if (mode === 'order') return 'ลำดับที่ถูก: ' + String(key).split('').join(' → ')
  if (mode === 'ranges') {
    return 'ช่วงปีที่ถูก: ' + String(key).split('').map((d, i) => CARD_LETTERS[i] + ':' + d).join(' · ')
  }
  return 'คำตอบ: ' + key
}

function renderRevealScreen(parent, s) {
  clearRevealTimers()

  const mode = s.mode || 'code'
  const results = s.results || { key: '', scores: [] }
  const scores = Array.isArray(results.scores) ? results.scores : []
  const cards = s.cards || []
  const myScore = scores.find(b => b.seat === s.me)
  const myVal = myScore?.val ?? null
  const modeMeta = GAME_META[mode] || GAME_META.code

  setLastRoundGains(scores)

  const panel = document.createElement('section')
  panel.className = 'panel-card panel-card--reveal'

  /* Duel +6 Rocket Boost Track (if mode === 'duel') */
  const duelWinnerScore = mode === 'duel' ? scores.find(b => (b.pts || 0) > 0) : null
  const duelWinnerPlayer = duelWinnerScore
    ? s.players.find(p => p.seat === duelWinnerScore.seat)
    : null

  let duelBoostHtml = ''
  if (mode === 'duel' && duelWinnerPlayer) {
    const pts = duelWinnerScore.pts || 6
    const endPos = duelWinnerPlayer.pos
    const startPos = Math.max(0, endPos - pts)
    let nodesHtml = ''
    for (let step = 0; step <= pts; step++) {
      const tileN = Math.min(MAX_TILE, startPos + step)
      nodesHtml +=
        '<div class="boost-node" id="reveal-boost-node-' + step + '">' +
          '<span class="boost-node-slot"></span>' +
          '<span>' + tileN + '</span>' +
        '</div>'
    }

    duelBoostHtml =
      '<div class="duel-outcome-card" style="margin-bottom:16px">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
          '<div>' +
            '<span class="badge" style="background:var(--success);color:#fff;margin-bottom:4px">🏆 ผู้ชนะดวลพิเศษ</span>' +
            '<div style="font-size:1.15rem;font-weight:900;color:var(--ink-primary)">' +
              escapeHtml(duelWinnerPlayer.name) + ' ทายตรงปี ค.ศ. ' + escapeHtml(results.key) + '! พุ่ง +' + pts + ' ช่อง (ช่อง ' + startPos + ' → ' + endPos + ')' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="duel-boost-wrap">' +
          '<div class="duel-boost-head">' +
            '<span>🚀 พุ่งหมากพิเศษ +' + pts + ' ช่อง</span>' +
            '<span style="color:var(--success-dark)">ช่อง ' + startPos + ' → ' + Math.min(MAX_TILE, endPos) + '</span>' +
          '</div>' +
          '<div class="duel-boost-track" style="grid-template-columns:repeat(' + (pts + 1) + ', minmax(0, 1fr))">' + nodesHtml + '</div>' +
        '</div>' +
      '</div>'
  }

  /* Gap connector summary */
  const gapSummaryHtml =
    mode === 'gap'
      ? '<div class="reveal-gap-banner">↔ ระยะห่างจริงของ 2 เหตุการณ์นี้คือ <strong>' + escapeHtml(results.key) + ' ปี</strong></div>'
      : ''

  /* Cards Reveal Grid */
  const cardsGridHtml = cards
    .map((c, idx) => {
      const letter = cards.length > 1 ? CARD_LETTERS[idx] : ''
      let subLabel = letter ? 'การ์ด ' + letter : 'เหตุการณ์ประจำรอบ'
      let cardMatch = null

      if (mode === 'order' && results.key) {
        const trueRank = String(results.key).indexOf(letter) + 1
        subLabel = 'การ์ด ' + letter + ' • ลำดับจริง #' + trueRank
        if (myVal && String(myVal).length === cards.length) {
          const myRank = String(myVal).indexOf(letter) + 1
          cardMatch = myRank === trueRank
        }
      } else if (mode === 'ranges' && results.key) {
        const trueRangeId = parseInt(String(results.key)[idx], 10)
        const rObj = TIME_RANGES[trueRangeId]
        subLabel = 'การ์ด ' + letter + (rObj ? ' • ช่วง ' + rObj.id + ' (' + rObj.label + ')' : '')
        if (myVal && String(myVal).length === cards.length) {
          cardMatch = String(myVal)[idx] === String(results.key)[idx]
        }
      }

      const sourceLink = c.url && /^https?:\/\//i.test(c.url)
        ? ' <a class="reveal-source-link" href="' + escapeHtml(c.url) + '" target="_blank" rel="noopener noreferrer">แหล่งอ้างอิง ↗</a>'
        : ''

      return (
        '<article class="reveal-card" id="reveal-card-' + idx + '" data-match="' + (cardMatch === null ? '' : cardMatch ? 'ok' : 'no') + '">' +
          '<div class="reveal-card-left">' +
            '<div class="reveal-order-label">' + escapeHtml(subLabel) + '</div>' +
            renderCardMediaHtml(c) +
            renderBadgesHtml(c) +
            '<h3 class="reveal-title">' + escapeHtml(c.title) + '</h3>' +
            '<p class="reveal-fact">' + escapeHtml(c.fact || '') + sourceLink + '</p>' +
          '</div>' +
          '<div class="reveal-right">' +
            '<div class="year-roller" id="year-roller-' + idx + '">' +
              '<span class="year-prefix">ค.ศ.</span>' +
              '<span class="year-digit">?</span>' +
              '<span class="year-digit">?</span>' +
              '<span class="year-digit">?</span>' +
              '<span class="year-digit">?</span>' +
            '</div>' +
            '<span class="result-pill result-pill--wait" id="reveal-pill-' + idx + '">กำลังหมุนปี...</span>' +
          '</div>' +
        '</article>'
      )
    })
    .join('')

  /* Everyone's Answers & Earned Spaces */
  const sortedScores = [...scores].sort((a, b) => (b.pts || 0) - (a.pts || 0) || a.seat - b.seat)
  const scoresHtml = sortedScores
    .map(b => {
      const pl = s.players.find(p => p.seat === b.seat)
      if (!pl) return ''
      const gained = b.pts || 0
      const isMe = pl.seat === s.me
      return (
        '<div class="score-card' + (isMe ? ' is-me' : '') + (gained > 0 ? ' is-gained' : '') + '">' +
          '<div class="score-card-main">' +
            '<div class="score-card-left">' +
              renderHtmlToken(pl, s.players) +
              '<span>' + escapeHtml(pl.name) + (isMe ? ' (คุณ)' : '') + '</span>' +
            '</div>' +
            '<div class="score-card-answer">' +
              formatScoreAnswerHtml(mode, b.val, results.key, gained) +
            '</div>' +
          '</div>' +
          '<span class="score-delta' + (gained === 0 ? ' is-zero' : '') + (mode === 'duel' && gained > 0 ? ' is-boost' : '') + '">+' + gained + ' ช่อง</span>' +
        '</div>'
      )
    })
    .join('')

  panel.innerHTML =
    '<div class="minigame-bar minigame-bar--reveal">' +
      '<div>' +
        '<span class="badge" style="background:' + modeMeta.color + ';color:#fff;margin-bottom:4px">เฉลย · รอบ ' + s.n + ' · ' + escapeHtml(games[mode] || modeMeta.name) + '</span>' +
        '<h2 class="section-title">' + escapeHtml(renderSolutionPillText(mode, results.key)) + '</h2>' +
        '<p class="section-desc">' +
          (myScore
            ? 'รอบนี้คุณได้ +' + (myScore.pts || 0) + ' ช่อง • ดูปีจริงและเกร็ดความรู้ด้านล่าง'
            : 'ตัวเลขปีหมุนแล้วล็อกทีละใบ พร้อมคำตอบและจำนวนช่องที่ทุกคนได้') +
        '</p>' +
      '</div>' +
      (s.phase === 'finish' ? '' : renderTimerWidgetHtml(s, 'รอบถัดไปใน')) +
    '</div>' +
    duelBoostHtml +
    gapSummaryHtml +
    '<div class="reveal-grid' + (cards.length === 1 ? ' reveal-grid--single' : '') + '">' + cardsGridHtml + '</div>' +
    '<div class="reveal-scores-head">' +
      '<h3>คำตอบและจำนวนช่องที่ได้ในรอบนี้</h3>' +
      '<span class="badge badge-topic-thai">' + escapeHtml(renderSolutionPillText(mode, results.key)) + '</span>' +
    '</div>' +
    '<div class="round-scores">' + scoresHtml + '</div>'

  parent.append(panel)
  mountRankRace(panel, s, scores)
  bindCardImageFallbacks(panel)

  /* Run Staggered Rolling Year Odometer Animation */
  const reduced = prefersReducedMotion()
  const stepBetweenCards = reduced ? 60 : cards.length > 1 ? 520 : 120
  const rollDuration = reduced ? 30 : 520

  cards.forEach((card, idx) => {
    const startDelay = idx * stepBetweenCards
    const tStart = setTimeout(() => {
      const roller = panel.querySelector('#year-roller-' + idx)
      const cardEl = panel.querySelector('#reveal-card-' + idx)
      const pillEl = panel.querySelector('#reveal-pill-' + idx)
      if (!roller || !cardEl || !pillEl) return

      const digitEls = roller.querySelectorAll('.year-digit')
      const targetStr = String(card.year || '????').padStart(4, '0')
      const matchAttr = cardEl.getAttribute('data-match')

      function finalize() {
        roller.classList.remove('is-rolling')
        roller.classList.add('is-locked')
        cardEl.classList.add('is-pop')

        if (matchAttr === 'ok') {
          cardEl.classList.add('is-correct')
          pillEl.className = 'result-pill result-pill--ok'
          pillEl.textContent = '✓ คุณตอบถูก +1'
          audio()?.correct()
        } else if (matchAttr === 'no') {
          cardEl.classList.add('is-wrong')
          pillEl.className = 'result-pill result-pill--no'
          pillEl.textContent = '✕ ยังไม่ตรง'
          audio()?.wrong()
        } else if (cards.length === 1 && myScore) {
          const pts = myScore.pts || 0
          if (pts > 0) {
            cardEl.classList.add('is-correct')
            pillEl.className = 'result-pill result-pill--ok'
            pillEl.textContent = '✓ คุณได้ +' + pts + ' ช่อง'
            if (mode !== 'duel') audio()?.correct()
          } else {
            pillEl.className = 'result-pill result-pill--no'
            pillEl.textContent = 'ปีจริง ค.ศ. ' + card.year
            if (mode !== 'duel') audio()?.wrong()
          }
        } else {
          pillEl.className = 'result-pill result-pill--ok'
          pillEl.textContent = 'ค.ศ. ' + card.year
        }
      }

      if (reduced) {
        for (let d = 0; d < 4; d++) digitEls[d].textContent = targetStr[d]
        finalize()
        return
      }

      roller.classList.add('is-rolling')
      let tickCount = 0
      const maxTicks = Math.max(4, Math.floor(rollDuration / 60))

      const iv = setInterval(() => {
        tickCount++
        audio()?.yearTick()
        for (let d = 0; d < 4; d++) {
          const lockAt = Math.floor((maxTicks * (d + 1)) / 4)
          digitEls[d].textContent =
            tickCount >= lockAt ? targetStr[d] : String(Math.floor(Math.random() * 10))
        }
        if (tickCount >= maxTicks) {
          clearInterval(iv)
          for (let k = 0; k < 4; k++) digitEls[k].textContent = targetStr[k]
          audio()?.yearLock()
          finalize()
        }
      }, 60)

      revealTimers.push(iv)
    }, startDelay)

    revealTimers.push(tStart)
  })

  /* Run Duel Boost Mini-Rail if Duel Reveal */
  if (mode === 'duel' && duelWinnerPlayer) {
    const pts = duelWinnerScore.pts || 6
    const stepMs = reduced ? 0 : 135
    const boostStart = reduced ? 80 : 620

    const tBoost = setTimeout(() => {
      for (let step = reduced ? pts : 0; step <= pts; step++) {
        const t = setTimeout(() => {
          for (let n = 0; n <= pts; n++) {
            const node = panel.querySelector('#reveal-boost-node-' + n)
            if (!node) continue
            const slot = node.querySelector('.boost-node-slot')
            node.classList.toggle('is-passed', n < step)
            node.classList.toggle('is-active', n === step)
            if (slot) {
              slot.innerHTML =
                n === step
                  ? renderHtmlToken(duelWinnerPlayer, s.players, 'boost-token-burst')
                  : ''
            }
          }
        }, step * stepMs)
        revealTimers.push(t)
      }
    }, boostStart)
    revealTimers.push(tBoost)
  }

}

/* --------------------------------------------------------------------------
   Winner Screen (phase === 'finish') — Confetti Canvas + Podium + Play Again
   -------------------------------------------------------------------------- */
function launchConfetti(canvas) {
  audio()?.victory()
  stopConfetti()
  if (!canvas || !canvas.parentElement) return

  const rect = canvas.parentElement.getBoundingClientRect()
  const w = Math.max(300, Math.floor(rect.width))
  const h = Math.max(320, Math.floor(rect.height))
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const colors = ['#ff5a36', '#facc15', '#10b981', '#2563eb', '#8b5cf6', '#ec4899']

  if (prefersReducedMotion()) {
    ctx.clearRect(0, 0, w, h)
    for (let s = 0; s < 36; s++) {
      ctx.fillStyle = colors[s % colors.length]
      ctx.globalAlpha = 0.65
      ctx.fillRect((s * 97) % w, (s * 61) % Math.floor(h * 0.45), 10, 6)
    }
    ctx.globalAlpha = 1
    return
  }

  const particles = []
  for (let i = 0; i < 95; i++) {
    const angle = Math.random() * Math.PI - Math.PI
    const speed = 3 + Math.random() * 6
    particles.push({
      x: w * (0.2 + Math.random() * 0.6),
      y: h * 0.18 + Math.random() * 40,
      vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1) * 0.72,
      vy: -2 - Math.random() * 5.2,
      size: 6 + Math.random() * 6,
      color: colors[i % colors.length],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.22,
      alpha: 1
    })
  }

  let frames = 0
  function tick() {
    frames++
    ctx.clearRect(0, 0, w, h)
    let alive = 0
    for (const p of particles) {
      p.x += p.vx
      p.y += p.vy
      p.vy += 0.14
      p.rot += p.vrot
      if (frames > 145) p.alpha -= 0.015
      if (p.alpha > 0 && p.y < h + 20) {
        alive++
        ctx.save()
        ctx.globalAlpha = Math.max(0, p.alpha)
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6)
        ctx.restore()
      }
    }
    if (alive > 0 && frames < 250) {
      confettiRaf = requestAnimationFrame(tick)
    } else {
      confettiRaf = null
    }
  }

  confettiRaf = requestAnimationFrame(tick)
}

function renderWinnerScreen(parent, s, { onStart }) {
  const champList = s.players.length === 1 ? s.players : winners(s.players)
  const sorted = [...s.players].sort((a, b) => b.pos - a.pos || a.seat - b.seat)
  const topPos = sorted[0]?.pos ?? 40
  const host = s.players.find(p => p.host)
  const isHost = host && host.seat === s.me
  const canRestart = s.players.length >= 2

  const headline =
    champList.length > 1
      ? 'ชนะร่วมกัน! ' + champList.map(w => w.name).join(' และ ')
      : champList.length === 1
        ? 'ผู้ชนะคือ ' + champList[0].name + '!'
        : 'จบการแข่งขัน!'

  let rank = 1
  const podiumHtml = sorted
    .map((pl, i) => {
      if (i > 0 && pl.pos < sorted[i - 1].pos) rank = i + 1
      const isWinner = pl.pos >= MAX_TILE || pl.pos === topPos
      const isMe = pl.seat === s.me
      return (
        '<div class="podium-row' + (isWinner ? ' is-first' : '') + '">' +
          '<div class="podium-left">' +
            '<span class="rank-badge">' + (isWinner ? '👑' : rank) + '</span>' +
            renderHtmlToken(pl, s.players) +
            '<strong>' + escapeHtml(pl.name) + (isMe ? ' (คุณ)' : '') + '</strong>' +
            (pl.host ? '<span class="badge badge-kind-invention" style="font-size:0.68rem">★ โฮสต์</span>' : '') +
          '</div>' +
          '<span style="font-weight:900;font-variant-numeric:tabular-nums">ช่อง ' + pl.pos + ' / 40</span>' +
        '</div>'
      )
    })
    .join('')

  const stage = document.createElement('section')
  stage.className = 'winner-stage'
  stage.innerHTML =
    '<canvas id="confetti-canvas" class="confetti-canvas" aria-hidden="true"></canvas>' +
    '<div class="winner-content">' +
      '<div class="trophy-wrap" aria-hidden="true">' +
        '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path>' +
          '<path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path>' +
          '<path d="M4 22h16"></path>' +
          '<path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path>' +
          '<path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path>' +
          '<path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path>' +
        '</svg>' +
      '</div>' +
      '<span class="winner-kicker">' + (s.players.length === 1 ? 'เหลือผู้เล่นคนเดียว' : 'เส้นชัยช่อง 40') + ' • จบการแข่งขันรอบที่ ' + s.n + '</span>' +
      '<h2 class="winner-headline">' + escapeHtml(headline) + '</h2>' +
      '<p class="winner-sub">เจ้าแห่งการข้ามเวลาประจำห้อง ' + escapeHtml(s.code) + '</p>' +
      '<div class="podium-list">' + podiumHtml + '</div>' +
      '<div class="winner-actions">' +
        '<button type="button" id="btn-replay-celebrate" class="btn btn-ghost btn-lg">🎉 จุดพลุฉลองอีกครั้ง</button>' +
        (isHost
          ? '<button type="button" id="btn-play-again" class="btn btn-primary btn-lg"' + (canRestart ? '' : ' disabled') + '>🔄 กลับห้องรอ / เล่นอีกครั้ง</button>'
          : '<div class="winner-guest-note">รอโฮสต์ (' + escapeHtml(host?.name || 'หัวหน้าห้อง') + ') พาทุกคนกลับห้องรอ</div>') +
      '</div>' +
    '</div>'

  parent.append(stage)

  const canvas = stage.querySelector('#confetti-canvas')
  confettiRaf = requestAnimationFrame(() => launchConfetti(canvas))

  stage.querySelector('#btn-replay-celebrate')?.addEventListener('click', () => {
    launchConfetti(canvas)
  })

  stage.querySelector('#btn-play-again')?.addEventListener('click', () => {
    audio()?.uiClick()
    onStart()
  })

}

/* --------------------------------------------------------------------------
   Waiting for Reconnect Screen (phase === 'waiting')
   -------------------------------------------------------------------------- */
function renderWaitingReconnectScreen(parent, s) {
  const card = document.createElement('section')
  card.className = 'panel-card panel-card--sent-wait'
  card.innerHTML =
    '<div class="sent-hero-banner" style="background:var(--warning-soft);border-color:var(--warning)">' +
      '<span class="lobby-wait-dot" aria-hidden="true"></span>' +
      '<div class="sent-hero-copy">' +
        '<h3 class="sent-hero-title">กำลังรอผู้เล่นกลับมาเชื่อมต่อ...</h3>' +
        '<p class="sent-hero-sub">เกมจะดำเนินต่ออัตโนมัติทันทีที่มีผู้เล่นออนไลน์กลับมาในห้อง ' + escapeHtml(s.code) + '</p>' +
      '</div>' +
    '</div>'
  parent.append(card)
}

/* --------------------------------------------------------------------------
   Main Entry Point Called by site/main.mjs for All Non-Lobby Phases
   -------------------------------------------------------------------------- */
export function renderGameScreen(container, s, { onSubmit, onStart }) {
  if (lastRenderedState && (s.room !== lastRenderedState.room ||
      s.n < lastRenderedState.n || (lastRenderedState.phase === 'finish' && s.phase !== 'finish'))) {
    resetGameUiCache()
  }
  const previousCount = lastRenderedState?.players.length
  lastRenderedState = s
  setGameViewChrome(true, s)

  if (s.results?.scores) {
    setLastRoundGains(s.results.scores)
  }

  /* Keep scoreboard modal & cached state fresh on every sync */
  renderScoreboard(s)

  const isNewTurn = syncDuelHistory(s)
  const screenKey = [s.phase, s.n, s.turn, s.sent ? 1 : 0, s.mode ?? '', s.room, s.me, s.phase === 'answer' && !s.sent ? '' : s.players.map(p => p.seat).join(','),
    s.phase === 'finish' ? s.players.find(p => p.host)?.seat : ''].join('/')

  /* Incremental in-place update when staying on the same interactive turn/phase */
  if (lastScreenKey === screenKey && container.querySelector('.game-shell')) {
    if (s.phase === 'answer') {
      patchSubmittedIndicators(container, s)
    } else if (s.phase === 'finish') {
      /* Host might change if previous host disconnected */
      const restartBtn = container.querySelector('#btn-play-again')
      if (restartBtn) restartBtn.disabled = s.players.length < 2
    }
    return
  }

  const prevKey = lastScreenKey
  const prevPhaseAndRound = prevKey ? prevKey.split('/').slice(0, 2).join('/') : ''
  const curPhaseAndRound = s.phase + '/' + s.n
  const isNewDuelRound = s.phase === 'duel' && prevPhaseAndRound !== curPhaseAndRound

  lastScreenKey = screenKey
  detachKeydownHandler()
  clearRevealTimers()
  clearBoardWalkTimers()
  stopConfetti()

  container.replaceChildren()
  // Long boards and range lists can leave the next timed input off screen.
  window.scrollTo({ top: 0, behavior: 'instant' })

  const shell = document.createElement('div')
  shell.className = 'game-shell'
  container.append(shell)

  if (s.phase === 'waiting') {
    renderWaitingReconnectScreen(shell, s)
    return
  }

  if (s.phase === 'finish') {
    renderWinnerScreen(shell, s, { onStart })
    return
  }

  if (s.phase === 'reveal') {
    renderRevealScreen(shell, s)
    return
  }

  if (s.phase === 'duel') {
    renderDuelScreen(shell, s, { onSubmit, isNewDuelRound, isNewTurn })
    return
  }

  /* Default: phase === 'answer' */
  const mode = s.mode || 'code'
  const modeMeta = GAME_META[mode] || GAME_META.code
  const headerBar = document.createElement('div')
  headerBar.className = 'minigame-bar'
  headerBar.innerHTML =
    '<div>' +
      '<span class="badge" style="background:' + modeMeta.color + ';color:#fff;margin-bottom:4px">' +
        renderIconSVG(modeMeta.key, 14, '#ffffff') +
        ' รอบ ' + s.n + ' · มินิเกม: ' + escapeHtml(games[mode] || modeMeta.name) +
      '</span>' +
      '<h2 class="section-title">' + escapeHtml(games[mode] || modeMeta.name) + '</h2>' +
      '<p class="section-desc">' + escapeHtml(MODE_INSTRUCTIONS[mode] || modeMeta.desc) + '</p>' +
    '</div>' +
    renderTimerWidgetHtml(s, 'เวลาที่เหลือ')

  shell.append(headerBar)

  if (s.sent) {
    renderSentWaitingScreen(shell, s)
  } else {
    audio()?.cardDraw()
    if (mode === 'order') {
      renderOrderMinigame(shell, s, { onSubmit })
    } else if (mode === 'ranges') {
      renderRangesMinigame(shell, s, { onSubmit })
    } else {
      renderYearOrGapMinigame(shell, s, { onSubmit })
    }
    /* Live status: who has sent, updated in place on every sync */
    const live = document.createElement('section')
    live.className = 'panel-card m3-live'
    live.innerHTML = '<h3 class="m3-live-title">สถานะการส่งคำตอบ <span data-wait-count-label></span></h3><div class="wait-roster-grid" data-wait-roster></div>'
    shell.append(live)
    patchSubmittedIndicators(shell, s)
  }
}

/* Kahoot-style standings: rows start in the old order, gains pop, totals count up, then rows swap places */
function mountRankRace(panel, s, scores) {
  if (!scores.length || !s.players?.length) return
  const gain = seat => scores.find(b => b.seat === seat)?.pts || 0
  const rows = s.players.map(p => ({ p, before: Math.max(0, p.pos - gain(p.seat)), after: p.pos, pts: gain(p.seat) }))
  const oldOrder = [...rows].sort((a, b) => b.before - a.before || a.p.seat - b.p.seat)
  const newOrder = [...rows].sort((a, b) => b.after - a.after || a.p.seat - b.p.seat)
  const box = document.createElement('section')
  box.className = 'm3-rank'
  box.innerHTML = '<h3 class="m3-rank-title">🏆 อันดับรวม</h3><div class="m3-rank-list"></div>'
  const list = box.querySelector('.m3-rank-list')
  const ROW = 58
  list.style.height = rows.length * ROW + 'px'
  const els = new Map()
  oldOrder.forEach((r, i) => {
    const st = getPlayerStyle(r.p, s.players)
    const el = document.createElement('div')
    el.className = 'm3-rank-row' + (r.p.seat === s.me ? ' is-me' : '')
    el.style.background = st.color
    el.style.transform = 'translateY(' + i * ROW + 'px)'
    el.innerHTML = '<span class="m3-rank-no">' + (i + 1) + '</span>' + renderHtmlToken(r.p, s.players) +
      '<span class="m3-rank-name">' + escapeHtml(r.p.name) + '</span>' +
      '<span class="m3-rank-plus">+' + r.pts + '</span><span class="m3-rank-pts">' + r.before + '</span>'
    list.append(el)
    els.set(r.p.seat, el)
  })
  const head = panel.querySelector('.reveal-grid')
  if (head?.after) head.after(box)
  else panel.append(box)
  const reduce = prefersReducedMotion()
  const t1 = setTimeout(() => {
    for (const r of rows) if (r.pts > 0) els.get(r.p.seat).querySelector('.m3-rank-plus').classList.add('is-on')
  }, reduce ? 0 : 2600)
  const t2 = setTimeout(() => {
    for (const r of rows) els.get(r.p.seat).querySelector('.m3-rank-pts').textContent = r.after
  }, reduce ? 0 : 3300)
  const t3 = setTimeout(() => {
    newOrder.forEach((r, i) => {
      const el = els.get(r.p.seat)
      el.style.transform = 'translateY(' + i * ROW + 'px)'
      el.querySelector('.m3-rank-no').textContent = i + 1
    })
  }, reduce ? 0 : 4000)
  revealTimers.push(t1, t2, t3)
}

/* ==========================================================================
   แข่งข้ามเวลา — Lobby & Waiting Room UI Module (Sunlit Era-Passport Theme)
   Scoped strictly to home (#home) and waiting room (phase === 'lobby').
   ========================================================================== */

import { avatarOf, pieceHtml } from './avatars.mjs'
import { CATS, ALL_CATS, catButtonsHtml, toggleCat, timeButtonsHtml } from './cats.mjs'

const MIN_PLAYERS = 2
const MAX_PLAYERS = 8

/* 8-player color & shape set matching prototype/STYLE.md section 2.5 */
export const PLAYER_PALETTE = [
  { color: '#EF4444', name: 'แดงปะการัง', shape: 'circle', dashed: false },
  { color: '#2563EB', name: 'น้ำเงินโคบอลต์', shape: 'square', dashed: false },
  { color: '#10B981', name: 'เขียวมรกต', shape: 'hex', dashed: false },
  { color: '#F59E0B', name: 'เหลืองอำพัน', shape: 'shield', dashed: false },
  { color: '#8B5CF6', name: 'ม่วงไวโอเลต', shape: 'circle', dashed: true },
  { color: '#EC4899', name: 'ชมพูเบอร์รี่', shape: 'square', dashed: false },
  { color: '#06B6D4', name: 'ฟ้าเทอร์ควอยซ์', shape: 'hex', dashed: false },
  { color: '#64748B', name: 'เทาหินชนวน', shape: 'shield', dashed: false }
]

const TOPIC_META = {
  all: { label: 'ไทยและโลก', icon: '★◎', cls: 'lobby-topic-all' },
  thai: { label: 'ไทย', icon: '★', cls: 'lobby-topic-thai' },
  world: { label: 'โลก', icon: '◎', cls: 'lobby-topic-world' }
}

const SVG_NS = 'http://www.w3.org/2000/svg'

let toastTimer = null
let lastLobbyKey = null
let knownSeats = null
let lastPlayerCount = 0

function audio() {
  return window.TimeRaceAudio
}

export function showLobbyToast(message) {
  const el = document.getElementById('lobby-toast')
  if (!el) return
  el.textContent = message
  el.classList.add('is-visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible')
  }, 2200)
}

export function setLobbyMode(active) {
  document.body.classList.toggle('is-lobby-view', Boolean(active))
}

export function resetLobbyRoomCache() {
  lastLobbyKey = null
  knownSeats = null
  lastPlayerCount = 0
}

function getInitialChar(name) {
  const clean = String(name || '').trim()
  if (!clean) return '?'
  const chars = Array.from(clean)
  return chars[0].toUpperCase()
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v))
  }
  return el
}

/**
 * Builds an inline SVG player token using the 8-player color & shape spec.
 */
export function createTokenSvg(paletteIndex, name) {
  const spec = PLAYER_PALETTE[((paletteIndex % PLAYER_PALETTE.length) + PLAYER_PALETTE.length) % PLAYER_PALETTE.length]
  const svg = createSvgEl('svg', {
    viewBox: '-20 -20 40 40',
    width: '40',
    height: '40',
    class: 'lobby-token-svg',
    'aria-hidden': 'true'
  })

  svg.append(createSvgEl('ellipse', {
    cx: '0',
    cy: '16',
    rx: '10',
    ry: '3',
    fill: 'rgba(26,34,52,0.18)'
  }))

  let shape
  if (spec.shape === 'square') {
    shape = createSvgEl('rect', {
      x: '-13.5',
      y: '-13.5',
      width: '27',
      height: '27',
      rx: '7.5',
      fill: spec.color,
      stroke: '#FFFFFF',
      'stroke-width': '2.6'
    })
  } else if (spec.shape === 'hex') {
    shape = createSvgEl('polygon', {
      points: '0,-15 13.5,-7.5 13.5,7.5 0,15 -13.5,7.5 -13.5,-7.5',
      fill: spec.color,
      stroke: '#FFFFFF',
      'stroke-width': '2.6',
      'stroke-linejoin': 'round'
    })
  } else if (spec.shape === 'shield') {
    shape = createSvgEl('path', {
      d: 'M-12.5,-13 H12.5 V2.5 C12.5,9.5 5.5,14 0,16 C-5.5,14 -12.5,9.5 -12.5,2.5 Z',
      fill: spec.color,
      stroke: '#FFFFFF',
      'stroke-width': '2.6',
      'stroke-linejoin': 'round'
    })
  } else {
    shape = createSvgEl('circle', {
      cx: '0',
      cy: '0',
      r: '14',
      fill: spec.color,
      stroke: '#FFFFFF',
      'stroke-width': '2.6'
    })
  }
  svg.append(shape)

  if (spec.dashed) {
    svg.append(createSvgEl('circle', {
      cx: '0',
      cy: '0',
      r: '17',
      fill: 'none',
      stroke: spec.color,
      'stroke-width': '2',
      'stroke-dasharray': '4 3'
    }))
  }

  const label = createSvgEl('text', {
    x: '0',
    y: '5',
    'text-anchor': 'middle',
    'font-size': '13.5',
    'font-weight': '900',
    fill: '#FFFFFF'
  })
  label.textContent = getInitialChar(name)
  svg.append(label)

  return { svg, spec }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch (_) {}
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    ta.style.pointerEvents = 'none'
    document.body.append(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch (_) {
    return false
  }
}

function buildInviteUrl(code) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('code', code)
    return url.toString()
  } catch (_) {
    return window.location.origin + window.location.pathname + '?code=' + encodeURIComponent(code)
  }
}

function syncMuteButton(btn) {
  if (!btn) return
  const muted = Boolean(audio()?.isMuted())
  btn.classList.toggle('is-muted', muted)
  btn.setAttribute('aria-pressed', String(muted))
  btn.innerHTML = muted ? '🔇<span class="tb-lbl"> เสียง: ปิด</span>' : '🔊<span class="tb-lbl"> เสียง: เปิด</span>'
}

/**
 * Initializes header mute control, topic pills synced to #topic, and invite URL prefill.
 */
export function initLobbyShell() {
  const muteBtn = document.getElementById('lobby-mute')
  if (muteBtn) {
    syncMuteButton(muteBtn)
    muteBtn.addEventListener('click', () => {
      audio()?.toggleMute()
      syncMuteButton(muteBtn)
      showLobbyToast(audio()?.isMuted() ? 'ปิดเสียงแล้ว' : 'เปิดเสียงแล้ว')
    })
  }

  const topicSelect = document.getElementById('topic')
  const topicButtons = Array.from(document.querySelectorAll('[data-topic-pill]'))
  if (topicSelect && topicButtons.length > 0) {
    const syncPills = () => {
      const current = topicSelect.value
      for (const btn of topicButtons) {
        const active = btn.dataset.topicPill === current
        btn.classList.toggle('is-active', active)
        btn.setAttribute('aria-pressed', String(active))
      }
    }
    for (const btn of topicButtons) {
      btn.addEventListener('click', () => {
        topicSelect.value = btn.dataset.topicPill
        syncPills()
        audio()?.uiClick()
      })
    }
    topicSelect.addEventListener('change', syncPills)
    syncPills()
  }

  /* Prefill room code if opened from a shared invite link (?code=XXXXXX) */
  const codeInput = document.getElementById('code')
  if (codeInput) {
    try {
      const params = new URLSearchParams(window.location.search)
      const shared = (params.get('code') || '').trim().slice(0, 6)
      if (shared && !codeInput.value) {
        codeInput.value = shared
        codeInput.classList.add('is-prefilled')
      }
    } catch (_) {}
  }

  const createBtn = document.getElementById('create')
  const joinBtn = document.getElementById('join')
  const leaveBtn = document.getElementById('leave')
  for (const btn of [createBtn, joinBtn, leaveBtn]) {
    if (btn) {
      btn.addEventListener('click', () => audio()?.uiClick())
    }
  }
}

function buildLobbySignature(s) {
  const playersSig = [...s.players]
    .sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0))
    .map(p => [p.seat, p.name, p.host ? 1 : 0, p.online ? 1 : 0, p.avatar || ''].join(':'))
    .join('|')
  return [s.code, s.topic ?? '', (s.cats || []).join(','), s.tpct ?? 100, s.me, s.n, playersSig].join('#')
}

function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/**
 * Renders the Sunlit Era-Passport waiting room inside #play while s.phase === 'lobby'.
 */
export function renderLobbyRoom(container, s, { onStart, onSettings }) {
  const sig = buildLobbySignature(s)
  if (lastLobbyKey === sig && container.querySelector('.lobby-room')) {
    return
  }

  const ordered = [...s.players].sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0))
  const seatBase = ordered.some(p => p.seat === 0) ? 0 : 1
  const currentSeats = new Set(ordered.map(p => p.seat))
  const joinedSeats = new Set()

  if (knownSeats !== null) {
    for (const seat of currentSeats) {
      if (!knownSeats.has(seat)) joinedSeats.add(seat)
    }
    if (joinedSeats.size > 0) {
      if (lastPlayerCount < MIN_PLAYERS && ordered.length >= MIN_PLAYERS) {
        audio()?.correct()
      } else {
        audio()?.playerJoin()
      }
    }
  } else {
    audio()?.cardDraw()
  }

  knownSeats = currentSeats
  lastPlayerCount = ordered.length
  lastLobbyKey = sig

  const host = ordered.find(p => p.host)
  const mePlayer = ordered.find(p => p.seat === s.me)
  const isHost = Boolean(host && host.seat === s.me)
  const count = ordered.length
  const ready = count >= MIN_PLAYERS
  const missing = Math.max(0, MIN_PLAYERS - count)

  container.replaceChildren()

  const root = el('div', 'lobby-room')

  /* 1. Room Code & Invite Card */
  const heroCard = el('div', 'lobby-card lobby-room-hero')

  const topMeta = el('div', 'lobby-room-meta')
  const leftTags = el('div', 'lobby-badge-row')
  if (mePlayer) {
    leftTags.append(el('span', 'lobby-pill lobby-pill--me', 'คุณ: ' + mePlayer.name))
  }
  const roomCats = Array.isArray(s.cats) && s.cats.length ? s.cats : ALL_CATS
  leftTags.append(el('span', 'lobby-pill lobby-topic-all', roomCats.length === ALL_CATS.length ? 'ทุกหมวด' : CATS.filter(c => roomCats.includes(c.key)).map(c => c.icon).join(' ') + ' ' + roomCats.length + ' หมวด'))
  topMeta.append(leftTags)

  const countPill = el(
    'span',
    'lobby-count-pill' + (ready ? ' is-ready' : ''),
    count + '/' + MAX_PLAYERS + ' คน'
  )
  topMeta.append(countPill)
  heroCard.append(topMeta)

  const codeWrap = el('div', 'lobby-code-stage')
  codeWrap.append(el('span', 'lobby-code-kicker', 'รหัสห้องสำหรับชวนเพื่อน'))

  const codeDisplay = el('div', 'lobby-code-value', s.code)
  codeDisplay.setAttribute('aria-label', 'รหัสห้อง ' + s.code)
  codeWrap.append(codeDisplay)

  const copyRow = el('div', 'lobby-copy-actions')

  const btnCopyCode = el('button', 'lobby-btn lobby-btn--ghost lobby-btn--sm', '📋 คัดลอกรหัส')
  btnCopyCode.type = 'button'
  btnCopyCode.onclick = async () => {
    const ok = await copyText(s.code)
    if (ok) {
      audio()?.copyOk()
      btnCopyCode.textContent = '✓ คัดลอกรหัสแล้ว'
      showLobbyToast('คัดลอกรหัสห้อง ' + s.code + ' แล้ว')
      setTimeout(() => { btnCopyCode.textContent = '📋 คัดลอกรหัส' }, 1800)
    } else {
      showLobbyToast('คัดลอกไม่สำเร็จ กรุณาจดรหัส ' + s.code)
    }
  }

  const btnCopyLink = el('button', 'lobby-btn lobby-btn--secondary lobby-btn--sm', '🔗 คัดลอกลิงก์ชวนเพื่อน')
  btnCopyLink.type = 'button'
  btnCopyLink.onclick = async () => {
    const ok = await copyText(buildInviteUrl(s.code))
    if (ok) {
      audio()?.copyOk()
      btnCopyLink.textContent = '✓ คัดลอกลิงก์แล้ว'
      showLobbyToast('คัดลอกลิงก์ชวนเข้าห้องแล้ว ส่งให้เพื่อนได้เลย!')
      setTimeout(() => { btnCopyLink.textContent = '🔗 คัดลอกลิงก์ชวนเพื่อน' }, 1800)
    } else {
      showLobbyToast('คัดลอกลิงก์ไม่สำเร็จ กรุณาส่งรหัส ' + s.code)
    }
  }

  copyRow.append(btnCopyCode, btnCopyLink)
  codeWrap.append(copyRow)
  heroCard.append(codeWrap)

  /* Readiness Bar & Minimum 4 Players Notice */
  const readiness = el('div', 'lobby-readiness' + (ready ? ' is-ready' : ' is-waiting'))
  const readHead = el('div', 'lobby-readiness-head')
  readHead.append(
    el(
      'strong',
      'lobby-readiness-title',
      ready
        ? '✓ ครบขั้นต่ำแล้ว พร้อมออกเดินทาง!'
        : 'ต้องมีอย่างน้อย 2 คน'
    ),
    el(
      'span',
      'lobby-readiness-sub',
      ready
        ? count + '/' + MAX_PLAYERS + ' คน • ชวนเพิ่มได้อีก ' + (MAX_PLAYERS - count) + ' คน'
        : 'ตอนนี้ ' + count + '/' + MAX_PLAYERS + ' คน (รออีก ' + missing + ' คน)'
    )
  )
  readiness.append(readHead)

  const meter = el('div', 'lobby-meter')
  meter.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const seg = el('span', 'lobby-meter-seg')
    if (i < count) seg.classList.add('is-filled')
    if (i === MIN_PLAYERS - 1) seg.classList.add('is-min-mark')
    meter.append(seg)
  }
  readiness.append(meter)
  heroCard.append(readiness)

  root.append(heroCard)

  /* 2. Roster Card (up to 8 players with color + shape tokens) */
  const rosterCard = el('div', 'lobby-card lobby-roster-card')
  const rosterHead = el('div', 'lobby-roster-head')
  rosterHead.append(
    el('h2', 'lobby-section-title', 'ผู้เล่นในห้องรอ'),
    el('span', 'lobby-roster-count', count + ' / ' + MAX_PLAYERS + ' คน')
  )
  rosterCard.append(rosterHead)

  const grid = el('ul', 'lobby-player-grid')
  grid.setAttribute('aria-label', 'รายชื่อผู้เล่นในห้องรอ')

  ordered.forEach((p, idx) => {
    const paletteIdx = typeof p.seat === 'number' ? (p.seat - seatBase) : idx
    const isMe = p.seat === s.me
    const isOffline = p.online === false
    const isFresh = joinedSeats.has(p.seat)

    const item = el(
      'li',
      'lobby-player-item' +
        (isMe ? ' is-me' : '') +
        (p.host ? ' is-host' : '') +
        (isOffline ? ' is-offline' : '') +
        (isFresh ? ' is-just-joined' : '')
    )

    const av = avatarOf(p)
    const tokenWrap = el('div', 'lobby-token-wrap')
    tokenWrap.innerHTML = pieceHtml(av, 46)
    item.append(tokenWrap)

    const info = el('div', 'lobby-player-info')
    const nameRow = el('div', 'lobby-player-name-row')
    nameRow.append(el('span', 'lobby-player-name', p.name))

    if (p.host) {
      nameRow.append(el('span', 'lobby-tag lobby-tag--host', '👑 โฮสต์'))
    }
    if (isMe) {
      nameRow.append(el('span', 'lobby-tag lobby-tag--me', 'คุณ'))
    }
    if (isOffline) {
      nameRow.append(el('span', 'lobby-tag lobby-tag--offline', 'ออฟไลน์'))
    }

    info.append(nameRow)

    const subRow = el('div', 'lobby-player-sub')
    subRow.append(el('span', 'lobby-color-name', isOffline ? 'หลุดการเชื่อมต่อ' : 'พร้อมเล่น'))
    info.append(subRow)

    item.append(info)
    grid.append(item)
  })

  /* Show open seats up to 4 minimum (or 1 invite slot if 4..7) */
  const targetSlots = count < MIN_PLAYERS ? MIN_PLAYERS : Math.min(MAX_PLAYERS, count + 1)
  for (let slot = count; slot < targetSlots; slot++) {
    const emptyItem = el('li', 'lobby-player-item lobby-player-item--empty')
    const ghost = el('div', 'lobby-empty-avatar', String(slot + 1))
    const info = el('div', 'lobby-player-info')
    info.append(
      el('span', 'lobby-empty-title', slot < MIN_PLAYERS ? 'รอผู้เล่นคนที่ ' + (slot + 1) + '...' : 'ยังว่างอีก ' + (MAX_PLAYERS - count) + ' ที่นั่ง'),
      el('span', 'lobby-empty-sub', 'ส่งรหัส ' + s.code + ' ให้เพื่อนเข้าห้องได้เลย')
    )
    emptyItem.append(ghost, info)
    grid.append(emptyItem)
  }

  rosterCard.append(grid)
  root.append(rosterCard)

  root.append(renderSettingsCard(s, isHost, onSettings))

  /* 3. Host Start Controls / Guest Waiting Banner */
  const actionCard = el('div', 'lobby-card lobby-action-card')
  if (isHost) {
    const startBtn = el(
      'button',
      'lobby-btn lobby-btn--primary lobby-btn--lg lobby-start-btn',
      ready ? '🚀 เริ่มเกมข้ามเวลา!' : 'เริ่มเกม · ต้องมีอย่างน้อย 2 คน'
    )
    startBtn.type = 'button'
    startBtn.disabled = !ready
    startBtn.onclick = () => {
      audio()?.uiClick()
      onStart()
    }
    actionCard.append(startBtn)
    actionCard.append(
      el(
        'p',
        'lobby-action-note',
        ready
          ? 'คุณเป็นโฮสต์ กดเริ่มเกมได้ทันทีเมื่อเพื่อนพร้อม'
          : 'ปุ่มเริ่มเกมจะเปิดให้อัตโนมัติทันทีที่มีผู้เล่นครบอย่างน้อย 2 คน'
      )
    )
  } else {
    const waitBox = el('div', 'lobby-guest-wait')
    waitBox.append(
      el('span', 'lobby-wait-dot', ''),
      el(
        'div',
        'lobby-wait-text',
        ready
          ? 'พร้อมแล้ว! รอโฮสต์ (' + (host ? host.name : 'หัวหน้าห้อง') + ') กดเริ่มเกม'
          : 'ต้องมีอย่างน้อย 2 คน • รอเพื่อนเข้าห้องและรอโฮสต์ (' + (host ? host.name : 'หัวหน้าห้อง') + ') กดเริ่มเกม'
      )
    )
    actionCard.append(waitBox)
  }
  root.append(actionCard)


  container.append(root)
}

/* Room settings: host picks any mix of categories without leaving the room */
function renderSettingsCard(s, isHost, onSettings) {
  let current = Array.isArray(s.cats) && s.cats.length ? [...s.cats] : [...ALL_CATS]
  const card = el('div', 'lobby-card m3-settings-card')
  const head = el('div', 'm3-settings-head')
  head.append(el('h2', 'lobby-section-title', '⚙️ ตั้งค่าห้อง'), el('span', 'm3-hint', isHost ? 'คุณเป็นโฮสต์ แก้ได้' : 'เฉพาะโฮสต์แก้ได้'))
  card.append(head)
  card.append(el('div', 'm3-label', 'หมวดการ์ด (เลือกได้หลายหมวด อย่างน้อย 1)'))
  const box = el('div', 'm3-cats')
  box.innerHTML = catButtonsHtml(current, !isHost)
  box.onclick = e => {
    const b = e.target.closest('[data-cat]')
    if (!b || !isHost) return
    const next = toggleCat(current, b.dataset.cat)
    if (!next) return
    current = next
    audio()?.uiClick()
    box.innerHTML = catButtonsHtml(current, false)
    onSettings?.({ cats: current })
  }
  card.append(box)
  let tpct = s.tpct ?? 100
  card.append(el('div', 'm3-label', 'เวลาตอบต่อรอบ (ดวล: ปกติ 15 วิ ต่อตา ปรับตามสัดส่วนเดียวกัน)'))
  const tbox = el('div', 'm3-times')
  tbox.innerHTML = timeButtonsHtml(tpct, !isHost)
  tbox.onclick = e => {
    const b = e.target.closest('[data-tpct]')
    if (!b || !isHost || Number(b.dataset.tpct) === tpct) return
    tpct = Number(b.dataset.tpct)
    audio()?.uiClick()
    tbox.innerHTML = timeButtonsHtml(tpct, false)
    onSettings?.({ tpct: String(tpct) })
  }
  card.append(tbox)
  card.append(el('p', 'm3-hint', 'จบเกมแล้ว ปุ่ม "กลับห้องรอ" จะพาทุกคนกลับมาหน้านี้ เปลี่ยนหมวดแล้วเริ่มใหม่ได้เลย'))
  return card
}

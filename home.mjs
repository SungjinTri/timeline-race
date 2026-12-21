// Home screens: menu, character, create room, join room.
import { ALL_CATS, catButtonsHtml, toggleCat, timeButtonsHtml } from './cats.mjs'
import { ICONS, ICON_KEYS, COLORS, loadProfile, saveProfile, avatarValue, pieceHtml } from './avatars.mjs'

const profile = loadProfile()
const q = s => document.querySelector(s)
const qa = s => [...document.querySelectorAll(s)]
const audio = () => window.TimeRaceAudio

export function showView(name) {
  for (const v of qa('.m3-view')) v.classList.toggle('is-on', v.dataset.view === name)
  window.scrollTo({ top: 0, behavior: 'instant' })
  if (name === 'join') setTimeout(() => q('#code')?.focus(), 50)
}

function drawChar() {
  const nick = q('#nick')
  const name = (nick?.value || '').trim()
  const piece = { icon: ICONS[profile.key], color: profile.color }
  const pp = q('[data-preview-piece]')
  if (pp) { pp.textContent = piece.icon; pp.style.background = piece.color }
  const pn = q('[data-preview-name]')
  if (pn) pn.textContent = name || 'ยังไม่ตั้งชื่อ'
  const mp = q('[data-me-piece]')
  if (mp) mp.innerHTML = pieceHtml(piece, 34)
  const mn = q('[data-me-name]')
  if (mn) mn.textContent = profile.name || 'ยังไม่ตั้งชื่อ'
  const ig = q('[data-icon-grid]')
  if (ig) ig.innerHTML = ICON_KEYS.map(k => '<button type="button" data-icon="' + k + '" class="' + (k === profile.key ? 'is-on' : '') + '" aria-label="' + k + '">' + ICONS[k] + '</button>').join('')
  const cg = q('[data-color-grid]')
  if (cg) cg.innerHTML = COLORS.map(c => '<button type="button" data-color="' + c + '" style="background:' + c + '" class="' + (c === profile.color ? 'is-on' : '') + '" aria-label="สี ' + c + '"></button>').join('')
}

let createCats = [...ALL_CATS]
function drawCreateCats() {
  const box = q('[data-create-cats]')
  if (box) box.innerHTML = catButtonsHtml(createCats)
}
export function getCreateCats() { return [...createCats] }
let createTpct = 100
function drawCreateTime() { const box = q('[data-create-time]'); if (box) box.innerHTML = timeButtonsHtml(createTpct) }
export function getCreateTpct() { return createTpct }

export function getAvatar() { return avatarValue(profile) }

// Returns the saved name, or sends the player to the character screen when it is missing.
export function requireName() {
  const name = (q('#nick')?.value || '').trim()
  if (name) { profile.name = name; saveProfile(profile); return name }
  showView('char')
  q('#nick')?.focus()
  return null
}

export function initHome() {
  const nick = q('#nick')
  if (nick) {
    nick.value = profile.name
    nick.addEventListener('input', drawChar)
  }
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go-view]')
    if (go) { audio()?.uiClick?.(); showView(go.dataset.goView); return }
    const tb = e.target.closest('[data-create-time] [data-tpct]')
    if (tb) { createTpct = Number(tb.dataset.tpct); drawCreateTime(); audio()?.uiClick?.(); return }
    const cat = e.target.closest('[data-create-cats] [data-cat]')
    if (cat) { const next = toggleCat(createCats, cat.dataset.cat); if (next) { createCats = next; drawCreateCats(); audio()?.uiClick?.() } return }
    const ic = e.target.closest('[data-icon]')
    if (ic) { profile.key = ic.dataset.icon; drawChar(); return }
    const co = e.target.closest('[data-color]')
    if (co) { profile.color = co.dataset.color; drawChar(); return }
    if (e.target.closest('[data-random-char]')) {
      profile.key = ICON_KEYS[Math.floor(Math.random() * ICON_KEYS.length)]
      profile.color = COLORS[Math.floor(Math.random() * COLORS.length)]
      drawChar(); return
    }
    if (e.target.closest('[data-save-char]')) {
      const name = (nick?.value || '').trim()
      if (!name) { nick?.focus(); return }
      profile.name = name
      saveProfile(profile)
      drawChar()
      showView('menu')
    }
  })
  drawChar()
  drawCreateCats()
  drawCreateTime()
  try {
    if (new URLSearchParams(location.search).get('code')) showView(profile.name ? 'join' : 'char')
    else if (!profile.name) showView('char')
  } catch {}
}

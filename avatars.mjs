// Player pieces: an icon + a colour, stored on this device and sent to the room as "key:#rrggbb".
export const ICONS = {
  fox: '🦊', turtle: '🐢', dino: '🦖', panda: '🐼', octopus: '🐙', owl: '🦉',
  tiger: '🐯', frog: '🐸', rocket: '🚀', crown: '👑', swords: '⚔️', vase: '🏺'
}
export const COLORS = ['#f2762e', '#3a7bfd', '#1f9d6b', '#7a5cff', '#e04f4f', '#d99a00', '#2bb3a3', '#d94fa8']
const KEYS = Object.keys(ICONS)
const STORE = 'timeline.profile'

export function parseAvatar(value, seat = 1) {
  const m = /^([a-z]{2,10}):(#[0-9a-f]{6})$/.exec(value || '')
  if (m && ICONS[m[1]]) return { key: m[1], icon: ICONS[m[1]], color: m[2] }
  const i = Math.max(0, (seat || 1) - 1)
  return { key: KEYS[i % KEYS.length], icon: ICONS[KEYS[i % KEYS.length]], color: COLORS[i % COLORS.length] }
}

export function avatarOf(p) { return parseAvatar(p?.avatar, p?.seat) }

export function loadProfile() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') } catch {}
  const key = ICONS[saved.key] ? saved.key : KEYS[Math.floor(Math.random() * KEYS.length)]
  const color = COLORS.includes(saved.color) ? saved.color : COLORS[Math.floor(Math.random() * COLORS.length)]
  return { name: typeof saved.name === 'string' ? saved.name.slice(0, 24) : '', key, color }
}

export function saveProfile(p) {
  localStorage.setItem(STORE, JSON.stringify({ name: p.name, key: p.key, color: p.color }))
}

export function avatarValue(p) { return p.key + ':' + p.color }

// Small round piece element: <span class="m3-piece">🦊</span>
export function pieceHtml(p, size = 36) {
  const a = p && p.icon ? p : avatarOf(p)
  return '<span class="m3-piece" style="background:' + a.color + ';width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.55) + 'px">' + a.icon + '</span>'
}

export { KEYS as ICON_KEYS }

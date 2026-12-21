// The 5 card categories. A room plays any mix of them (at least one).
export const CATS = [
  { key: 'world_history', icon: '🌍', label: 'ประวัติศาสตร์โลก', sub: 'การเมือง สังคม วัฒนธรรมทั่วโลก' },
  { key: 'invention', icon: '💡', label: 'สิ่งประดิษฐ์', sub: 'เครื่องมือและเทคโนโลยี' },
  { key: 'war', icon: '⚔️', label: 'สงคราม', sub: 'สงครามและการรบทั่วโลก' },
  { key: 'thai_history', icon: '🛕', label: 'ประวัติศาสตร์ไทย', sub: 'เหตุการณ์สำคัญของไทย' },
  { key: 'discovery', icon: '🔭', label: 'การค้นพบ', sub: 'วิทยาศาสตร์ ธรรมชาติ โบราณคดี' }
]
export const ALL_CATS = CATS.map(c => c.key)

export function catButtonsHtml(selected, disabled = false) {
  return CATS.map(c => '<button type="button" class="m3-cat' + (selected.includes(c.key) ? ' is-active' : '') + '" data-cat="' + c.key + '"' +
    (disabled ? ' disabled' : '') + ' aria-pressed="' + selected.includes(c.key) + '"><span class="m3-ck">✓</span><span class="m3-cat-ic">' + c.icon +
    '</span><span><b>' + c.label + '</b><small>' + c.sub + '</small></span></button>').join('')
}

// Toggle one category in a list, keeping at least one selected. Returns the new list or null if unchanged.
export function toggleCat(list, key) {
  if (list.includes(key)) return list.length > 1 ? list.filter(k => k !== key) : null
  return ALL_CATS.filter(k => k === key || list.includes(k))
}

// Answer time for the room: percent of normal (normal = 35 s, duel turn 15 s); 0 = no limit
export const TIMES = [
  { v: 100, label: 'ปกติ', sub: '35 วิ' },
  { v: 150, label: '+50%', sub: '53 วิ' },
  { v: 200, label: '×2', sub: '70 วิ' },
  { v: 300, label: '×3', sub: '105 วิ' },
  { v: 0, label: 'ไม่จำกัด', sub: 'ส่งครบแล้วเฉลย' }
]
export function timeButtonsHtml(selected, disabled = false) {
  return TIMES.map(t => '<button type="button" class="m3-time' + (t.v === selected ? ' is-active' : '') + '" data-tpct="' + t.v + '"' +
    (disabled ? ' disabled' : '') + ' aria-pressed="' + (t.v === selected) + '"><b>' + t.label + '</b><small>' + t.sub + '</small></button>').join('')
}

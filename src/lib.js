export const pad = (n) => String(n).padStart(2, '0')

export const dayKey = (d) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}

export function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec))
  return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`
}
export function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec))
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60)
  if (h && m) return `${h} س ${m} د`
  if (h) return `${h} س`
  return `${m} د`
}
export const hours = (sec) => (sec / 3600).toFixed(1)

const LOC = 'ar-EG-u-nu-latn'
export const fmtTime = (d) => new Date(d).toLocaleTimeString(LOC, { hour: 'numeric', minute: '2-digit' })
export const fmtDate = (d) => new Date(d).toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' })
export const fmtShort = (d) => new Date(d).toLocaleDateString(LOC, { day: 'numeric', month: 'short' })
export const fmtDay = (d) => new Date(d).toLocaleDateString(LOC, { weekday: 'short' })
export const fmtRel = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000
  if (s < 60) return 'الآن'
  if (s < 3600) return `منذ ${Math.floor(s / 60)} د`
  if (s < 86400) return `منذ ${Math.floor(s / 3600)} س`
  return fmtShort(d)
}

export const STATUS = {
  studying: 'يذاكر الآن',
  break: 'في استراحة',
  finished: 'أنهى المذاكرة',
  not_started: 'لم يبدأ بعد',
}

// الأسبوع يبدأ يوم السبت
export function weekStart(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 1) % 7))
  return x
}
export const monthStart = (d, delta = 0) => new Date(d.getFullYear(), d.getMonth() + delta, 1)

// ثواني الجلسة الفعلية (الوقت المرجعي = وقت الخادم المصحَّح)
export function sessionSeconds(s, nowMs) {
  if (s.status === 'finished') return s.duration_seconds
  let sec = (nowMs - new Date(s.started_at).getTime()) / 1000 - s.paused_seconds
  if (s.status === 'break' && s.break_started_at) sec -= (nowMs - new Date(s.break_started_at).getTime()) / 1000
  return Math.max(0, sec)
}

// sessions مرتبة من الأحدث للأقدم
export function userSummary(sessions, uid, nowMs) {
  const mine = sessions.filter((s) => s.user_id === uid)
  const open = mine.find((s) => s.status !== 'finished')
  const today = dayKey(nowMs)
  const todays = mine.filter((s) => dayKey(s.started_at) === today)
  const todaySec = todays.reduce((a, s) => a + sessionSeconds(s, nowMs), 0)
  let status = 'not_started'
  if (open) status = open.status
  else if (todays.length) status = 'finished'
  const last = open
    ? open.status === 'break' ? open.break_started_at : open.started_at
    : mine.find((s) => s.ended_at)?.ended_at || null
  return { open, status, todaySec, todayCount: todays.length, last }
}

export function pickQuote(quotes, ws, today) {
  if (!quotes.length) return null
  if (ws?.quote_of_day_date === today) {
    const q = quotes.find((x) => x.id === ws.quote_of_day_id)
    if (q) return q
  }
  let h = 0
  for (const c of today) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const sorted = [...quotes].sort((a, b) => a.created_at.localeCompare(b.created_at))
  return sorted[h % sorted.length]
}

export const ORD = ['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة','الحادية عشرة','الثانية عشرة']
export const hourLabel = (i) => `الساعة ${ORD[i] ?? i + 1}`

export const sortProfiles = (ps) => [...ps].sort((a, b) => (a.slug === 'yousef' ? -1 : b.slug === 'yousef' ? 1 : 0))
export const colorOf = (slug) => (slug === 'yousef' ? 'var(--olive)' : 'var(--gold)')

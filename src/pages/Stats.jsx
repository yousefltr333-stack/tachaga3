import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { useLive, useNow, useSessions, q } from '../hooks'
import { dayKey, fmtDay, fmtShort, hours, monthStart, sessionSeconds, weekStart, colorOf } from '../lib'
import { Loading, ErrorBox, Page } from '../ui'

const pct = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null)

function Delta({ cur, prev }) {
  const d = pct(cur, prev)
  if (d === null) return <span className="muted">لا توجد بيانات للمقارنة</span>
  return <span className={d >= 0 ? 'up' : 'down'}>{d >= 0 ? '▲' : '▼'} {Math.abs(d)}%</span>
}

export default function Stats() {
  const { profiles } = useCtx()
  const now = useNow()
  const today = dayKey(now)
  const sess = useSessions()
  const tasks = useLive(['tasks'], () => q(supabase.from('tasks').select('user_id,done').eq('task_date', today)), [today])
  if (sess.error || tasks.error) return <ErrorBox msg={sess.error || tasks.error} />
  if (!sess.data || !tasks.data) return <Loading />

  const d = new Date(now)
  const ws = weekStart(d), pws = new Date(ws); pws.setDate(pws.getDate() - 7)
  const we = new Date(ws); we.setDate(we.getDate() + 7)
  const ms = monthStart(d), pms = monthStart(d, -1), nms = monthStart(d, 1)

  const per = (uid, a, b) => {
    const list = sess.data.filter((s) => {
      const t = new Date(s.started_at).getTime()
      return s.user_id === uid && t >= a.getTime() && t < b.getTime()
    })
    const byDay = {}, bySub = {}
    let total = 0
    list.forEach((s) => {
      const sec = sessionSeconds(s, now)
      total += sec
      const k = dayKey(s.started_at)
      byDay[k] = (byDay[k] || 0) + sec
      const sub = (s.subject || '').trim() || 'بدون مادة'
      bySub[sub] = (bySub[sub] || 0) + sec
    })
    return { total, count: list.length, byDay, bySub }
  }

  const todayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()), tomorrow = new Date(todayStart)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const data = profiles.map((p) => ({
    p,
    day: per(p.id, todayStart, tomorrow),
    week: per(p.id, ws, we),
    pweek: per(p.id, pws, ws),
    month: per(p.id, ms, nms),
    pmonth: per(p.id, pms, ms),
    tasksDone: tasks.data.filter((t) => t.user_id === p.id && t.done).length,
    tasksAll: tasks.data.filter((t) => t.user_id === p.id).length,
  }))

  const weekDays = Array.from({ length: 7 }, (_, i) => { const x = new Date(ws); x.setDate(x.getDate() + i); return x })
  const weekMax = Math.max(1, ...data.flatMap((c) => weekDays.map((x) => c.week.byDay[dayKey(x)] || 0)))
  const elapsedWeek = Math.min(7, Math.floor((todayStart - ws) / 86400000) + 1)
  const elapsedMonth = d.getDate()
  const best = (byDay) => Object.entries(byDay).sort((a, b) => b[1] - a[1])[0]

  return (
    <Page title="الإحصائيات" sub="محسوبة من جلسات المذاكرة الفعلية فقط.">
      <h2 className="sec">اليوم</h2>
      <div className="grid2">
        {data.map((c) => (
          <section key={c.p.id} className="card stat" style={{ '--accent': colorOf(c.p.slug) }}>
            <h3>{c.p.display_name}</h3>
            <dl className="kv">
              <div><dt>ساعات المذاكرة</dt><dd>{hours(c.day.total)}</dd></div>
              <div><dt>عدد الجلسات</dt><dd>{c.day.count}</dd></div>
              <div><dt>المهام المكتملة</dt><dd>{c.tasksDone} من {c.tasksAll}</dd></div>
            </dl>
          </section>
        ))}
      </div>

      <h2 className="sec">الأسبوع</h2>
      <div className="grid2">
        {data.map((c) => (
          <section key={c.p.id} className="card stat" style={{ '--accent': colorOf(c.p.slug) }}>
            <h3>{c.p.display_name}</h3>
            <dl className="kv">
              <div><dt>إجمالي الساعات</dt><dd>{hours(c.week.total)}</dd></div>
              <div><dt>متوسط يومي</dt><dd>{hours(c.week.total / elapsedWeek)}</dd></div>
              <div><dt>مقارنة بالأسبوع السابق</dt><dd><Delta cur={c.week.total} prev={c.pweek.total} /></dd></div>
            </dl>
          </section>
        ))}
      </div>
      <section className="card">
        <h3>المذاكرة خلال أيام الأسبوع (بالساعات)</h3>
        <div className="legend">{profiles.map((p) => <span key={p.id}><i style={{ background: colorOf(p.slug) }} />{p.display_name}</span>)}</div>
        <div className="chart">
          {weekDays.map((x) => (
            <div key={x.toISOString()} className="chart-col">
              <div className="bars">
                {data.map((c) => {
                  const v = c.week.byDay[dayKey(x)] || 0
                  return <div key={c.p.id} className="b" title={`${c.p.display_name}: ${hours(v)} ساعة`} style={{ height: `${(v / weekMax) * 100}%`, background: colorOf(c.p.slug) }} />
                })}
              </div>
              <small>{fmtDay(x)}</small>
            </div>
          ))}
        </div>
      </section>

      <h2 className="sec">الشهر</h2>
      <div className="grid2">
        {data.map((c) => {
          const b = best(c.month.byDay)
          const subs = Object.entries(c.month.bySub).sort((a, z) => z[1] - a[1]).slice(0, 6)
          return (
            <section key={c.p.id} className="card stat" style={{ '--accent': colorOf(c.p.slug) }}>
              <h3>{c.p.display_name}</h3>
              <dl className="kv">
                <div><dt>إجمالي الساعات</dt><dd>{hours(c.month.total)}</dd></div>
                <div><dt>متوسط الساعات يوميًا</dt><dd>{hours(c.month.total / elapsedMonth)}</dd></div>
                <div><dt>أكثر يوم مذاكرة</dt><dd>{b ? `${fmtShort(b[0] + 'T12:00:00')} (${hours(b[1])} س)` : 'لا يوجد'}</dd></div>
                <div><dt>مقارنة بالشهر السابق</dt><dd><Delta cur={c.month.total} prev={c.pmonth.total} /></dd></div>
              </dl>
              <h4>توزيع الوقت حسب المادة</h4>
              {subs.length === 0 && <p className="muted">لا توجد جلسات هذا الشهر.</p>}
              {subs.map(([name, sec]) => (
                <div key={name} className="dist">
                  <div className="row between"><span>{name}</span><span className="muted">{hours(sec)} س · {Math.round((sec / c.month.total) * 100)}%</span></div>
                  <div className="bar"><div style={{ width: `${(sec / c.month.total) * 100}%` }} /></div>
                </div>
              ))}
            </section>
          )
        })}
      </div>
    </Page>
  )
}

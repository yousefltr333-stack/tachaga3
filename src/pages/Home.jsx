import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { useLive, useNow, useSessions, q } from '../hooks'
import { dayKey, fmtClock, fmtDate, fmtDur, fmtRel, fmtTime, hours, pickQuote, sessionSeconds, userSummary, weekStart, colorOf } from '../lib'
import { Loading, ErrorBox, StatusChip, Empty, Page } from '../ui'

export default function Home() {
  const { profiles, me, notifs, settings } = useCtx()
  const now = useNow()
  const today = dayKey(now)
  const sess = useSessions()
  const totals = useLive(['study_sessions'], () => q(supabase.rpc('study_totals')))
  const tasks = useLive(['tasks'], () => q(supabase.from('tasks').select('*').eq('task_date', today).order('position')), [today])
  const qd = useLive(['quotes', 'workspace'], async () => ({
    quotes: await q(supabase.from('quotes').select('*')),
    ws: await q(supabase.from('workspace').select('*').eq('id', 1).single()),
  }))

  const err = sess.error || totals.error || tasks.error || qd.error
  if (err) return <ErrorBox msg={err} />
  if (!sess.data || !totals.data || !tasks.data || !qd.data) return <Loading />

  const week0 = weekStart(new Date(now)).getTime()
  const cards = profiles.map((p) => {
    const s = userSummary(sess.data, p.id, now)
    const finished = totals.data.find((t) => t.uid === p.id)?.seconds || 0
    const total = finished + (s.open ? sessionSeconds(s.open, now) : 0)
    const wk = sess.data
      .filter((x) => x.user_id === p.id && new Date(x.started_at).getTime() >= week0)
      .reduce((a, x) => a + sessionSeconds(x, now), 0)
    const mine = tasks.data.filter((t) => t.user_id === p.id)
    return { p, s, total, wk, tasks: mine, done: mine.filter((t) => t.done).length }
  })
  const quote = pickQuote(qd.data.quotes, qd.data.ws, today)
  const maxWk = Math.max(1, ...cards.map((c) => c.wk))
  const goal = Number(settings.daily_goal_hours || 4) * 3600
  const mine = cards.find((c) => c.p.id === me.id)

  return (
    <Page title="العطار × جليل" sub={fmtDate(now)}>
      <div className="grid2">
        {cards.map((c) => (
          <section key={c.p.id} className="card person" style={{ '--accent': colorOf(c.p.slug) }}>
            <div className="person-top">
              <h2>{c.p.display_name}{c.p.id === me.id && <small className="tag">أنت</small>}</h2>
              <StatusChip status={c.s.status} />
            </div>
            <div className="big-num">{c.s.open ? fmtClock(sessionSeconds(c.s.open, now)) : hours(c.s.todaySec)}
              <span>{c.s.open ? 'الجلسة الحالية' : 'ساعة اليوم'}</span>
            </div>
            <dl className="kv">
              <div><dt>مذاكرة اليوم</dt><dd>{fmtDur(c.s.todaySec)}</dd></div>
              <div><dt>الإجمالي</dt><dd>{hours(c.total)} ساعة</dd></div>
              <div><dt>آخر نشاط</dt><dd>{c.s.last ? fmtRel(c.s.last) : 'لا يوجد'}</dd></div>
              {c.s.open && <div><dt>بدأ في</dt><dd>{fmtTime(c.s.open.started_at)}</dd></div>}
            </dl>
          </section>
        ))}
      </div>

      {mine && (
        <section className="card">
          <div className="row between"><h3>هدفك اليوم</h3><span className="muted">{hours(mine.s.todaySec)} / {settings.daily_goal_hours || 4} ساعة</span></div>
          <div className="bar"><div style={{ width: `${Math.min(100, (mine.s.todaySec / goal) * 100)}%` }} /></div>
        </section>
      )}

      {quote && (
        <section className="card quote">
          <p>«{quote.text}»</p>
          {quote.author && <span>{quote.author}</span>}
        </section>
      )}

      <div className="grid2">
        <section className="card">
          <h3>مهام اليوم</h3>
          {cards.map((c) => (
            <div key={c.p.id} className="mini-block">
              <div className="row between"><b>{c.p.display_name}</b><span className="muted">{c.done} من {c.tasks.length}</span></div>
              {c.tasks.length === 0 ? <p className="muted">لا توجد مهام لليوم</p> : (
                <ul className="mini-list">
                  {c.tasks.slice(0, 5).map((t) => (
                    <li key={t.id} className={t.done ? 'done' : ''}>{t.subject || t.lesson || 'مهمة بدون عنوان'}</li>
                  ))}
                  {c.tasks.length > 5 && <li className="muted">+{c.tasks.length - 5} أخرى</li>}
                </ul>
              )}
            </div>
          ))}
          <a className="link" href="#/tasks">فتح المهام</a>
        </section>

        <section className="card">
          <h3>ملخص الأسبوع</h3>
          {cards.map((c) => (
            <div key={c.p.id} className="mini-block">
              <div className="row between"><b>{c.p.display_name}</b><span>{hours(c.wk)} ساعة</span></div>
              <div className="bar" style={{ '--accent': colorOf(c.p.slug) }}><div style={{ width: `${(c.wk / maxWk) * 100}%` }} /></div>
            </div>
          ))}
          <a className="link" href="#/stats">كل الإحصائيات</a>
        </section>
      </div>

      <section className="card">
        <div className="row between"><h3>آخر الإشعارات</h3><a className="link" href="#/notifications">عرض الكل</a></div>
        {notifs.length === 0 ? <Empty>لا توجد إشعارات بعد.</Empty> : (
          <ul className="mini-list">
            {notifs.slice(0, 3).map((n) => (
              <li key={n.id}>{!n.read && <i className="dot" />}{n.message} <span className="muted">{fmtRel(n.created_at)}</span></li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  )
}

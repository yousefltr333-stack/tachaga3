import { useState } from 'react'
import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { useLive, useNow, useOnline, useSessions, q } from '../hooks'
import { dayKey, fmtClock, fmtDur, fmtTime, sessionSeconds, userSummary, colorOf } from '../lib'
import { Loading, ErrorBox, StatusChip, Icon, Page } from '../ui'

export default function Live() {
  const { profiles, me, toast } = useCtx()
  const now = useNow()
  const online = useOnline()
  const { data: sessions, error, reload } = useSessions()
  const today = dayKey(now)
  const myTasks = useLive(['tasks'], () => q(supabase.from('tasks').select('subject').eq('user_id', me.id).eq('task_date', today)), [today])
  const [subject, setSubject] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)

  if (error) return <ErrorBox msg={error} />
  if (!sessions) return <Loading />

  const act = async (fn, args) => {
    setBusy(true)
    try { await q(supabase.rpc(fn, args)); await reload(); if (fn === 'finish_study') { setSubject(''); setDetails('') } }
    catch (e) { toast(e.message); reload() }
    finally { setBusy(false) }
  }
  const subjects = [...new Set((myTasks.data || []).map((t) => t.subject).filter(Boolean))]

  return (
    <Page title="المذاكرة المباشرة" sub="الوقت محسوب على الخادم، ويستمر حتى لو أغلقت الصفحة أو انتقلت لجهاز آخر.">
      {!online && <div className="note bad">لا يوجد اتصال بالإنترنت. المؤقت يواصل العدّ من وقت البداية المحفوظ، والأزرار ستعمل عند عودة الاتصال.</div>}
      <div className="grid2">
        {profiles.map((p) => {
          const s = userSummary(sessions, p.id, now)
          const mine = p.id === me.id
          const o = s.open
          return (
            <section key={p.id} className="card live" style={{ '--accent': colorOf(p.slug) }}>
              <div className="person-top"><h2>{p.display_name}{mine && <small className="tag">أنت</small>}</h2><StatusChip status={s.status} /></div>
              <div className={`clock ${o?.status === 'studying' ? 'run' : ''}`}>{fmtClock(o ? sessionSeconds(o, now) : 0)}</div>
              {o ? (
                <dl className="kv">
                  <div><dt>بدأ في</dt><dd>{fmtTime(o.started_at)}</dd></div>
                  <div><dt>المادة</dt><dd>{o.subject || 'غير محددة'}</dd></div>
                  {o.status === 'break' && <div><dt>مدة الاستراحة</dt><dd>{fmtClock((now - new Date(o.break_started_at).getTime()) / 1000)}</dd></div>}
                </dl>
              ) : (
                <p className="muted">{s.status === 'finished' ? `أنهى اليوم ${s.todayCount} جلسة بمجموع ${fmtDur(s.todaySec)}` : 'لم يبدأ المذاكرة اليوم.'}</p>
              )}

              {mine && !o && (
                <div className="form">
                  <label>المادة<input list="subs" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="ماذا ستذاكر؟" />
                    <datalist id="subs">{subjects.map((x) => <option key={x} value={x} />)}</datalist></label>
                  <label>تفاصيل الجلسة (اختياري)<input value={details} onChange={(e) => setDetails(e.target.value)} /></label>
                  <button className="btn primary big" disabled={busy || !online} onClick={() => act('start_study', { p_subject: subject, p_details: details })}>
                    <Icon name="play" size={18} />ابدأ المذاكرة
                  </button>
                </div>
              )}
              {mine && o && (
                <div className="row">
                  {o.status === 'studying'
                    ? <button className="btn" disabled={busy || !online} onClick={() => act('pause_study')}><Icon name="pause" size={18} />استراحة</button>
                    : <button className="btn primary" disabled={busy || !online} onClick={() => act('resume_study')}><Icon name="play" size={18} />استكمال المذاكرة</button>}
                  <button className="btn danger" disabled={busy || !online} onClick={() => act('finish_study')}><Icon name="stop" size={18} />إنهاء المذاكرة</button>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </Page>
  )
}

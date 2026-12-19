import { useState } from 'react'
import { useCtx } from '../ctx'
import { useNow, useSessions } from '../hooks'
import { dayKey, fmtDate, fmtDur, fmtTime, sessionSeconds } from '../lib'
import { Loading, ErrorBox, Empty, Page } from '../ui'

export default function History() {
  const { profiles } = useCtx()
  const now = useNow()
  const { data, error } = useSessions()
  const [who, setWho] = useState('all')
  if (error) return <ErrorBox msg={error} />
  if (!data) return <Loading />

  const name = (id) => profiles.find((p) => p.id === id)?.display_name || ''
  const list = data.filter((s) => who === 'all' || s.user_id === who)
  const groups = []
  list.forEach((s) => {
    const k = dayKey(s.started_at)
    const g = groups[groups.length - 1]
    if (g && g.k === k) g.items.push(s); else groups.push({ k, items: [s] })
  })

  return (
    <Page title="سجل المذاكرة" sub="للعرض فقط — لا يمكن تعديل سجل الطرف الآخر ولا سجلك."
      actions={
        <select value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="all">الجميع</option>
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
        </select>
      }>
      {groups.length === 0 && <Empty>لا توجد جلسات مذاكرة مسجلة بعد.</Empty>}
      {groups.map((g) => (
        <section key={g.k} className="card">
          <div className="row between">
            <h3>{fmtDate(g.k + 'T12:00:00')}</h3>
            <span className="muted">{fmtDur(g.items.reduce((a, s) => a + sessionSeconds(s, now), 0))}</span>
          </div>
          <ul className="history">
            {g.items.map((s) => (
              <li key={s.id}>
                <div className="row between">
                  <b>{name(s.user_id)}</b>
                  <span>{s.status === 'finished' ? fmtDur(s.duration_seconds) : 'جارية الآن'}</span>
                </div>
                <div className="muted">{fmtTime(s.started_at)} — {s.ended_at ? fmtTime(s.ended_at) : '...'}{s.subject && ` · ${s.subject}`}</div>
                {s.details && <small>{s.details}</small>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  )
}

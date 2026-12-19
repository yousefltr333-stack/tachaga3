import { useState } from 'react'
import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { useLive, useNow, q } from '../hooks'
import { dayKey, fmtDate, hourLabel } from '../lib'
import { Loading, ErrorBox, Empty, Icon, Modal, Page } from '../ui'

export default function Tasks() {
  const { profiles, me, toast } = useCtx()
  const now = useNow()
  const [date, setDate] = useState(() => dayKey(Date.now()))
  const [editing, setEditing] = useState(null)
  const { data, error, reload } = useLive(
    ['tasks'],
    () => q(supabase.from('tasks').select('*').eq('task_date', date).order('position')),
    [date]
  )
  if (error) return <ErrorBox msg={error} />
  if (!data) return <Loading />

  const shift = (n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); setDate(dayKey(d)) }
  const mineList = data.filter((t) => t.user_id === me.id)
  const nextPos = () => Math.max(0, ...mineList.map((t) => t.position)) + 1

  const run = async (fn) => { try { await fn(); await reload() } catch (e) { toast(e.message) } }
  const addHour = () => run(async () => {
    const row = await q(supabase.from('tasks').insert({ user_id: me.id, task_date: date, position: nextPos() }).select().single())
    setEditing(row)
  })
  const seed = () => run(async () => {
    const rows = Array.from({ length: 7 }, (_, i) => ({ user_id: me.id, task_date: date, position: i + 1 }))
    await q(supabase.from('tasks').insert(rows))
  })
  const toggle = (t) => run(() => q(supabase.from('tasks').update({ done: !t.done, done_at: t.done ? null : new Date().toISOString() }).eq('id', t.id)))
  const remove = (t) => {
    if (!confirm('حذف هذه المهمة؟')) return
    run(() => q(supabase.from('tasks').delete().eq('id', t.id)))
  }

  return (
    <Page title="المهام" sub={fmtDate(date + 'T12:00:00')}
      actions={<div className="row">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="اليوم السابق">›</button>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className="icon-btn" onClick={() => shift(1)} aria-label="اليوم التالي">‹</button>
        {date !== dayKey(now) && <button className="btn" onClick={() => setDate(dayKey(now))}>اليوم</button>}
      </div>}>
      <div className="grid2">
        {profiles.map((p) => {
          const list = data.filter((t) => t.user_id === p.id)
          const mine = p.id === me.id
          return (
            <section key={p.id} className="card">
              <div className="row between">
                <h2>{p.display_name}{mine && <small className="tag">أنت</small>}</h2>
                <span className="muted">{list.filter((t) => t.done).length} من {list.length}</span>
              </div>
              {list.length === 0 && (
                <Empty>
                  {mine ? <>لا توجد ساعات في هذا اليوم.<br /><button className="btn" onClick={seed}>إنشاء جدول من 7 ساعات</button></> : 'لم يضف جدولًا لهذا اليوم بعد.'}
                </Empty>
              )}
              <ul className="tasks">
                {list.map((t, i) => (
                  <li key={t.id} className={t.done ? 'done' : ''}>
                    <button className={`check ${t.done ? 'on' : ''}`} disabled={!mine} onClick={() => toggle(t)} aria-label="إكمال المهمة">
                      {t.done && <Icon name="check" size={16} />}
                    </button>
                    <div className="task-body" onClick={() => mine && setEditing(t)}>
                      <b>{hourLabel(i)}</b>
                      <span>{[t.subject, t.lesson].filter(Boolean).join(' — ') || (mine ? 'اضغط لإضافة التفاصيل' : 'بدون تفاصيل')}</span>
                      {t.details && <small>{t.details}</small>}
                      {(t.start_time || t.end_time) && <small className="muted">{t.start_time?.slice(0, 5) || '--'} إلى {t.end_time?.slice(0, 5) || '--'}</small>}
                    </div>
                    {mine && (
                      <div className="row">
                        <button className="icon-btn" onClick={() => setEditing(t)} aria-label="تعديل"><Icon name="edit" size={18} /></button>
                        {!t.done && <button className="icon-btn" onClick={() => remove(t)} aria-label="حذف"><Icon name="trash" size={18} /></button>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {mine && <button className="btn primary" onClick={addHour}><Icon name="plus" size={18} />إضافة ساعة</button>}
            </section>
          )
        })}
      </div>
      {editing && <TaskForm task={editing} onClose={() => { setEditing(null); reload() }} />}
    </Page>
  )
}

function TaskForm({ task, onClose }) {
  const { toast } = useCtx()
  const [f, setF] = useState({
    subject: task.subject, lesson: task.lesson, details: task.details,
    start_time: task.start_time || '', end_time: task.end_time || '',
  })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    try {
      await q(supabase.from('tasks').update({ ...f, start_time: f.start_time || null, end_time: f.end_time || null }).eq('id', task.id))
      onClose()
    } catch (err) { toast(err.message); setBusy(false) }
  }
  return (
    <Modal title="تفاصيل المهمة" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <label>المادة<input value={f.subject} onChange={set('subject')} placeholder="مثال: فيزياء" /></label>
        <label>اسم الدرس<input value={f.lesson} onChange={set('lesson')} /></label>
        <label>تفاصيل المهمة<textarea rows={3} value={f.details} onChange={set('details')} /></label>
        <div className="grid2 tight">
          <label>وقت البداية<input type="time" value={f.start_time} onChange={set('start_time')} /></label>
          <label>وقت النهاية<input type="time" value={f.end_time} onChange={set('end_time')} /></label>
        </div>
        <div className="row"><button className="btn primary" disabled={busy}>حفظ</button><button type="button" className="btn" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  )
}

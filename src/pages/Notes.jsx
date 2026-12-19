import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { useLive, q } from '../hooks'
import { fmtShort } from '../lib'
import { Loading, ErrorBox, Empty, Icon, Modal, Page } from '../ui'

export default function Notes() {
  const { me, profiles, toast } = useCtx()
  const [tab, setTab] = useState('shared')
  const [openId, setOpenId] = useState(null)
  const { data, error, reload } = useLive(['notes'], () =>
    q(supabase.from('notes').select('*').order('pinned', { ascending: false }).order('updated_at', { ascending: false })))
  if (error) return <ErrorBox msg={error} />
  if (!data) return <Loading />

  const shared = tab === 'shared'
  const list = data.filter((n) => (shared ? n.is_shared : !n.is_shared && n.owner_id === me.id))
  const open = data.find((n) => n.id === openId)
  const add = async () => {
    try {
      const row = await q(supabase.from('notes').insert({ owner_id: me.id, is_shared: shared }).select().single())
      await reload(); setOpenId(row.id)
    } catch (e) { toast(e.message) }
  }
  const owner = (n) => profiles.find((p) => p.id === n.owner_id)?.display_name

  return (
    <Page title="النوت"
      actions={<button className="btn primary" onClick={add}><Icon name="plus" size={18} />نوت جديدة</button>}>
      <div className="tabs">
        <button className={shared ? 'on' : ''} onClick={() => setTab('shared')}>مشتركة</button>
        <button className={!shared ? 'on' : ''} onClick={() => setTab('private')}>خاصة بي</button>
      </div>
      {!shared && <p className="muted">النوت الخاصة لا تظهر للطرف الآخر.</p>}
      {list.length === 0 && <Empty>{shared ? 'لا توجد نوت مشتركة بعد.' : 'لا توجد نوت خاصة بعد.'}</Empty>}
      <div className="notes-grid">
        {list.map((n) => (
          <article key={n.id} className="card note" onClick={() => setOpenId(n.id)}>
            <div className="row between"><b>{n.title || 'بدون عنوان'}</b>{n.pinned && <Icon name="pin" size={16} />}</div>
            <p>{n.body.slice(0, 140) || 'نوت فارغة'}</p>
            <small className="muted">{shared && `${owner(n)} · `}{fmtShort(n.created_at)}</small>
          </article>
        ))}
      </div>
      {open && <Editor key={open.id} note={open} onClose={() => { setOpenId(null); reload() }} />}
    </Page>
  )
}

function Editor({ note, onClose }) {
  const { toast } = useCtx()
  const [title, setTitle] = useState(note.title)
  const [body, setBody] = useState(note.body)
  const [pinned, setPinned] = useState(note.pinned)
  const [state, setState] = useState('saved')
  const dirty = useRef(false)
  const latest = useRef({ title, body })
  latest.current = { title, body }

  const save = useCallback(async () => {
    if (!dirty.current) return
    dirty.current = false
    setState('saving')
    const { error } = await supabase.from('notes').update(latest.current).eq('id', note.id)
    if (error) { dirty.current = true; setState('error') } else setState('saved')
  }, [note.id])

  useEffect(() => {
    if (!dirty.current) return
    setState('dirty')
    const t = setTimeout(save, 700)
    return () => clearTimeout(t)
  }, [title, body, save])
  useEffect(() => () => { save() }, [save])

  const togglePin = async () => {
    const { error } = await supabase.from('notes').update({ pinned: !pinned }).eq('id', note.id)
    if (error) toast(error.message); else setPinned(!pinned)
  }
  const remove = async () => {
    if (!confirm('حذف هذه النوت نهائيًا؟')) return
    dirty.current = false
    const { error } = await supabase.from('notes').delete().eq('id', note.id)
    if (error) toast(error.message); else onClose()
  }
  const label = { saved: 'تم الحفظ', saving: 'جارٍ الحفظ…', dirty: 'تعديلات غير محفوظة', error: 'تعذر الحفظ، سنعيد المحاولة' }[state]

  return (
    <Modal title={note.is_shared ? 'نوت مشتركة' : 'نوت خاصة'} onClose={onClose}>
      <div className="form">
        <input className="title-input" placeholder="العنوان" value={title} onChange={(e) => { dirty.current = true; setTitle(e.target.value) }} />
        <textarea rows={10} placeholder="اكتب هنا…" value={body} onChange={(e) => { dirty.current = true; setBody(e.target.value) }} />
        <div className="row between">
          <span className={`muted save-${state}`}>{label}</span>
          <div className="row">
            <button className="icon-btn" onClick={togglePin} title="تثبيت"><Icon name="pin" size={18} />{pinned ? 'إلغاء التثبيت' : 'تثبيت'}</button>
            <button className="icon-btn" onClick={remove} title="حذف"><Icon name="trash" size={18} />حذف</button>
          </div>
        </div>
        <small className="muted">أُضيفت في {fmtShort(note.created_at)}</small>
      </div>
    </Modal>
  )
}

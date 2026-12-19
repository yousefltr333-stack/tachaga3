import { useState } from 'react'
import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { useLive, useNow, q } from '../hooks'
import { dayKey, pickQuote } from '../lib'
import { Loading, ErrorBox, Empty, Icon, Modal, Page } from '../ui'

export default function Quotes() {
  const { me, toast } = useCtx()
  const now = useNow()
  const today = dayKey(now)
  const [text, setText] = useState('')
  const [author, setAuthor] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [editing, setEditing] = useState(null)
  const { data, error, reload } = useLive(['quotes', 'quote_favorites', 'workspace'], async () => ({
    quotes: await q(supabase.from('quotes').select('*').order('created_at', { ascending: false })),
    favs: await q(supabase.from('quote_favorites').select('quote_id')),
    ws: await q(supabase.from('workspace').select('*').eq('id', 1).single()),
  }))
  if (error) return <ErrorBox msg={error} />
  if (!data) return <Loading />

  const run = async (fn) => { try { await fn(); await reload() } catch (e) { toast(e.message) } }
  const favSet = new Set(data.favs.map((f) => f.quote_id))
  const current = pickQuote(data.quotes, data.ws, today)
  const list = data.quotes.filter((x) => !onlyFav || favSet.has(x.id))

  const add = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    run(async () => { await q(supabase.from('quotes').insert({ text: text.trim(), author: author.trim() })); setText(''); setAuthor('') })
  }
  const fav = (x) => run(() => favSet.has(x.id)
    ? q(supabase.from('quote_favorites').delete().eq('quote_id', x.id).eq('user_id', me.id))
    : q(supabase.from('quote_favorites').insert({ quote_id: x.id, user_id: me.id })))
  const setToday = (x) => run(() => q(supabase.from('workspace').update({ quote_of_day_id: x.id, quote_of_day_date: today }).eq('id', 1)))
  const remove = (x) => { if (confirm('حذف هذا الاقتباس؟')) run(() => q(supabase.from('quotes').delete().eq('id', x.id))) }

  return (
    <Page title="الاقتباسات" sub="مساحة مشتركة: يضيف يوسف وجليل ويعدّلان ويحذفان.">
      {current && <section className="card quote"><p>«{current.text}»</p>{current.author && <span>{current.author}</span>}<small className="muted">اقتباس اليوم</small></section>}
      <form className="card form" onSubmit={add}>
        <label>اقتباس جديد<textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب الاقتباس" /></label>
        <label>القائل (اختياري)<input value={author} onChange={(e) => setAuthor(e.target.value)} /></label>
        <button className="btn primary" disabled={!text.trim()}><Icon name="plus" size={18} />إضافة الاقتباس</button>
      </form>
      <div className="tabs">
        <button className={!onlyFav ? 'on' : ''} onClick={() => setOnlyFav(false)}>الكل</button>
        <button className={onlyFav ? 'on' : ''} onClick={() => setOnlyFav(true)}>المفضلة</button>
      </div>
      {list.length === 0 && <Empty>{onlyFav ? 'لم تضف اقتباسات للمفضلة بعد.' : 'لا توجد اقتباسات بعد.'}</Empty>}
      <ul className="quote-list">
        {list.map((x) => (
          <li key={x.id} className="card">
            <p>«{x.text}»</p>
            {x.author && <span className="muted">{x.author}</span>}
            <div className="row">
              <button className={`icon-btn ${favSet.has(x.id) ? 'gold' : ''}`} onClick={() => fav(x)}><Icon name="star" size={18} />{favSet.has(x.id) ? 'في المفضلة' : 'مفضلة'}</button>
              <button className="icon-btn" onClick={() => setToday(x)}>اجعله اقتباس اليوم</button>
              <button className="icon-btn" onClick={() => setEditing(x)}><Icon name="edit" size={18} />تعديل</button>
              <button className="icon-btn" onClick={() => remove(x)}><Icon name="trash" size={18} />حذف</button>
            </div>
          </li>
        ))}
      </ul>
      {editing && <EditQuote quote={editing} onClose={() => { setEditing(null); reload() }} />}
    </Page>
  )
}

function EditQuote({ quote, onClose }) {
  const { toast } = useCtx()
  const [text, setText] = useState(quote.text)
  const [author, setAuthor] = useState(quote.author)
  const save = async (e) => {
    e.preventDefault()
    try { await q(supabase.from('quotes').update({ text: text.trim(), author: author.trim() }).eq('id', quote.id)); onClose() }
    catch (err) { toast(err.message) }
  }
  return (
    <Modal title="تعديل الاقتباس" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <label>الاقتباس<textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <label>القائل<input value={author} onChange={(e) => setAuthor(e.target.value)} /></label>
        <div className="row"><button className="btn primary" disabled={!text.trim()}>حفظ</button><button type="button" className="btn" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  )
}

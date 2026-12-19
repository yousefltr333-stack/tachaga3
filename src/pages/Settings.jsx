import { useState } from 'react'
import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { Page } from '../ui'

const TOGGLES = [
  ['notify_study', 'بداية المذاكرة ونهايتها'],
  ['notify_tasks', 'إكمال المهام'],
  ['notify_quotes', 'الاقتباسات الجديدة'],
  ['notify_notes', 'النوت المشتركة'],
  ['notify_goal', 'تذكير بهدف اليوم'],
]

export default function Settings() {
  const { me, settings, reloadSettings, toast } = useCtx()
  const [pw, setPw] = useState('')
  const [goal, setGoal] = useState(settings.daily_goal_hours ?? 4)
  const supported = 'Notification' in window

  const patch = async (p) => {
    const { error } = await supabase.from('user_settings').update(p).eq('user_id', me.id)
    if (error) toast(error.message); else reloadSettings()
  }
  const enablePush = async () => {
    if (!supported) return toast('هذا المتصفح لا يدعم إشعارات المتصفح')
    const perm = await Notification.requestPermission()
    if (perm === 'granted') patch({ browser_push: true })
    else toast('لم يتم منح إذن الإشعارات من المتصفح')
  }
  const changePw = async (e) => {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) toast(error.message); else { toast('تم تغيير كلمة المرور', 'ok'); setPw('') }
  }

  return (
    <Page title="الإعدادات" sub={me.display_name}>
      <section className="card">
        <h3>أنواع الإشعارات</h3>
        {TOGGLES.map(([k, label]) => (
          <label key={k} className="switch">
            <span>{label}</span>
            <input type="checkbox" checked={!!settings[k]} onChange={(e) => patch({ [k]: e.target.checked })} />
          </label>
        ))}
        <label className="switch">
          <span>إشعارات المتصفح {!supported && <small className="muted">(غير مدعومة هنا)</small>}</span>
          <input type="checkbox" checked={!!settings.browser_push} disabled={!supported}
            onChange={(e) => (e.target.checked ? enablePush() : patch({ browser_push: false }))} />
        </label>
        <small className="muted">إشعارات المتصفح تظهر أثناء فتح التطبيق أو تشغيله في الخلفية. الإشعار والتطبيق مغلق تمامًا يحتاج خدمة Web Push منفصلة.</small>
      </section>
      <section className="card form">
        <h3>هدف المذاكرة اليومي</h3>
        <label>عدد الساعات
          <input type="number" min="0.5" max="16" step="0.5" value={goal} onChange={(e) => setGoal(e.target.value)} />
        </label>
        <button className="btn" onClick={() => patch({ daily_goal_hours: Number(goal) || 4 })}>حفظ الهدف</button>
      </section>
      <form className="card form" onSubmit={changePw}>
        <h3>تغيير كلمة المرور</h3>
        <label>كلمة المرور الجديدة<input type="password" minLength={6} required dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button className="btn">تغيير كلمة المرور</button>
      </form>
      <button className="btn danger" onClick={() => supabase.auth.signOut()}>تسجيل الخروج</button>
    </Page>
  )
}

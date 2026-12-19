import { useState } from 'react'
import { supabase } from '../supabase'

function mapError(m = '') {
  if (/Invalid login/i.test(m)) return 'البريد أو كلمة المرور غير صحيحة'
  if (/Email not confirmed/i.test(m)) return 'أكّد بريدك من الرسالة التي وصلتك ثم سجّل الدخول'
  if (/Database error saving new user|غير معتمد/i.test(m)) return 'هذا البريد غير معتمد لدخول مساحة العمل'
  if (/already registered/i.test(m)) return 'الحساب موجود بالفعل، سجّل الدخول'
  if (/at least 6/i.test(m)) return 'كلمة المرور يجب ألا تقل عن 6 أحرف'
  return m
}

export default function Login() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
        if (error) throw error
        if (!data.session) setMsg({ ok: true, text: 'تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.' })
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin })
        if (error) throw error
        setMsg({ ok: true, text: 'أرسلنا رابط استعادة كلمة المرور إلى بريدك.' })
      }
    } catch (err) {
      setMsg({ ok: false, text: mapError(err.message) })
    } finally { setBusy(false) }
  }

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand big"><b>العطار</b><i>×</i><b>جليل</b></div>
        <p className="tagline">مساحة واحدة، حسابان مستقلان، وهدف واحد: الإنجاز.</p>
        <label>البريد الإلكتروني
          <input type="email" required dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode !== 'forgot' && (
          <label>كلمة المرور
            <input type="password" required minLength={6} dir="ltr" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {msg && <div className={`note ${msg.ok ? 'ok' : 'bad'}`}>{msg.text}</div>}
        <button className="btn primary wide" disabled={busy}>
          {busy ? 'لحظة…' : mode === 'login' ? 'تسجيل الدخول' : mode === 'signup' ? 'إنشاء الحساب' : 'إرسال رابط الاستعادة'}
        </button>
        <div className="auth-links">
          {mode !== 'login' && <button type="button" onClick={() => { setMode('login'); setMsg(null) }}>لدي حساب بالفعل</button>}
          {mode === 'login' && <button type="button" onClick={() => { setMode('forgot'); setMsg(null) }}>نسيت كلمة المرور</button>}
          {mode === 'login' && <button type="button" onClick={() => { setMode('signup'); setMsg(null) }}>إنشاء الحساب لأول مرة</button>}
        </div>
        <small className="muted">الدخول متاح لحسابين معتمدين فقط.</small>
      </form>
    </div>
  )
}

export function ResetPassword({ onDone }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setMsg(mapError(error.message)); else onDone()
  }
  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <h2>كلمة مرور جديدة</h2>
        <label>كلمة المرور الجديدة
          <input type="password" required minLength={6} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {msg && <div className="note bad">{msg}</div>}
        <button className="btn primary wide" disabled={busy}>حفظ كلمة المرور</button>
      </form>
    </div>
  )
}

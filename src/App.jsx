import { useCallback, useEffect, useState } from 'react'
import { supabase, configured } from './supabase'
import { Ctx } from './ctx'
import { useLive, q } from './hooks'
import { Icon, Loading, ErrorBox } from './ui'
import { sortProfiles } from './lib'
import Login, { ResetPassword } from './pages/Login'
import Home from './pages/Home'
import Tasks from './pages/Tasks'
import Live from './pages/Live'
import History from './pages/History'
import Stats from './pages/Stats'
import Notes from './pages/Notes'
import Quotes from './pages/Quotes'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'

const NAV = [
  ['#/', 'الرئيسية', 'home', Home],
  ['#/tasks', 'المهام', 'tasks', Tasks],
  ['#/live', 'المذاكرة المباشرة', 'live', Live],
  ['#/history', 'السجل', 'history', History],
  ['#/stats', 'الإحصائيات', 'stats', Stats],
  ['#/notes', 'النوت', 'notes', Notes],
  ['#/quotes', 'الاقتباسات', 'quotes', Quotes],
  ['#/notifications', 'الإشعارات', 'bell', Notifications],
  ['#/settings', 'الإعدادات', 'settings', Settings],
]

function Setup() {
  return (
    <div className="fatal"><div className="fatal-card">
      <h1>التطبيق يحتاج إعداد الاتصال بقاعدة البيانات</h1>
      <p>لم يتم العثور على متغيري البيئة التاليين وقت الـ Build. أضفهما في Cloudflare ثم أعد النشر:</p>
      <pre dir="ltr">VITE_SUPABASE_URL{'\n'}VITE_SUPABASE_ANON_KEY</pre>
    </div></div>
  )
}

export default function App() {
  if (!configured) return <Setup />
  return <Gate />
}

function Gate() {
  const [session, setSession] = useState(undefined)
  const [recovery, setRecovery] = useState(false)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <Loading />
  if (recovery) return <ResetPassword onDone={() => setRecovery(false)} />
  if (!session) return <Login />
  return <Workspace session={session} />
}

function useHash() {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => {
    const f = () => setH(location.hash || '#/')
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return h
}

async function showBrowserNotification(n) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const opts = { body: n.message, icon: '/icon-192.png', tag: n.id, dir: 'rtl', lang: 'ar' }
  try {
    const reg = await navigator.serviceWorker?.ready
    if (reg) return reg.showNotification('العطار × جليل', opts)
  } catch { /* نكمل بالطريقة المباشرة */ }
  try { new Notification('العطار × جليل', opts) } catch { /* غير مدعوم */ }
}

function Workspace({ session }) {
  const uid = session.user.id
  const hash = useHash()
  const [offset, setOffset] = useState(0)
  const [toasts, setToasts] = useState([])

  const profiles = useLive(['profiles'], () => q(supabase.from('profiles').select('*')))
  const settings = useLive(['user_settings'], async () => (await q(supabase.from('user_settings').select('*').eq('user_id', uid).maybeSingle())) || {})
  const notifs = useLive(['notifications'], () => q(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100)))

  const toast = useCallback((msg, kind = 'error') => {
    const id = Math.random()
    setToasts((t) => [...t, { id, msg, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])

  // مزامنة الساعة مع الخادم
  useEffect(() => {
    const sync = async () => {
      try {
        const t0 = Date.now()
        const s = await q(supabase.rpc('server_now'))
        setOffset(new Date(s).getTime() - (t0 + Date.now()) / 2)
      } catch { /* نبقي القيمة السابقة */ }
    }
    sync()
    const vis = () => document.visibilityState === 'visible' && sync()
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('online', sync)
    const i = setInterval(sync, 5 * 60 * 1000)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', sync); clearInterval(i) }
  }, [])

  // إشعارات المتصفح عند وصول إشعار جديد
  const push = settings.data?.browser_push
  useEffect(() => {
    if (!push) return
    const ch = supabase.channel('push-' + uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` },
        (p) => showBrowserNotification(p.new))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [push, uid])

  if (profiles.error || settings.error) return <ErrorBox msg={profiles.error || settings.error} />
  if (!profiles.data || settings.data === null) return <Loading />

  const me = profiles.data.find((p) => p.id === uid)
  if (!me) {
    return (
      <div className="fatal"><div className="fatal-card">
        <h1>هذا الحساب غير معتمد</h1>
        <p>مساحة العطار × جليل خاصة بحسابين فقط. سجّل الخروج وادخل بالحساب المعتمد.</p>
        <button className="btn primary" onClick={() => supabase.auth.signOut()}>تسجيل الخروج</button>
      </div></div>
    )
  }

  const people = sortProfiles(profiles.data)
  const unread = (notifs.data || []).filter((n) => !n.read).length
  const ctx = {
    me, profiles: people, other: people.find((p) => p.id !== uid), session, offset, toast,
    settings: settings.data, reloadSettings: settings.reload,
    notifs: notifs.data || [], unread, reloadNotifs: notifs.reload,
  }
  const route = NAV.find(([h]) => (h === '#/' ? hash === '#/' || hash === '#' || hash === '' : hash.startsWith(h))) || NAV[0]
  const Page = route[3]

  return (
    <Ctx.Provider value={ctx}>
      <div className="shell">
        <aside className="side">
          <div className="brand"><b>العطار</b><i>×</i><b>جليل</b></div>
          <nav>
            {NAV.map(([h, label, icon]) => (
              <a key={h} href={h} className={route[0] === h ? 'on' : ''}>
                <Icon name={icon} />
                <span>{label}</span>
                {h === '#/notifications' && unread > 0 && <em className="badge">{unread > 9 ? '9+' : unread}</em>}
              </a>
            ))}
          </nav>
          <div className="me">
            <span>{me.display_name}</span>
            <button className="icon-btn" title="تسجيل الخروج" onClick={() => supabase.auth.signOut()}><Icon name="logout" size={18} /></button>
          </div>
        </aside>
        <main className="main"><Page key={route[0]} /></main>
        <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}</div>
      </div>
    </Ctx.Provider>
  )
}

import { supabase } from '../supabase'
import { useCtx } from '../ctx'
import { fmtRel } from '../lib'
import { Empty, Page } from '../ui'

export default function Notifications() {
  const { notifs, unread, reloadNotifs, me, toast } = useCtx()

  const open = async (n) => {
    if (!n.read) {
      const { error } = await supabase.from('notifications').update({ read: true }).eq('id', n.id)
      if (error) toast(error.message); else reloadNotifs()
    }
    if (n.link) location.hash = n.link
  }
  const readAll = async () => {
    const { error } = await supabase.from('notifications').update({ read: true }).eq('user_id', me.id).eq('read', false)
    if (error) toast(error.message); else reloadNotifs()
  }

  return (
    <Page title="الإشعارات" sub={unread ? `${unread} غير مقروء` : 'لا توجد إشعارات غير مقروءة'}
      actions={unread > 0 && <button className="btn" onClick={readAll}>تحديد الكل كمقروء</button>}>
      {notifs.length === 0 && <Empty>ستظهر هنا بداية المذاكرة وإكمال المهام والإضافات المشتركة.</Empty>}
      <ul className="notif-list">
        {notifs.map((n) => (
          <li key={n.id} className={n.read ? '' : 'unread'}>
            <button onClick={() => open(n)}>
              {!n.read && <i className="dot" />}
              <span>{n.message}</span>
              <small className="muted">{fmtRel(n.created_at)}</small>
            </button>
          </li>
        ))}
      </ul>
    </Page>
  )
}

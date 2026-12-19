import { STATUS } from './lib'

const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  live: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  history: 'M3 12a9 9 0 109-9M3 4v5h5M12 8v4l3 2',
  stats: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  notes: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  quotes: 'M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6',
  bell: 'M6 17V11a6 6 0 1112 0v6l2 2H4zM10 21h4',
  settings: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12l5 5 9-10',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h9',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M6 6h12v12H6z',
}

export function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

export const Loading = ({ text = 'جارٍ التحميل…' }) => (
  <div className="loading"><span className="spin" />{text}</div>
)

export const ErrorBox = ({ msg }) => (
  <div className="errbox">
    <b>تعذر تحميل البيانات</b>
    <p dir="auto">{msg}</p>
    <button className="btn" onClick={() => location.reload()}>إعادة المحاولة</button>
  </div>
)

export const Empty = ({ children }) => <div className="empty">{children}</div>

export function StatusChip({ status }) {
  return <span className={`chip chip-${status}`}><i />{STATUS[status]}</span>
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="إغلاق">×</button></div>
        {children}
      </div>
    </div>
  )
}

export function Page({ title, sub, actions, children }) {
  return (
    <div className="page">
      <header className="page-head">
        <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
        {actions && <div className="page-actions">{actions}</div>}
      </header>
      {children}
    </div>
  )
}

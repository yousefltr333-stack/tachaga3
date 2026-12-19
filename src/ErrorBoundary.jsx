import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('UI error:', error, info) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="fatal">
        <div className="fatal-card">
          <h1>حدث خطأ غير متوقع</h1>
          <p>توقفت الواجهة بسبب خطأ برمجي. بياناتك محفوظة في قاعدة البيانات ولم تتأثر.</p>
          <pre dir="ltr">{String(this.state.error?.message || this.state.error)}</pre>
          <div className="row">
            <button className="btn primary" onClick={() => location.reload()}>إعادة تحميل الصفحة</button>
            <button className="btn" onClick={() => { location.hash = '#/'; this.setState({ error: null }) }}>العودة للرئيسية</button>
          </div>
        </div>
      </div>
    )
  }
}

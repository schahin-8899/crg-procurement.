import { useState } from 'react'
import { MARKETS, CONCEPTS, CATEGORIES, CORP_PIN_DEFAULT, MKT_PIN_DEFAULT } from '../lib/constants'
import { getPin } from '../lib/storage'
import './Login.css'

export default function Login({ onLogin }) {
  const [market,   setMarket]   = useState(null)
  const [concept,  setConcept]  = useState(null)
  const [category, setCategory] = useState(null)
  const [pin,      setPin]      = useState('')
  const [err,      setErr]      = useState('')

  const isCorp = market === '__corp'

  async function handleLogin() {
    if (!market)              { setErr('Select a market or role.');  return }
    if (!isCorp && !concept)  { setErr('Select a concept.');         return }
    if (!isCorp && !category) { setErr('Select a category.');        return }
    if (!pin)                 { setErr('Enter your PIN.');           return }
    setErr('')

    if (isCorp) {
      const stored  = await getPin('corporate')
      const correct = stored ?? CORP_PIN_DEFAULT
      if (pin !== correct) { setErr('Incorrect corporate PIN.'); return }
      onLogin({ isCorp: true })
    } else {
      const stored  = await getPin(`${market}:${concept}`)
      const correct = stored ?? MKT_PIN_DEFAULT
      if (pin !== correct) { setErr('Incorrect PIN.'); return }
      onLogin({ isCorp: false, market, concept, category })
    }
  }

  const step = isCorp ? '2' : '4'

  return (
    <div className="login-bg">
      <div className="login-card">
        <div className="login-brand">
          <div className="login-logo"><span>CRG</span></div>
          <h1>CRG Procurement</h1>
          <p>Vendor price comparison · multi-market</p>
        </div>

        <div className="login-section-label">1 — Role / Market</div>
        <div className="login-grid">
          <button
            className={`sel-btn corp-btn${market === '__corp' ? ' active' : ''}`}
            onClick={() => { setMarket('__corp'); setCategory(null); setErr('') }}
          >
            <i className="ti ti-building" aria-hidden="true" />
            <div>
              <div className="sel-t1">Corporate Admin</div>
              <div className="sel-t2">Manage all markets &amp; push prices</div>
            </div>
          </button>
          {MARKETS.map(m => (
            <button key={m} className={`sel-btn${market === m ? ' active' : ''}`}
              onClick={() => { setMarket(m); setErr('') }}>
              <div className="sel-t1">{m}</div>
            </button>
          ))}
        </div>

        {!isCorp && (
          <>
            <div className="login-section-label">2 — Concept</div>
            <div className="login-grid">
              {CONCEPTS.map(c => (
                <button key={c.id} className={`sel-btn${concept === c.id ? ' active' : ''}`}
                  onClick={() => { setConcept(c.id); setErr('') }}>
                  <span className="concept-dot" style={{ background: c.color }} />
                  <div className="sel-t1">{c.name}</div>
                </button>
              ))}
            </div>

            <div className="login-section-label">3 — Category</div>
            <div className="login-grid">
              {CATEGORIES.map(cat => (
                <button key={cat.id}
                  className={`sel-btn cat-btn${category === cat.id ? ' active' : ''}`}
                  onClick={() => { setCategory(cat.id); setErr('') }}
                  style={category === cat.id ? { borderColor: cat.color, background: cat.bg } : {}}>
                  <i className={`ti ${cat.icon}`} aria-hidden="true"
                    style={{ fontSize: 16, color: category === cat.id ? cat.color : 'var(--text2)' }} />
                  <div className="sel-t1" style={category === cat.id ? { color: cat.text } : {}}>
                    {cat.name}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="login-section-label">{step} — PIN</div>
        <input
          type="password"
          value={pin}
          onChange={e => { setPin(e.target.value); setErr('') }}
          onKeyDown={e => e.key === 'Enter' && handleLogin()}
          placeholder="Enter PIN"
          maxLength={6}
          className="pin-input"
        />
        {err && <p className="login-err">{err}</p>}
        <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
          onClick={handleLogin}>
          <i className="ti ti-arrow-right" aria-hidden="true" /> Enter
        </button>
        <p className="login-hint">Default PINs: Corporate <strong>9999</strong> · Markets <strong>1234</strong></p>
      </div>
    </div>
  )
}

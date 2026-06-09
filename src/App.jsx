import { useState, useEffect } from 'react'
import Login from './components/Login'
import CorpApp from './components/CorpApp'
import MarketApp from './components/MarketApp'
import './App.css'

const API_KEY_STORAGE = 'crg_api_key'

export default function App() {
  const [session,  setSession]  = useState(null)
  const [apiKey,   setApiKey]   = useState(() => localStorage.getItem(API_KEY_STORAGE) || '')
  const [showKey,  setShowKey]  = useState(false)

  useEffect(() => {
    if (apiKey) {
      localStorage.setItem(API_KEY_STORAGE, apiKey)
      window.__CRG_API_KEY__ = apiKey
    }
  }, [apiKey])

  useEffect(() => {
    const k = localStorage.getItem(API_KEY_STORAGE)
    if (k) window.__CRG_API_KEY__ = k
  }, [])

  return (
    <>
      {!session && <Login onLogin={setSession} />}
      {session?.isCorp  && <CorpApp onLogout={() => setSession(null)} onShowKey={() => setShowKey(true)} />}
      {session && !session.isCorp && <MarketApp session={session} onLogout={() => setSession(null)} />}

      {showKey && (
        <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:100 }}>
          <div style={{ background:'var(--bg)',border:'0.5px solid var(--border)',borderRadius:'var(--radius-lg)',padding:'1.5rem',width:'100%',maxWidth:380 }}>
            <p style={{ fontSize:15,fontWeight:500,marginBottom:12 }}>Anthropic API key</p>
            <p style={{ fontSize:13,color:'var(--text2)',marginBottom:12 }}>
              Required for AI price parsing. Stored only in this browser.{' '}
              <a href="https://console.anthropic.com" target="_blank" rel="noreferrer" style={{ color:'var(--blue-text)' }}>Get one here</a>.
            </p>
            <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)}
              placeholder="sk-ant-…" style={{ marginBottom:12 }} />
            <div style={{ display:'flex',gap:8,justifyContent:'flex-end' }}>
              <button className="btn" onClick={() => setShowKey(false)}>Close</button>
              <button className="btn primary" onClick={() => setShowKey(false)}>
                <i className="ti ti-check" aria-hidden="true" /> Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

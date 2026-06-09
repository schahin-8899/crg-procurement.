import { useState, useEffect } from 'react'
import { MARKETS, CONCEPTS, CATEGORIES } from '../lib/constants'
import { getMktData, getHistory, getPin, setPin, clearMktCategory, clearMktAll, clearVendor, renameVendor } from '../lib/storage'

export function CorpOverview() {
  const [data,     setData]     = useState({})
  const [loading,  setLoading]  = useState(true)
  const [confirm,  setConfirm]  = useState(null)
  const [clearing, setClearing] = useState(false)
  const [editing,  setEditing]  = useState({}) // {market_cat_vendor: newName}

  async function load() {
    setLoading(true)
    const result = {}
    for (const mkt of MARKETS) {
      result[mkt] = {}
      for (const cat of CATEGORIES) {
        result[mkt][cat.id] = await getMktData(mkt, cat.id)
      }
    }
    setData(result)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleClear() {
    if (!confirm) return
    setClearing(true)
    if (confirm.vendor) {
      await clearVendor(confirm.market, confirm.category, confirm.vendor)
    } else if (confirm.category) {
      await clearMktCategory(confirm.market, confirm.category)
    } else {
      await clearMktAll(confirm.market)
    }
    setConfirm(null)
    setClearing(false)
    await load()
  }

  function editKey(market, catId, vendor) {
    return `${market}__${catId}__${vendor}`
  }

  async function saveRename(market, catId, oldName) {
    const key     = editKey(market, catId, oldName)
    const newName = (editing[key] || '').trim()
    if (!newName || newName === oldName) { clearEdit(key); return }
    await renameVendor(market, catId, oldName, newName)
    clearEdit(key)
    await load()
  }

  function clearEdit(key) {
    setEditing(e => { const n = { ...e }; delete n[key]; return n })
  }

  if (loading) return <div className="empty-state"><i className="ti ti-loader spin" aria-hidden="true" />Loading…</div>

  return (
    <div>
      {confirm && (
        <div style={{ background:'var(--red-bg)',border:'0.5px solid #F09595',borderRadius:'var(--radius-lg)',padding:'1rem 1.25rem',marginBottom:'1rem',display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap' }}>
          <div>
            <p style={{ fontSize:13,fontWeight:500,color:'var(--red-text)',marginBottom:3 }}>
              <i className="ti ti-alert-triangle" aria-hidden="true" style={{ fontSize:14,verticalAlign:-2,marginRight:6 }} />
              Delete {confirm.label}?
            </p>
            <p style={{ fontSize:12,color:'var(--red-text)',opacity:.8 }}>All their prices will be removed. Cannot be undone.</p>
          </div>
          <div style={{ display:'flex',gap:7 }}>
            <button className="btn sm" onClick={() => setConfirm(null)} disabled={clearing}>Cancel</button>
            <button className="btn danger sm" onClick={handleClear} disabled={clearing}>
              {clearing
                ? <><i className="ti ti-loader spin" aria-hidden="true" /> Deleting…</>
                : <><i className="ti ti-trash" aria-hidden="true" /> Yes, delete</>}
            </button>
          </div>
        </div>
      )}

      {MARKETS.map(mkt => {
        const mktData      = data[mkt] || {}
        const totalVendors = CATEGORIES.reduce((sum, cat) =>
          sum + Object.keys((mktData[cat.id] || {}).vendors || {}).length, 0)

        return (
          <div key={mkt} className="overview-mkt">
            <div className="overview-mkt-title" style={{ justifyContent:'space-between' }}>
              <div style={{ display:'flex',alignItems:'center',gap:7 }}>
                <i className="ti ti-map-pin" aria-hidden="true" style={{ fontSize:14,color:'var(--text2)' }} />
                {mkt}
                <span className="badge gray">{totalVendors} vendors total</span>
              </div>
              {totalVendors > 0 && (
                <button className="btn danger sm"
                  onClick={() => setConfirm({ market:mkt, category:null, vendor:null, label:`all ${mkt} data` })}>
                  <i className="ti ti-trash" aria-hidden="true" /> Clear all
                </button>
              )}
            </div>

            {CATEGORIES.map(cat => {
              const d      = mktData[cat.id] || { vendors:{}, assignments:{} }
              const vnames = Object.keys(d.vendors || {})
              return (
                <div key={cat.id} style={{ marginBottom:14 }}>
                  <div style={{ display:'flex',alignItems:'center',gap:6,marginBottom:6,justifyContent:'space-between' }}>
                    <div style={{ display:'flex',alignItems:'center',gap:6 }}>
                      <i className={`ti ${cat.icon}`} aria-hidden="true" style={{ fontSize:13,color:cat.color }} />
                      <span style={{ fontSize:12,fontWeight:500,color:cat.text,background:cat.bg,padding:'2px 8px',borderRadius:99 }}>
                        {cat.name}
                      </span>
                      <span style={{ fontSize:11,color:'var(--text3)' }}>{vnames.length} vendors</span>
                    </div>
                    {vnames.length > 0 && (
                      <button className="btn danger sm" style={{ fontSize:11,padding:'3px 8px' }}
                        onClick={() => setConfirm({ market:mkt, category:cat.id, vendor:null, label:`all ${mkt} · ${cat.name} vendors` })}>
                        <i className="ti ti-trash" aria-hidden="true" /> Clear category
                      </button>
                    )}
                  </div>

                  {vnames.length === 0
                    ? <p style={{ fontSize:12,color:'var(--text3)',paddingLeft:20 }}>No vendors uploaded</p>
                    : vnames.map(v => {
                        const assigns  = (d.assignments || {})[v] || []
                        const items    = (d.vendors[v]   || []).length
                        const eKey     = editKey(mkt, cat.id, v)
                        const isEditing = eKey in editing

                        return (
                          <div key={v} className="vendor-row" style={{ marginLeft:8,alignItems:'center' }}>
                            <div style={{ flex:1,minWidth:0 }}>
                              {isEditing ? (
                                <div style={{ display:'flex',gap:6,alignItems:'center' }}>
                                  <input
                                    value={editing[eKey]}
                                    onChange={e => setEditing(ed => ({ ...ed, [eKey]: e.target.value }))}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter')  saveRename(mkt, cat.id, v)
                                      if (e.key === 'Escape') clearEdit(eKey)
                                    }}
                                    autoFocus
                                    style={{ fontSize:13,fontWeight:500,flex:1 }}
                                  />
                                  <button className="btn sm" onClick={() => saveRename(mkt, cat.id, v)}>
                                    <i className="ti ti-check" aria-hidden="true" />
                                  </button>
                                  <button className="btn sm" onClick={() => clearEdit(eKey)}>
                                    <i className="ti ti-x" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display:'flex',alignItems:'center',gap:6 }}>
                                  <span className="vendor-row-name">{v}</span>
                                  <button
                                    title="Rename vendor"
                                    onClick={() => setEditing(ed => ({ ...ed, [eKey]: v }))}
                                    style={{ background:'none',border:'none',padding:'2px 4px',cursor:'pointer',color:'var(--text3)',fontSize:13,lineHeight:1 }}>
                                    <i className="ti ti-pencil" aria-hidden="true" />
                                  </button>
                                </div>
                              )}
                              <div className="vendor-row-meta" style={{ marginTop:2 }}>{items} items</div>
                              <div style={{ display:'flex',flexWrap:'wrap',gap:4,marginTop:5 }}>
                                {assigns.map(cid => {
                                  const c = CONCEPTS.find(x => x.id === cid)
                                  return c ? (
                                    <span key={cid} style={{ display:'inline-flex',alignItems:'center',gap:3,padding:'2px 7px',borderRadius:99,fontSize:10,background:c.bg,color:c.text }}>
                                      {c.name}
                                    </span>
                                  ) : null
                                })}
                              </div>
                            </div>
                            <button
                              className="btn danger sm"
                              style={{ flexShrink:0 }}
                              onClick={() => setConfirm({ market:mkt, category:cat.id, vendor:v, label:`${v} from ${mkt} · ${cat.name}` })}>
                              <i className="ti ti-trash" aria-hidden="true" />
                            </button>
                          </div>
                        )
                      })
                  }
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

export function CorpHistory() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getHistory(80).then(e => { setEntries(e); setLoading(false) })
  }, [])

  if (loading) return <div className="empty-state"><i className="ti ti-loader spin" aria-hidden="true" />Loading…</div>
  if (!entries.length) return <div className="empty-state"><i className="ti ti-inbox" aria-hidden="true" />No updates published yet.</div>

  return (
    <div className="card" style={{ overflowX:'auto' }}>
      <table className="history-table">
        <thead>
          <tr><th>Date &amp; time</th><th>Vendor</th><th>Category</th><th>Market</th><th>Items</th><th>Week</th></tr>
        </thead>
        <tbody>
          {entries.map((e, i) => {
            const cat = CATEGORIES.find(c => c.id === e.category)
            return (
              <tr key={i}>
                <td style={{ color:'var(--text2)',fontSize:11 }}>
                  {new Date(e.ts).toLocaleString('en-US', { month:'short',day:'numeric',hour:'2-digit',minute:'2-digit' })}
                </td>
                <td>{e.vendor}</td>
                <td>
                  {cat ? (
                    <span style={{ display:'inline-flex',alignItems:'center',gap:4,padding:'2px 8px',borderRadius:99,fontSize:11,background:cat.bg,color:cat.text,fontWeight:500 }}>
                      <i className={`ti ${cat.icon}`} aria-hidden="true" style={{ fontSize:11 }} />{cat.name}
                    </span>
                  ) : (e.category || '—')}
                </td>
                <td><span className="badge gray">{e.market}</span></td>
                <td style={{ color:'var(--text2)' }}>{e.itemCount}</td>
                <td style={{ fontSize:11,color:'var(--text3)' }}>{e.week}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function CorpSettings() {
  const [corpPin, setCorpPin] = useState('')
  const [corpMsg, setCorpMsg] = useState(null)
  const [mktSel,  setMktSel]  = useState(MARKETS[0])
  const [cidSel,  setCidSel]  = useState(CONCEPTS[0].id)
  const [mktPin,  setMktPin]  = useState('')
  const [mktMsg,  setMktMsg]  = useState(null)

  async function saveCorpPin() {
    if (!/^\d{4,6}$/.test(corpPin)) { setCorpMsg({ ok:false, text:'Must be 4–6 digits.' }); return }
    await setPin('corporate', corpPin)
    setCorpPin('')
    setCorpMsg({ ok:true, text:'Corporate PIN updated.' })
  }

  async function saveMktPin() {
    if (!/^\d{4,6}$/.test(mktPin)) { setMktMsg({ ok:false, text:'Must be 4–6 digits.' }); return }
    await setPin(`${mktSel}:${cidSel}`, mktPin)
    setMktPin('')
    const c = CONCEPTS.find(x => x.id === cidSel)
    setMktMsg({ ok:true, text:`PIN updated for ${mktSel} — ${c.name}.` })
  }

  return (
    <div>
      <div className="card">
        <div className="card-title">
          <i className="ti ti-key" aria-hidden="true" style={{ fontSize:16 }} /> Corporate admin PIN
        </div>
        <div style={{ display:'flex',gap:8 }}>
          <input type="password" value={corpPin} onChange={e => setCorpPin(e.target.value)}
            placeholder="New PIN (4–6 digits)" maxLength={6} style={{ flex:1 }} />
          <button className="btn" onClick={saveCorpPin}><i className="ti ti-check" aria-hidden="true" /> Save</button>
        </div>
        {corpMsg && <p style={{ fontSize:12,marginTop:6,color:corpMsg.ok?'var(--green-text)':'var(--red-text)' }}>{corpMsg.text}</p>}
      </div>
      <div className="card">
        <div className="card-title">
          <i className="ti ti-key" aria-hidden="true" style={{ fontSize:16 }} /> Market manager PINs
        </div>
        <p style={{ fontSize:12,color:'var(--text2)',marginBottom:12 }}>
          One PIN per market + concept covers both Produce and Meat &amp; Seafood.
        </p>
        <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr auto',gap:8,alignItems:'center',marginBottom:8 }}>
          <select value={mktSel} onChange={e => setMktSel(e.target.value)}>
            {MARKETS.map(m => <option key={m}>{m}</option>)}
          </select>
          <select value={cidSel} onChange={e => setCidSel(e.target.value)}>
            {CONCEPTS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="password" value={mktPin} onChange={e => setMktPin(e.target.value)}
            placeholder="New PIN" maxLength={6} />
          <button className="btn" onClick={saveMktPin}><i className="ti ti-check" aria-hidden="true" /></button>
        </div>
        {mktMsg && <p style={{ fontSize:12,color:mktMsg.ok?'var(--green-text)':'var(--red-text)' }}>{mktMsg.text}</p>}
      </div>
    </div>
  )
}

export default CorpOverview

import { useState, useEffect } from 'react'
import { CONCEPTS, CATEGORIES } from '../lib/constants'
import { getMktData, setMktData, setPin } from '../lib/storage'
import { buildCompareItems, getWeekLabel, askAssistant } from '../lib/api'
import { getOrlandoSeed } from '../lib/seed'

export default function MarketApp({ session, onLogout }) {
  const [tab,  setTab]  = useState('compare')
  const [data, setData] = useState(null)

  const concept  = CONCEPTS.find(c => c.id === session.concept)
  const category = CATEGORIES.find(c => c.id === session.category)

  useEffect(() => {
    async function load() {
      let d = await getMktData(session.market, session.category)
      if (session.market === 'Orlando' && session.category === 'produce' &&
          Object.keys(d.vendors || {}).length === 0) {
        d = getOrlandoSeed()
        await setMktData(session.market, session.category, d)
      }
      setData(d)
    }
    load()
  }, [session])

  async function refresh() {
    setData(await getMktData(session.market, session.category))
  }

  if (!data) return (
    <div className="empty-state" style={{ padding: '4rem' }}>
      <i className="ti ti-loader spin" aria-hidden="true" />Loading…
    </div>
  )

  return (
    <div className="app-shell">
      <div className="topbar">
        <div className="topbar-left">
          <h2>CRG Procurement</h2>
          <p>{session.market} · {concept.name} · {category.name}</p>
        </div>
        <div className="topbar-right">
          <span className="pill">
            <i className="ti ti-map-pin" aria-hidden="true" style={{ fontSize: 12 }} />{session.market}
          </span>
          <span className="pill">
            <span className="concept-dot" style={{ background: concept.color }} />{concept.name}
          </span>
          <span className="pill" style={{ background: category.bg, color: category.text, border: `0.5px solid ${category.color}40` }}>
            <i className={`ti ${category.icon}`} aria-hidden="true" style={{ fontSize: 12 }} />{category.name}
          </span>
          <button className="btn sm" onClick={onLogout}>
            <i className="ti ti-logout" aria-hidden="true" /> Switch
          </button>
        </div>
      </div>

      <div className="tabs">
        {[
          { id: 'compare', icon: 'ti-chart-bar', label: 'Comparison'  },
          { id: 'vendors', icon: 'ti-truck',      label: 'Vendors'     },
          { id: 'admin',   icon: 'ti-settings',   label: 'Admin'       },
        ].map(t => (
          <button key={t.id} className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            <i className={`ti ${t.icon}`} aria-hidden="true"
              style={{ fontSize: 13, verticalAlign: -2, marginRight: 4 }} />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'compare' && <CompareTab session={session} data={data} concept={concept} category={category} />}
      {tab === 'vendors' && <VendorsTab session={session} data={data} concept={concept} category={category} onUpdate={refresh} />}
      {tab === 'admin'   && <AdminTab  session={session} concept={concept} category={category} />}
    </div>
  )
}

function CompareTab({ session, data, concept, category }) {
  const [search,   setSearch]   = useState('')
  const [sort,     setSort]     = useState('savings')
  const [open,     setOpen]     = useState({})
  const [messages, setMessages] = useState([])
  const [input,    setInput]    = useState('')
  const [asking,   setAsking]   = useState(false)

  const vendorNames = Object.keys(data.vendors || {})
    .filter(v => (data.assignments[v] || []).includes(session.concept))
  const allItems = buildCompareItems(data.vendors || {}, vendorNames)

  let items = allItems.filter(i => !search || i.name.toLowerCase().includes(search.toLowerCase()))
  if (sort === 'savings') items.sort((a, b) => b.savings_pct - a.savings_pct)
  else if (sort === 'alpha') items.sort((a, b) => a.name.localeCompare(b.name))
  else items.sort((a, b) => b.vendors.length - a.vendors.length)

  if (!vendorNames.length) return (
    <div className="empty-state">
      <i className={`ti ${category.icon}`} aria-hidden="true" />
      No {category.name.toLowerCase()} vendors assigned to {concept.name} yet.<br />
      <span style={{ fontSize: 12 }}>
        Corporate admin can upload price lists, or assign existing vendors in the Vendors tab.
      </span>
    </div>
  )

  const multi   = allItems.filter(i => i.vendors.length > 1)
  const avgSave = multi.length ? Math.round(multi.reduce((s, i) => s + i.savings_pct, 0) / multi.length) : 0
  const wins    = {}
  allItems.forEach(i => { wins[i.best_vendor] = (wins[i.best_vendor] || 0) + 1 })
  const top = Object.entries(wins).sort((a, b) => b[1] - a[1])[0]?.[0] || '—'

  async function sendQ() {
    if (!input.trim() || asking) return
    const q = input.trim(); setInput(''); setAsking(true)
    const newMsgs = [...messages, { role: 'user', content: q }]
    setMessages([...newMsgs, { role: 'assistant', content: '…' }])
    try {
      const ctx = `${category.name} price data for ${session.market} · ${concept.name}:\n` +
        JSON.stringify(allItems.map(i => ({
          name: i.name, best: i.best_vendor, save: i.savings_pct + '%',
          vendors: i.vendors.map(v => ({ v: v.vendor, price: '$' + v.norm.toFixed(2) + ' ' + i.norm_unit }))
        })))
      const reply = await askAssistant(
        [{ role: 'user', content: ctx + '\n\nQuestion: ' + q }],
        session.market, concept.name
      )
      setMessages([...newMsgs, { role: 'assistant', content: reply }])
    } catch (e) {
      setMessages([...newMsgs, { role: 'assistant', content: 'Error: ' + e.message }])
    }
    setAsking(false)
  }

  return (
    <div>
      <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 12 }}>
        <i className="ti ti-calendar" aria-hidden="true" style={{ fontSize: 12, verticalAlign: -1, marginRight: 4 }} />
        {getWeekLabel()}
      </p>

      <div className="summary-grid">
        <div className="scard"><div className="lbl">Items</div><div className="val">{allItems.length}</div></div>
        <div className="scard"><div className="lbl">Vendors</div><div className="val">{vendorNames.length}</div></div>
        <div className="scard"><div className="lbl">Avg savings</div><div className="val">{avgSave}%</div></div>
        <div className="scard"><div className="lbl">Top vendor</div>
          <div className="val" style={{ fontSize: 12, paddingTop: 3 }}>{top}</div>
        </div>
      </div>

      <div className="toolbar">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${category.name.toLowerCase()} items…`} />
        <select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="savings">Sort: highest savings</option>
          <option value="alpha">Sort: A → Z</option>
          <option value="vendors">Sort: most vendors</option>
        </select>
      </div>

      <div className="items-list">
        {items.map((item, idx) => {
          const isOpen = !!open[idx]
          const rows   = [...item.vendors].sort((a, b) => a.norm - b.norm)
          return (
            <div key={idx} className="icard">
              <div className="ihead" onClick={() => setOpen(o => ({ ...o, [idx]: !o[idx] }))}>
                <div className="ihead-l">
                  <i className="ti ti-package" aria-hidden="true" style={{ fontSize: 13, color: 'var(--text2)' }} />
                  {item.name}
                  <span style={{ fontSize: 11, color: 'var(--text3)' }}>{item.vendors.length}v</span>
                </div>
                <div className="ihead-r">
                  <span className="badge ok" style={{ fontSize: 10 }}>
                    <i className="ti ti-trophy" aria-hidden="true" style={{ fontSize: 9 }} /> {item.best_vendor}
                  </span>
                  {item.savings_pct > 0 && item.vendors.length > 1 && (
                    <span className="badge save" style={{ fontSize: 10 }}>Save {item.savings_pct}%</span>
                  )}
                  <i className="ti ti-chevron-down" aria-hidden="true" style={{
                    fontSize: 13, color: 'var(--text3)',
                    transform: isOpen ? 'rotate(180deg)' : '', transition: 'transform 0.2s'
                  }} />
                </div>
              </div>
              {isOpen && (
                <table className="vtbl">
                  <thead><tr><th>Vendor</th><th>Listed price</th><th>Per unit</th></tr></thead>
                  <tbody>
                    {rows.map((v, vi) => {
                      const best = v.vendor === item.best_vendor
                      return (
                        <tr key={vi} className={best ? 'best-row' : ''}>
                          <td>
                            {best && <i className="ti ti-trophy" aria-hidden="true"
                              style={{ fontSize: 11, color: 'var(--green-text)', marginRight: 3 }} />}
                            {v.vendor}
                          </td>
                          <td style={{ color: 'var(--text2)', fontSize: 11 }}>{v.orig}</td>
                          <td className={best ? 'price-best' : 'price-other'}>
                            ${v.norm.toFixed(2)}{' '}
                            <span style={{ fontSize: 10, color: 'var(--text3)' }}>{item.norm_unit}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )
        })}
      </div>

      <div className="chat-area">
        <div className="chat-log">
          {messages.map((m, i) => (
            <div key={i} className={`cmsg ${m.role}`}>{m.content}</div>
          ))}
          {asking && (
            <div className="dots">
              <div className="dot" /><div className="dot" /><div className="dot" />
            </div>
          )}
        </div>
        <div className="ask-row">
          <input value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendQ()}
            placeholder={`Ask about ${category.name.toLowerCase()} prices, vendors, order strategy…`} />
          <button className="btn" onClick={sendQ} disabled={asking}>
            <i className="ti ti-send" aria-hidden="true" /> Ask
          </button>
        </div>
      </div>
    </div>
  )
}

function VendorsTab({ session, data, concept, category, onUpdate }) {
  const vnames = Object.keys(data.vendors || {})

  async function toggleAssign(vname, cid) {
    const d = { ...data, assignments: { ...data.assignments } }
    if (!d.assignments[vname]) d.assignments[vname] = []
    const idx = d.assignments[vname].indexOf(cid)
    if (idx >= 0) d.assignments[vname].splice(idx, 1)
    else d.assignments[vname].push(cid)
    await setMktData(session.market, session.category, d)
    onUpdate()
  }

  if (!vnames.length) return (
    <div className="empty-state">
      <i className="ti ti-truck-off" aria-hidden="true" />
      No {category.name.toLowerCase()} vendors yet.<br />
      <span style={{ fontSize: 12 }}>
        Corporate admin uploads vendor price lists from their account.
      </span>
    </div>
  )

  return (
    <div>
      <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 12 }}>
        Toggle concept badges to control which vendors appear in each concept's price comparison.
      </p>
      {vnames.map(vname => {
        const items    = (data.vendors[vname] || []).length
        const assigned = data.assignments[vname] || []
        return (
          <div key={vname} className="vendor-row">
            <div style={{ flex: 1 }}>
              <div className="vendor-row-name">{vname}</div>
              <div className="vendor-row-meta">
                {items} items ·{' '}
                <span style={{ color: category.color, fontWeight: 500 }}>{category.name}</span>
                {' '}· {session.market}
              </div>
              <div className="concept-tags">
                {CONCEPTS.map(c => {
                  const on = assigned.includes(c.id)
                  return (
                    <span key={c.id}
                      className={`ctag ${on ? 'on' : 'off'}`}
                      onClick={() => toggleAssign(vname, c.id)}
                      style={{
                        background:   on ? c.bg   : 'var(--bg2)',
                        color:        on ? c.text : 'var(--text3)',
                        borderColor:  on ? c.color : 'var(--border)',
                      }}>
                      <span className="concept-dot" style={{ background: c.color, width: 6, height: 6 }} />
                      {c.name}
                    </span>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function AdminTab({ session, concept, category }) {
  const [pin, setPin_] = useState('')
  const [msg, setMsg]  = useState(null)

  async function save() {
    if (!/^\d{4,6}$/.test(pin)) { setMsg({ ok: false, text: 'Must be 4–6 digits.' }); return }
    await setPin(`${session.market}:${session.concept}`, pin)
    setPin_('')
    setMsg({ ok: true, text: 'PIN updated.' })
  }

  return (
    <div className="card">
      <div className="card-title">
        <i className="ti ti-key" aria-hidden="true" style={{ fontSize: 16 }} />
        Change PIN — {concept.name} · {session.market}
      </div>
      <p style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 12 }}>
        This PIN covers access to all categories for this market + concept combination.
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        <input type="password" value={pin} onChange={e => setPin_(e.target.value)}
          placeholder="New PIN (4–6 digits)" maxLength={6} style={{ flex: 1 }} />
        <button className="btn" onClick={save}>
          <i className="ti ti-check" aria-hidden="true" /> Save
        </button>
      </div>
      {msg && (
        <p style={{ fontSize: 12, marginTop: 6, color: msg.ok ? 'var(--green-text)' : 'var(--red-text)' }}>
          {msg.text}
        </p>
      )}
    </div>
  )
}

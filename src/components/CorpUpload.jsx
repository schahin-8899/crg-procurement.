import { useState, useRef } from 'react'
import { MARKETS, CATEGORIES } from '../lib/constants'
import { getMktData, setMktData, logUpdate } from '../lib/storage'
import { analyzeVendorFiles, readFileText, getWeekLabel } from '../lib/api'

export default function CorpUpload() {
  const [queue,    setQueue]   = useState([])
  const [batchMkts,setBatch]   = useState([])
  const [status,   setStatus]  = useState(null)
  const [publishing,setPub]    = useState(false)
  const dropRef = useRef()

  function toggleBatch(mkt) {
    setBatch(prev => {
      const next = prev.includes(mkt) ? prev.filter(m => m !== mkt) : [...prev, mkt]
      setQueue(q => q.map(f => ({
        ...f,
        markets: next.includes(mkt) && !f.markets.includes(mkt) ? [...f.markets, mkt] : f.markets,
      })))
      return next
    })
  }

  async function handleFiles(files, defaultCategory) {
    if (!files.length) return
    setStatus({ type: 'thinking', msg: `Reading ${files.length} file(s)…` })
    const newItems = []
    for (const f of files) {
      const content = await readFileText(f)
      newItems.push({
        file: f, content, vendorName: '',
        markets: [...batchMkts],
        category: defaultCategory,
        parsed: null, status: 'parsing'
      })
    }
    setQueue(q => [...q, ...newItems])
    setStatus({ type: 'thinking', msg: 'AI parsing vendor names and normalizing prices…' })

    const results = []
    for (let i = 0; i < newItems.length; i++) {
      try {
        const res = await analyzeVendorFiles([{ name: newItems[i].file.name, content: newItems[i].content }])
        results.push({ idx: queue.length + i, name: res[0]?.name || newItems[i].file.name.replace(/\.[^.]+$/, ''), items: res[0]?.items || [], status: 'ready' })
      } catch (e) {
        console.error('[CRG] Parse error:', e.message)
        results.push({ idx: queue.length + i, name: '', items: [], status: 'error', errMsg: e.message })
      }
    }
    setQueue(q => {
      const updated = [...q]
      results.forEach(r => {
        if (updated[r.idx]) {
          updated[r.idx].vendorName = r.name
          updated[r.idx].parsed    = r.items
          updated[r.idx].status    = r.status
        }
      })
      return updated
    })
    const hasError = results.some(r => r.status === 'error')
    const errMsg   = results.find(r => r.errMsg)?.errMsg
    if (hasError && errMsg) {
      setStatus({ type: 'err', msg: errMsg })
    } else {
      setStatus({ type: 'ok', msg: `${newItems.length} file(s) parsed. Set markets and category, then publish.` })
    }
  }

  function updateField(i, key, val) {
    setQueue(q => { const n = [...q]; n[i] = { ...n[i], [key]: val }; return n })
  }
  function toggleFileMkt(i, mkt) {
    setQueue(q => {
      const n    = [...q]
      const mkts = n[i].markets.includes(mkt) ? n[i].markets.filter(m => m !== mkt) : [...n[i].markets, mkt]
      n[i] = { ...n[i], markets: mkts }
      return n
    })
  }
  function removeQueued(i) {
    setQueue(q => q.filter((_, j) => j !== i))
    if (queue.length <= 1) setStatus(null)
  }

  async function publishAll() {
    setPub(true)
    let pushed = 0, errors = 0
    const week    = getWeekLabel()
    const updated = [...queue]
    for (let i = 0; i < updated.length; i++) {
      const qf = updated[i]
      if (!qf.vendorName || !qf.markets.length || !qf.parsed || !qf.category) { errors++; continue }
      for (const mkt of qf.markets) {
        try {
          const data = await getMktData(mkt, qf.category)
          data.vendors[qf.vendorName] = qf.parsed
          if (!data.assignments) data.assignments = {}
          if (!data.assignments[qf.vendorName])
            data.assignments[qf.vendorName] = ['bulla', 'pisco', 'beehive', 'havana']
          await setMktData(mkt, qf.category, data)
          await logUpdate(mkt, qf.category, qf.vendorName, qf.parsed.length, week)
          pushed++
        } catch { errors++ }
      }
      updated[i] = { ...updated[i], status: 'done' }
    }
    setQueue(updated)
    setStatus({ type: 'ok', msg: `Published to ${pushed} market-vendor combination(s).${errors ? ` ${errors} error(s).` : ''}` })
    setPub(false)
  }

  const hasPending = queue.length > 0

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: '1.25rem' }}>
        {CATEGORIES.map(cat => (
          <div key={cat.id} className="card" style={{ marginBottom: 0 }}>
            <div className="card-title" style={{ color: cat.text, marginBottom: 10 }}>
              <i className={`ti ${cat.icon}`} aria-hidden="true" style={{ fontSize: 16, color: cat.color }} />
              {cat.name}
            </div>
            <p style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10, lineHeight: 1.5 }}>
              Upload weekly price lists from {cat.name.toLowerCase()} vendors.
            </p>
            <div
              className="upload-zone"
              style={{ padding: '1rem', marginBottom: 0, borderColor: cat.color + '60' }}
              onClick={() => {
                const inp = document.createElement('input')
                inp.type = 'file'; inp.multiple = true
                inp.accept = '.csv,.xlsx,.xls,.pdf,.txt,.json'
                inp.onchange = e => handleFiles(Array.from(e.target.files), cat.id)
                inp.click()
              }}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); handleFiles(Array.from(e.dataTransfer.files), cat.id) }}
            >
              <i className="ti ti-cloud-upload" aria-hidden="true" style={{ color: cat.color }} />
              <p style={{ fontSize: 12 }}>Drop files or click to browse</p>
              <span>Any format the vendor sends</span>
            </div>
          </div>
        ))}
      </div>

      {status && (
        <div className={`status-bar ${status.type}`}>
          {status.type === 'thinking' && <i className="ti ti-loader spin" aria-hidden="true" />}
          {status.type === 'ok'       && <i className="ti ti-circle-check" aria-hidden="true" />}
          {status.type === 'err'      && <i className="ti ti-alert-circle" aria-hidden="true" />}
          {status.msg}
        </div>
      )}

      {hasPending && (
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <p style={{ fontSize: 13, fontWeight: 500 }}>Files to publish ({queue.length})</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: 'var(--text2)' }}>Apply all to:</span>
              {MARKETS.map(m => (
                <span key={m} className={`mchk${batchMkts.includes(m) ? ' on' : ''}`}
                  onClick={() => toggleBatch(m)}>{m}</span>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            {queue.map((qf, i) => {
              const ext = qf.file.name.split('.').pop().toUpperCase()
              const cat = CATEGORIES.find(c => c.id === qf.category)
              const statusBadge =
                qf.status === 'ready'   ? <span className="badge ok">Ready</span> :
                qf.status === 'done'    ? <span className="badge info">Published</span> :
                qf.status === 'parsing' ? <span className="badge info"><i className="ti ti-loader spin" aria-hidden="true" style={{ fontSize: 11 }} /> Parsing</span> :
                                          <span className="badge err">Error</span>
              return (
                <div key={i} className="qfile">
                  <div className="qfile-top">
                    <div className="qfile-name">
                      <i className="ti ti-file" aria-hidden="true" style={{ fontSize: 15, color: 'var(--text2)' }} />
                      {qf.file.name}
                      <span className="qfile-ext">{ext}</span>
                      {qf.parsed && <span style={{ fontSize: 11, color: 'var(--text3)' }}>{qf.parsed.length} items</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {statusBadge}
                      <button className="btn danger sm" onClick={() => removeQueued(i)}>
                        <i className="ti ti-x" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                    <input
                      value={qf.vendorName}
                      placeholder="Vendor name (auto-detected)"
                      onChange={e => updateField(i, 'vendorName', e.target.value)}
                      style={{ fontSize: 13 }}
                    />
                    <select value={qf.category || ''} onChange={e => updateField(i, 'category', e.target.value)}
                      style={{ fontSize: 13 }}>
                      <option value="" disabled>Select category…</option>
                      {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>

                  <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 5 }}>Push to markets:</div>
                  <div className="market-check-row">
                    {MARKETS.map(m => (
                      <span key={m} className={`mchk${qf.markets.includes(m) ? ' on' : ''}`}
                        onClick={() => toggleFileMkt(i, m)}>{m}</span>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => { setQueue([]); setStatus(null) }}>
              <i className="ti ti-x" aria-hidden="true" /> Clear all
            </button>
            <button className="btn primary" onClick={publishAll} disabled={publishing}>
              {publishing
                ? <><i className="ti ti-loader spin" aria-hidden="true" /> Publishing…</>
                : <><i className="ti ti-send" aria-hidden="true" /> Publish all</>}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

import { ANTHROPIC_MODEL } from './constants'

export async function analyzeVendorFiles(files) {
  const apiKey = window.__CRG_API_KEY__
  if (!apiKey) throw new Error('API key not set — click the API key button in the top right and paste your Anthropic key.')

  // Log first 200 chars of content so we can see what's being sent
  files.forEach(f => {
    console.log(`[CRG] File: ${f.name} | Content preview: ${f.content?.slice(0, 200)}`)
  })

  let prompt = `Extract vendor price data from these files. Return a JSON array of vendor objects.
Each vendor object: {"name":"Vendor Name","items":[{"name":"Item name","orig":"$X/unit as listed","norm":0.00,"norm_unit":"per lb"}]}
- Normalize all prices to the smallest sensible unit (per lb, per each, per bunch, per dozen, etc.)
- Infer the vendor name from the file name or header if not explicit
- Return ONLY valid JSON, no markdown fences, no explanation.

Files:
`
  files.forEach(f => { prompt += `\n=== ${f.name} ===\n${f.content}\n` })

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    const msg = err?.error?.message || `API error ${res.status}`
    console.error('[CRG] API error:', msg)
    throw new Error(msg)
  }

  const data = await res.json()
  const text = data.content.filter(b => b.type === 'text').map(b => b.text).join('')
  console.log('[CRG] API response preview:', text.slice(0, 300))
  const clean = text.replace(/```json|```/g, '').trim()
  try {
    return JSON.parse(clean)
  } catch (e) {
    throw new Error(`Could not parse response: ${clean.slice(0, 200)}`)
  }
}

export async function askAssistant(messages, market, conceptName) {
  const apiKey = window.__CRG_API_KEY__
  if (!apiKey) throw new Error('No API key configured.')

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 800,
      system: `You are a procurement assistant for CRG Restaurant Group, ${market} market, ${conceptName} concept. Be concise and helpful.`,
      messages,
    }),
  })

  if (!res.ok) throw new Error(`API error ${res.status}`)
  const data = await res.json()
  return data.content.filter(b => b.type === 'text').map(b => b.text).join('')
}

export function buildCompareItems(vendorsObj, vendorNames) {
  const byKey = {}
  vendorNames.forEach(vname => {
    ;(vendorsObj[vname] || []).forEach(item => {
      const norm = parseFloat(item.norm)
      if (!norm || norm <= 0) return
      const key = item.name.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim()
      if (!byKey[key]) byKey[key] = { name: item.name, norm_unit: item.norm_unit, vendors: [] }
      byKey[key].vendors.push({ vendor: vname, orig: item.orig, norm })
    })
  })
  return Object.values(byKey)
    .filter(i => i.vendors.length > 0)
    .map(item => {
      const best = item.vendors.reduce((a, b) => (a.norm < b.norm ? a : b))
      const worst = item.vendors.reduce((a, b) => (a.norm > b.norm ? a : b))
      const savePct = worst.norm > 0 ? Math.round((1 - best.norm / worst.norm) * 100) : 0
      return { ...item, best_vendor: best.vendor, savings_pct: savePct }
    })
}

export function getWeekLabel() {
  const now = new Date()
  const day = now.getDay()
  const mon = new Date(now)
  mon.setDate(now.getDate() - (day === 0 ? 6 : day - 1))
  const sun = new Date(mon)
  sun.setDate(mon.getDate() + 6)
  const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `Week of ${fmt(mon)} – ${fmt(sun)}, ${sun.getFullYear()}`
}

export async function readFileText(file) {
  const name = file.name.toLowerCase()

  // Excel files — use SheetJS to convert to CSV text
  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.xlsm')) {
    try {
      const { read, utils } = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb     = read(buffer, { type: 'array' })
      let text = ''
      for (const sheetName of wb.SheetNames) {
        const ws  = wb.Sheets[sheetName]
        const csv = utils.sheet_to_csv(ws, { skipHidden: true })
        if (csv.trim()) text += `\n=== Sheet: ${sheetName} ===\n${csv}\n`
      }
      return text.slice(0, 15000)
    } catch (e) {
      return `[Excel parse error: ${e.message}]`
    }
  }

  // All other formats — read as plain text (CSV, TXT, JSON, PDF text layer)
  try {
    const text = await file.text()
    return text.slice(0, 15000)
  } catch {
    return `[unreadable: ${file.name}]`
  }
}

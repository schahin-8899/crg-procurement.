import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL  = import.meta.env.VITE_SUPABASE_URL  || 'https://jxtymknlzgbnxvolivon.supabase.co'
const SUPABASE_ANON = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp4dHlta25semdibnh2b2xpdm9uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5OTMxMDIsImV4cCI6MjA5NjU2OTEwMn0.xcpLRBhoSI35VGVhf_V30ww9oX6RXDEIqkn-Gl-g-bg'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON)

// ── Market data ──────────────────────────────────────────────
// One row per (market, category) — stores all vendors + assignments as JSON

export async function getMktData(market, category) {
  const { data, error } = await supabase
    .from('market_data')
    .select('data')
    .eq('market', market)
    .eq('category', category)
    .maybeSingle()

  if (error) { console.error('getMktData', error); return { vendors: {}, assignments: {} } }
  return data?.data || { vendors: {}, assignments: {} }
}

export async function setMktData(market, category, payload) {
  const { error } = await supabase
    .from('market_data')
    .upsert(
      { market, category, data: payload, updated_at: new Date().toISOString() },
      { onConflict: 'market,category' }
    )
  if (error) console.error('setMktData', error)
}

// ── PINs ─────────────────────────────────────────────────────
// key examples: 'corporate' | 'Orlando:bulla' | 'Miami:pisco'

export async function getPin(key) {
  const { data, error } = await supabase
    .from('pins')
    .select('value')
    .eq('key', key)
    .maybeSingle()

  if (error) { console.error('getPin', error); return null }
  return data?.value ?? null
}

export async function setPin(key, pin) {
  const { error } = await supabase
    .from('pins')
    .upsert({ key, value: pin }, { onConflict: 'key' })
  if (error) console.error('setPin', error)
}

// ── Update history ────────────────────────────────────────────

export async function logUpdate(market, category, vendor, itemCount, week) {
  const { error } = await supabase
    .from('update_log')
    .insert({ market, category, vendor, item_count: itemCount, week_label: week })
  if (error) console.error('logUpdate', error)
}

export async function getHistory(limit = 60) {
  const { data, error } = await supabase
    .from('update_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) { console.error('getHistory', error); return [] }
  return (data || []).map(r => ({
    market:    r.market,
    category:  r.category,
    vendor:    r.vendor,
    itemCount: r.item_count,
    week:      r.week_label,
    ts:        r.created_at,
  }))
}

// ── Clear data ────────────────────────────────────────────────

export async function clearMktCategory(market, category) {
  const { error } = await supabase
    .from('market_data')
    .delete()
    .eq('market', market)
    .eq('category', category)
  if (error) console.error('clearMktCategory', error)
}

export async function clearMktAll(market) {
  const { error } = await supabase
    .from('market_data')
    .delete()
    .eq('market', market)
  if (error) console.error('clearMktAll', error)
}

export async function clearVendor(market, category, vendorName) {
  const data = await getMktData(market, category)
  if (!data.vendors) return
  delete data.vendors[vendorName]
  delete data.assignments[vendorName]
  await setMktData(market, category, data)
}

export async function renameVendor(market, category, oldName, newName) {
  const data = await getMktData(market, category)
  if (!data.vendors || !data.vendors[oldName]) return
  data.vendors[newName]     = data.vendors[oldName]
  data.assignments[newName] = data.assignments[oldName] || []
  delete data.vendors[oldName]
  delete data.assignments[oldName]
  await setMktData(market, category, data)
}

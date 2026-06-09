import { useState } from 'react'
import CorpUpload from './CorpUpload'
import CorpOverview from './CorpOverview'
import { CorpHistory, CorpSettings } from './CorpOverview'

const TABS = [
  { id: 'upload',   icon: 'ti-cloud-upload', label: 'Upload prices' },
  { id: 'overview', icon: 'ti-layout-grid',  label: 'Market overview' },
  { id: 'history',  icon: 'ti-history',      label: 'Update history' },
  { id: 'settings', icon: 'ti-settings',     label: 'Settings' },
]

export default function CorpApp({ onLogout, onShowKey }) {
  const [tab, setTab] = useState('upload')

  return (
    <div className="app-shell">
      <div className="topbar">
        <div className="topbar-left">
          <h2>CRG Procurement</h2>
          <p>Corporate Admin · All markets</p>
        </div>
        <div className="topbar-right">
          <span className="pill corp"><i className="ti ti-building" aria-hidden="true" /> Corporate Admin</span>
          <button className="btn sm" onClick={onShowKey}><i className="ti ti-key" aria-hidden="true" /> API key</button>
          <button className="btn sm" onClick={onLogout}><i className="ti ti-logout" aria-hidden="true" /> Switch</button>
        </div>
      </div>

      <div className="tabs">
        {TABS.map(t => (
          <button key={t.id} className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            <i className={`ti ${t.icon}`} aria-hidden="true" style={{ fontSize:13,verticalAlign:-2,marginRight:4 }} />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'upload'   && <CorpUpload />}
      {tab === 'overview' && <CorpOverview />}
      {tab === 'history'  && <CorpHistory />}
      {tab === 'settings' && <CorpSettings />}
    </div>
  )
}

import { useState, useEffect } from 'react';
import { complaints } from '../api';
import { useAuth } from '../AuthContext';

const CATEGORIES = {
  'Road':          ['Pothole','Road Damage','Traffic Signal','Encroachment'],
  'Water':         ['No Supply','Pipe Burst','Water Quality','Leakage'],
  'Electricity':   ['Power Outage','Broken Wire','Street Light','Transformer'],
  'Sanitation':    ['Garbage','Drainage','Sewage Overflow','Public Toilet'],
  'Public Safety': ['Accident','Unsafe Building','Fire Hazard','Crime'],
  'Health':        ['Epidemic','Hospital Issue','Pollution','Stray Animals'],
  'Other':         ['Noise','Encroachment','Parks','Other'],
};

const URGENCY_COLOR = { critical:'var(--red)', high:'var(--orange)', medium:'var(--yellow)', low:'var(--green)' };

export default function CitizenPage() {
  const { user, logout } = useAuth();
  const [tab, setTab]           = useState('submit');
  const [myComplaints, setMine] = useState([]);
  const [loadingList, setLL]    = useState(false);
  const [submitting, setSub]    = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError]       = useState('');
  const [locating, setLocating] = useState(false);

  const [form, setForm] = useState({
    title:'', description:'', category:'Road', subcategory:'Pothole',
    latitude:'', longitude:'', location_name:'',
    citizen_name: user?.username || '', citizen_phone:'',
  });

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const autoLocate = () => {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setForm(f => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
      },
      () => { setLocating(false); alert('Location access denied. Please enter manually.'); }
    );
  };

  const submit = async e => {
    e.preventDefault();
    setSub(true); setError('');
    try {
      const res = await complaints.submit({ ...form, latitude: parseFloat(form.latitude), longitude: parseFloat(form.longitude) });
      setSubmitted(res.data);
      setForm(f => ({ ...f, title:'', description:'', location_name:'', citizen_phone:'', latitude:'', longitude:'' }));
    } catch (err) {
      setError(err.response?.data?.detail || 'Submission failed');
    } finally { setSub(false); }
  };

  const loadMine = async () => {
    setLL(true);
    try { const res = await complaints.getMine(); setMine(res.data); } catch {}
    setLL(false);
  };

  useEffect(() => { if (tab === 'track') loadMine(); }, [tab]);

  return (
    <div style={s.page}>
      {/* Header */}
      <header style={s.header}>
        <div style={s.headerLeft}>
          <span style={{ fontSize:22, color:'var(--accent)' }}>⬡</span>
          <span style={s.logoText}>SmartCity</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <span style={{ color:'var(--muted)', fontSize:14 }}>👤 {user?.username}</span>
          <button className="btn btn-outline" style={{ padding:'8px 16px', fontSize:13 }} onClick={logout}>Sign Out</button>
        </div>
      </header>

      <div style={s.container}>
        <div className="fade-up" style={{ marginBottom:32 }}>
          <h1 style={s.title}>Citizen Portal</h1>
          <p style={{ color:'var(--muted)', marginTop:8 }}>Report an issue or track your existing complaints</p>
        </div>

        {/* Tabs */}
        <div style={s.tabs} className="fade-up-2">
          {[{ id:'submit', label:'📝 Submit Complaint' }, { id:'track', label:'📋 My Complaints' }].map(t => (
            <button key={t.id}
              style={{ ...s.tab, ...(tab===t.id ? s.tabActive : {}) }}
              onClick={() => { setTab(t.id); setSubmitted(null); setError(''); }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* ── SUBMIT TAB ── */}
        {tab === 'submit' && (
          <div style={s.formWrap} className="fade-up-3">

            {/* Success result */}
            {submitted && (
              <div style={s.successBox}>
                <div style={{ fontSize:18, fontWeight:700, color:'var(--green)', marginBottom:20 }}>✅ Complaint Submitted!</div>
                <div style={s.successGrid}>
                  {[
                    ['Complaint ID',  `#${submitted.id}`],
                    ['Urgency Level', submitted.urgency_level?.toUpperCase()],
                    ['Urgency Score', `${(submitted.urgency_score*100).toFixed(0)}%`],
                    ['Routed To',     submitted.department],
                  ].map(([label, val], i) => (
                    <div key={i} style={{ display:'flex', flexDirection:'column', gap:4 }}>
                      <span style={s.label}>{label}</span>
                      <span style={{ fontSize:18, fontWeight:700, color: i===1 ? URGENCY_COLOR[submitted.urgency_level] : 'var(--text)' }}>{val}</span>
                    </div>
                  ))}
                </div>
                <button className="btn btn-outline" style={{ marginTop:16, fontSize:13 }} onClick={() => setSubmitted(null)}>Submit Another</button>
              </div>
            )}

            {!submitted && (
              <form onSubmit={submit} style={s.form}>
                {/* Category row */}
                <div style={s.row2}>
                  <div style={s.field}>
                    <label style={s.label}>Category</label>
                    <select className="input" name="category" value={form.category}
                      onChange={e => { const c=e.target.value; setForm(f=>({...f,category:c,subcategory:CATEGORIES[c][0]})); }}>
                      {Object.keys(CATEGORIES).map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div style={s.field}>
                    <label style={s.label}>Sub-category</label>
                    <select className="input" name="subcategory" value={form.subcategory} onChange={handle}>
                      {(CATEGORIES[form.category]||[]).map(sc => <option key={sc}>{sc}</option>)}
                    </select>
                  </div>
                </div>

                <div style={s.field}>
                  <label style={s.label}>Title</label>
                  <input className="input" name="title" placeholder="Short description of the issue"
                    value={form.title} onChange={handle} required />
                </div>

                <div style={s.field}>
                  <label style={s.label}>
                    Description &nbsp;<span style={{ color:'var(--muted)', fontWeight:400, textTransform:'none' }}>(Hindi or English)</span>
                  </label>
                  <textarea className="input" name="description" rows={4} style={{ resize:'vertical' }}
                    placeholder="e.g. 'Paani nahi aa raha kai dino se' or 'Broken pipe near hospital gate'"
                    value={form.description} onChange={handle} required />
                </div>

                <div style={s.field}>
                  <label style={s.label}>Location Name</label>
                  <input className="input" name="location_name"
                    placeholder="e.g. Hospital Road, Sector 12 Market"
                    value={form.location_name} onChange={handle} />
                </div>

                <div style={s.row2}>
                  <div style={s.field}>
                    <label style={s.label}>Latitude</label>
                    <input className="input" name="latitude" placeholder="28.6139"
                      value={form.latitude} onChange={handle} required />
                  </div>
                  <div style={s.field}>
                    <label style={s.label}>Longitude</label>
                    <input className="input" name="longitude" placeholder="77.2090"
                      value={form.longitude} onChange={handle} required />
                  </div>
                </div>

                <button type="button" className="btn btn-outline"
                  style={{ alignSelf:'flex-start', fontSize:13 }}
                  onClick={autoLocate} disabled={locating}>
                  {locating ? <span className="spinner" /> : '📍'} Auto-detect my location
                </button>

                <div style={s.row2}>
                  <div style={s.field}>
                    <label style={s.label}>Your Name</label>
                    <input className="input" name="citizen_name" placeholder="Full name"
                      value={form.citizen_name} onChange={handle} />
                  </div>
                  <div style={s.field}>
                    <label style={s.label}>Phone (optional)</label>
                    <input className="input" name="citizen_phone" placeholder="9876543210"
                      value={form.citizen_phone} onChange={handle} />
                  </div>
                </div>

                {error && <div style={s.errorBox}>⚠ {error}</div>}

                <button className="btn btn-primary" style={{ justifyContent:'center', padding:14 }} disabled={submitting}>
                  {submitting ? <><span className="spinner" /> Analyzing & Submitting...</> : '🚀 Submit Complaint'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ── TRACK TAB ── */}
        {tab === 'track' && (
          <div className="fade-up-3">
            {loadingList ? (
              <div style={s.center}><span className="spinner" /></div>
            ) : myComplaints.length === 0 ? (
              <div style={s.empty}>
                <div style={{ fontSize:48 }}>📭</div>
                <div>No complaints submitted yet</div>
                <button className="btn btn-primary" onClick={() => setTab('submit')}>Submit your first complaint</button>
              </div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                {myComplaints.map(c => (
                  <div key={c.id} className="card" style={{ display:'flex', flexDirection:'column', gap:12 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:16 }}>
                      <div>
                        <div style={{ fontFamily:'var(--font-head)', fontSize:16, fontWeight:700 }}>{c.title}</div>
                        <div style={{ color:'var(--muted)', fontSize:13, marginTop:4 }}>{c.category} → {c.subcategory} • #{c.id}</div>
                      </div>
                      <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                        <span className={`badge badge-${c.urgency_level}`}>{c.urgency_level}</span>
                        <span className={`badge badge-${c.status}`}>{c.status}</span>
                      </div>
                    </div>
                    <p style={{ color:'rgba(240,244,255,0.7)', fontSize:14, lineHeight:1.6 }}>{c.description}</p>
                    <div style={{ display:'flex', gap:20, flexWrap:'wrap', paddingTop:12, borderTop:'1px solid var(--border)', color:'var(--muted)', fontSize:13 }}>
                      <span>📍 {c.location_name || `${c.latitude}, ${c.longitude}`}</span>
                      <span>🏢 {c.department}</span>
                      <span>{new Date(c.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const s = {
  page:      { minHeight:'100vh', background:'var(--bg)' },
  header:    { display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 40px', borderBottom:'1px solid var(--border)', background:'rgba(10,14,26,0.8)', backdropFilter:'blur(10px)', position:'sticky', top:0, zIndex:100 },
  headerLeft:{ display:'flex', alignItems:'center', gap:10 },
  logoText:  { fontFamily:'var(--font-head)', fontSize:18, fontWeight:800, letterSpacing:'-0.02em' },
  container: { maxWidth:800, margin:'0 auto', padding:'48px 24px' },
  title:     { fontFamily:'var(--font-head)', fontSize:36, fontWeight:800, letterSpacing:'-0.02em' },
  tabs:      { display:'flex', gap:4, background:'rgba(0,0,0,0.3)', borderRadius:12, padding:4, marginBottom:32, width:'fit-content' },
  tab:       { padding:'10px 20px', border:'none', borderRadius:9, background:'transparent', color:'var(--muted)', fontFamily:'var(--font-body)', fontSize:14, fontWeight:500, cursor:'pointer', transition:'all 0.2s' },
  tabActive: { background:'rgba(0,229,255,0.15)', color:'var(--accent)', fontWeight:600 },
  formWrap:  { background:'var(--card)', border:'1px solid var(--border)', borderRadius:20, padding:40 },
  form:      { display:'flex', flexDirection:'column', gap:20 },
  row2:      { display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 },
  field:     { display:'flex', flexDirection:'column', gap:8 },
  label:     { fontSize:12, fontWeight:600, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.06em' },
  errorBox:  { background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'var(--red)', padding:'10px 14px', borderRadius:8, fontSize:14 },
  successBox:{ background:'rgba(16,185,129,0.08)', border:'1px solid rgba(16,185,129,0.3)', borderRadius:16, padding:32, marginBottom:24 },
  successGrid:{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 },
  center:    { display:'flex', justifyContent:'center', padding:80 },
  empty:     { display:'flex', flexDirection:'column', alignItems:'center', gap:16, padding:80, color:'var(--muted)' },
};
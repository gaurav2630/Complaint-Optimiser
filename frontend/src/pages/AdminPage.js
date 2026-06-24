import { useState, useEffect, useRef } from 'react';
import { complaints, dashboard } from '../api';
import { useAuth } from '../AuthContext';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const URGENCY_COLORS = { critical:'#ef4444', high:'#f97316', medium:'#f59e0b', low:'#10b981' };
const STATUS_COLORS  = { pending:'#7a8aaa', assigned:'#a78bfa', in_progress:'#00e5ff', resolved:'#10b981' };

export default function AdminPage() {
  const { user, logout } = useAuth();
  const [tab, setTab]             = useState('overview');
  const [stats, setStats]         = useState(null);
  const [allComplaints, setAll]   = useState([]);
  const [heatData, setHeat]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [updating, setUpdating]   = useState(null);
  const [filter, setFilter]       = useState({ urgency:'', status:'', category:'' });
  const mapRef                    = useRef(null);
  const mapInstance               = useRef(null);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, c, h] = await Promise.all([dashboard.stats(), complaints.getAll(), complaints.heatmap()]);
      setStats(s.data); setAll(c.data); setHeat(h.data);
    } catch {}
    setLoading(false);
  };

  // Build Leaflet map when heatmap tab opens
  useEffect(() => {
    if (tab !== 'map') return;
    setTimeout(() => {
      if (!mapRef.current || mapInstance.current) return;
      const L = window.L;
      if (!L) return;
      const map = L.map(mapRef.current).setView([28.6139, 77.2090], 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution:'© OpenStreetMap' }).addTo(map);
      heatData.forEach(p => {
        const level = p.urgency > 0.75 ? 'critical' : p.urgency > 0.55 ? 'high' : p.urgency > 0.35 ? 'medium' : 'low';
        const color = URGENCY_COLORS[level];
        L.circleMarker([p.lat, p.lng], { radius: 10 + p.urgency * 14, fillColor: color, color, weight:1, opacity:0.9, fillOpacity:0.4 })
          .bindPopup(`<b>${p.category}</b><br/>Urgency: ${(p.urgency*100).toFixed(0)}%<br/>Status: ${p.status}${p.cluster_id !== -1 ? `<br/><b>⚠ Cluster #${p.cluster_id}</b>` : ''}`)
          .addTo(map);
      });
      mapInstance.current = map;
    }, 100);
    return () => { if (mapInstance.current) { mapInstance.current.remove(); mapInstance.current = null; } };
  }, [tab, heatData]);

  const updateStatus = async (id, status) => {
    setUpdating(id);
    try {
      await complaints.update(id, { status });
      setAll(prev => prev.map(c => c.id === id ? { ...c, status } : c));
    } catch {}
    setUpdating(null);
  };

  const filtered = allComplaints.filter(c =>
    (!filter.urgency  || c.urgency_level === filter.urgency) &&
    (!filter.status   || c.status === filter.status) &&
    (!filter.category || c.category === filter.category)
  );

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'100vh', flexDirection:'column', gap:16 }}>
      <span className="spinner" style={{ width:40, height:40, borderWidth:3 }} />
      <div style={{ color:'var(--muted)' }}>Loading dashboard...</div>
    </div>
  );

  const urgencyData  = stats ? Object.entries(stats.by_urgency).map(([k,v])  => ({ name:k, value:v })) : [];
  const categoryData = stats ? Object.entries(stats.by_category).map(([k,v]) => ({ name:k, value:v })) : [];
  const statusData   = stats ? Object.entries(stats.by_status).map(([k,v])   => ({ name:k, value:v })) : [];
  const deptData     = stats ? Object.entries(stats.by_department).map(([k,v])=> ({ name:k.replace(' Department','').replace(' Board',''), value:v })) : [];

  const statCards = [
    { label:'Total Complaints',  value: stats?.total || 0,                   icon:'📋', color:'var(--accent)' },
    { label:'Active Incidents',  value: stats?.active_incidents || 0,         icon:'🚨', color:'var(--red)' },
    { label:'Resolved',          value: stats?.by_status?.resolved || 0,      icon:'✅', color:'var(--green)' },
    { label:'Pending',           value: stats?.by_status?.pending  || 0,      icon:'⏳', color:'var(--yellow)' },
  ];

  const TT = { contentStyle:{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:8 } };

  return (
    <div style={s.page}>
      {/* ── SIDEBAR ── */}
      <aside style={s.sidebar}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
          <span style={{ fontSize:22, color:'var(--accent)' }}>⬡</span>
          <span style={s.logoText}>SmartCity</span>
        </div>
        <div style={s.adminBadge}>Admin Panel</div>
        <nav style={{ display:'flex', flexDirection:'column', gap:4, flex:1 }}>
          {[
            { id:'overview',   icon:'📊', label:'Overview'   },
            { id:'complaints', icon:'📋', label:'Complaints' },
            { id:'map',        icon:'🗺️', label:'Heatmap'    },
          ].map(item => (
            <button key={item.id}
              style={{ ...s.navItem, ...(tab===item.id ? s.navActive : {}) }}
              onClick={() => setTab(item.id)}>
              <span>{item.icon}</span><span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div style={{ borderTop:'1px solid var(--border)', paddingTop:16 }}>
          <div style={{ color:'var(--muted)', fontSize:13 }}>👤 {user?.username}</div>
          <button className="btn btn-outline"
            style={{ padding:'8px 14px', fontSize:12, marginTop:8, width:'100%', justifyContent:'center' }}
            onClick={logout}>Sign Out</button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main style={s.main}>

        {/* OVERVIEW */}
        {tab === 'overview' && (<>
          <div style={s.pageHead} className="fade-up">
            <h1 style={s.pageTitle}>Dashboard Overview</h1>
            <button className="btn btn-outline" style={{ fontSize:13 }} onClick={loadAll}>↻ Refresh</button>
          </div>

          <div style={s.statGrid} className="fade-up-2">
            {statCards.map((sc, i) => (
              <div key={i} className="card" style={{ textAlign:'center', padding:28 }}>
                <div style={{ fontSize:28, marginBottom:12 }}>{sc.icon}</div>
                <div style={{ fontFamily:'var(--font-head)', fontSize:40, fontWeight:800, color:sc.color }}>{sc.value}</div>
                <div style={{ color:'var(--muted)', fontSize:13, marginTop:4 }}>{sc.label}</div>
              </div>
            ))}
          </div>

          <div style={s.chartGrid} className="fade-up-3">
            <div className="card">
              <h3 style={s.chartTitle}>Complaints by Urgency</h3>
              <PieChart width={280} height={200}>
                <Pie data={urgencyData} cx={140} cy={100} innerRadius={50} outerRadius={80} dataKey="value">
                  {urgencyData.map((e,i) => <Cell key={i} fill={URGENCY_COLORS[e.name]||'#888'} />)}
                </Pie>
                <Tooltip {...TT} />
              </PieChart>
            </div>
            <div className="card">
              <h3 style={s.chartTitle}>By Category</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={categoryData} margin={{ top:5, right:10, left:-20, bottom:5 }}>
                  <XAxis dataKey="name" tick={{ fill:'var(--muted)', fontSize:11 }} />
                  <YAxis tick={{ fill:'var(--muted)', fontSize:11 }} />
                  <Tooltip {...TT} />
                  <Bar dataKey="value" fill="var(--accent)" radius={[4,4,0,0]} opacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="card">
              <h3 style={s.chartTitle}>By Status</h3>
              <PieChart width={280} height={200}>
                <Pie data={statusData} cx={140} cy={100} outerRadius={80} dataKey="value">
                  {statusData.map((e,i) => <Cell key={i} fill={STATUS_COLORS[e.name]||'#888'} />)}
                </Pie>
                <Tooltip {...TT} />
              </PieChart>
            </div>
            <div className="card">
              <h3 style={s.chartTitle}>Department Workload</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={deptData} layout="vertical" margin={{ top:5, right:10, left:10, bottom:5 }}>
                  <XAxis type="number" tick={{ fill:'var(--muted)', fontSize:11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fill:'var(--muted)', fontSize:10 }} width={80} />
                  <Tooltip {...TT} />
                  <Bar dataKey="value" fill="var(--accent2)" radius={[0,4,4,0]} opacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {stats?.active_incidents > 0 && (
            <div style={s.incidentAlert} className="fade-up-4">
              <span style={{ fontSize:20 }}>🚨</span>
              <div>
                <div style={{ fontWeight:700, color:'var(--red)' }}>{stats.active_incidents} Active Incident{stats.active_incidents>1?'s':''} Detected</div>
                <div style={{ color:'var(--muted)', fontSize:13, marginTop:4 }}>DBSCAN has clustered multiple complaints in the same geographic zone. Check the Heatmap tab.</div>
              </div>
            </div>
          )}
        </>)}

        {/* COMPLAINTS TABLE */}
        {tab === 'complaints' && (<>
          <div style={s.pageHead} className="fade-up">
            <h1 style={s.pageTitle}>All Complaints</h1>
            <span style={{ color:'var(--muted)', fontSize:14 }}>{filtered.length} of {allComplaints.length}</span>
          </div>

          <div style={{ display:'flex', gap:12, marginBottom:20 }} className="fade-up-2">
            {[
              { key:'urgency',  options:['','critical','high','medium','low'],                              placeholder:'All Urgency'    },
              { key:'status',   options:['','pending','assigned','in_progress','resolved'],                 placeholder:'All Status'     },
              { key:'category', options:['','Road','Water','Electricity','Sanitation','Public Safety','Health','Other'], placeholder:'All Categories' },
            ].map(f => (
              <select key={f.key} className="input" style={{ width:'auto' }}
                value={filter[f.key]}
                onChange={e => setFilter(p => ({ ...p, [f.key]: e.target.value }))}>
                {f.options.map(o => <option key={o} value={o}>{o || f.placeholder}</option>)}
              </select>
            ))}
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:12 }} className="fade-up-3">
            {filtered.length === 0 && <div style={{ textAlign:'center', color:'var(--muted)', padding:60 }}>No complaints match your filters</div>}
            {filtered.map(c => (
              <div key={c.id} className="card" style={{ display:'flex', flexDirection:'column', gap:12 }}>
                <div style={{ display:'flex', gap:16, alignItems:'flex-start' }}>
                  <div style={{ flex:1 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', fontFamily:'var(--font-head)', fontSize:15, fontWeight:700 }}>
                      <span className={`badge badge-${c.urgency_level}`}>{c.urgency_level}</span>
                      {c.title}
                      {c.cluster_id !== -1 && (
                        <span style={{ fontSize:11, fontWeight:700, color:'var(--orange)', background:'rgba(249,115,22,0.1)', border:'1px solid rgba(249,115,22,0.3)', borderRadius:20, padding:'2px 8px' }}>
                          ⚠ Cluster #{c.cluster_id}
                        </span>
                      )}
                    </div>
                    <div style={{ color:'var(--muted)', fontSize:12, marginTop:4 }}>
                      #{c.id} • {c.category} → {c.subcategory} • {c.department} • 📍 {c.location_name || `${c.latitude?.toFixed(3)}, ${c.longitude?.toFixed(3)}`}
                    </div>
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:8, flexShrink:0 }}>
                    <span className={`badge badge-${c.status}`}>{c.status}</span>
                    <div style={{ display:'flex', gap:4 }}>
                      {['pending','assigned','in_progress','resolved'].map(st => (
                        <button key={st}
                          style={{ padding:'4px 8px', fontSize:11, border:'1px solid var(--border)', borderRadius:6, background: c.status===st ? 'rgba(0,229,255,0.15)' : 'transparent', color: c.status===st ? 'var(--accent)' : 'var(--muted)', borderColor: c.status===st ? 'var(--accent)' : 'var(--border)', cursor:'pointer', fontFamily:'var(--font-body)', transition:'all 0.15s' }}
                          disabled={updating===c.id || c.status===st}
                          onClick={() => updateStatus(c.id, st)}>
                          {updating===c.id ? '...' : st.replace('_',' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <p style={{ color:'rgba(240,244,255,0.65)', fontSize:14, lineHeight:1.6 }}>{c.description}</p>
                <div style={{ display:'flex', gap:20, color:'var(--muted)', fontSize:12, paddingTop:10, borderTop:'1px solid var(--border)' }}>
                  <span>Score: <strong style={{ color:'var(--accent)' }}>{(c.urgency_score*100).toFixed(0)}%</strong></span>
                  <span>👤 {c.citizen_name || 'Anonymous'}</span>
                  <span>{new Date(c.created_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </>)}

        {/* HEATMAP */}
        {tab === 'map' && (<>
          <div style={s.pageHead} className="fade-up">
            <h1 style={s.pageTitle}>Complaint Heatmap</h1>
            <div style={{ display:'flex', gap:16 }}>
              {Object.entries(URGENCY_COLORS).map(([k,v]) => (
                <span key={k} style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:'var(--muted)', textTransform:'capitalize' }}>
                  <span style={{ width:10, height:10, borderRadius:'50%', background:v, display:'inline-block' }} />{k}
                </span>
              ))}
            </div>
          </div>
          <div style={{ borderRadius:16, overflow:'hidden', border:'1px solid var(--border)', height:560 }} className="fade-up-2">
            <div ref={mapRef} style={{ width:'100%', height:'100%' }} />
          </div>
          <p style={{ color:'var(--muted)', fontSize:13, marginTop:12 }}>
            ● Circle size = urgency score &nbsp;|&nbsp; Click markers for details &nbsp;|&nbsp; Clustered complaints are highlighted
          </p>
        </>)}

      </main>
    </div>
  );
}

const s = {
  page:         { display:'flex', minHeight:'100vh' },
  sidebar:      { width:220, background:'var(--bg2)', borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', padding:'24px 16px', position:'sticky', top:0, height:'100vh' },
  logoText:     { fontFamily:'var(--font-head)', fontSize:16, fontWeight:800, letterSpacing:'-0.02em' },
  adminBadge:   { fontSize:10, fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--accent)', background:'rgba(0,229,255,0.1)', border:'1px solid rgba(0,229,255,0.2)', borderRadius:6, padding:'3px 8px', marginBottom:32, width:'fit-content' },
  navItem:      { display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:10, border:'none', background:'transparent', color:'var(--muted)', fontFamily:'var(--font-body)', fontSize:14, fontWeight:500, cursor:'pointer', transition:'all 0.2s', textAlign:'left' },
  navActive:    { background:'rgba(0,229,255,0.1)', color:'var(--accent)' },
  main:         { flex:1, padding:'40px 48px', overflow:'auto' },
  pageHead:     { display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:32 },
  pageTitle:    { fontFamily:'var(--font-head)', fontSize:28, fontWeight:800, letterSpacing:'-0.02em' },
  statGrid:     { display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:32 },
  chartGrid:    { display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, marginBottom:24 },
  chartTitle:   { fontFamily:'var(--font-head)', fontSize:15, fontWeight:700, marginBottom:16 },
  incidentAlert:{ display:'flex', alignItems:'flex-start', gap:16, background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:12, padding:'20px 24px' },
};
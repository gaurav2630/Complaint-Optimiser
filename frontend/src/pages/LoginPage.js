import { useState } from 'react';
import { auth } from '../api';
import { useAuth } from '../AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const [mode, setMode]     = useState('login');
  const [form, setForm]     = useState({ username: '', email: '', password: '' });
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = mode === 'login'
        ? await auth.login({ username: form.username, password: form.password })
        : await auth.register(form);
      login(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Something went wrong');
    } finally { setLoading(false); }
  };

  return (
    <div style={s.page}>
      <div style={s.grid} />

      {/* LEFT */}
      <div style={s.left}>
        <div style={s.logo} className="fade-up">
          <span style={{ fontSize:28, color:'var(--accent)' }}>⬡</span>
          <span style={s.logoText}>SmartCity</span>
        </div>
        <h1 style={s.headline} className="fade-up-2">
          Citizen-powered<br />
          <span style={{ color:'var(--accent)' }}>urban intelligence</span>
        </h1>
        <p style={s.sub} className="fade-up-3">
          Report issues. Track resolution.<br />Make your city better — together.
        </p>
        <div style={s.features} className="fade-up-4">
          {[
            { icon:'🧠', text:'AI-powered urgency scoring' },
            { icon:'📍', text:'Geo-cluster incident detection' },
            { icon:'⚡', text:'Real-time admin dashboard' },
            { icon:'🌐', text:'Hindi + English support' },
          ].map((f, i) => (
            <div key={i} style={s.feature}>
              <span>{f.icon}</span>
              <span style={{ color:'rgba(240,244,255,0.7)', fontSize:14 }}>{f.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT — form */}
      <div style={s.right}>
        <div style={s.formCard} className="fade-up">
          <div style={s.tabs}>
            {['login','register'].map(m => (
              <button key={m}
                style={{ ...s.tab, ...(mode===m ? s.tabActive : {}) }}
                onClick={() => { setMode(m); setError(''); }}
              >
                {m === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} style={s.form}>
            <div style={s.field}>
              <label style={s.label}>Username</label>
              <input className="input" name="username" placeholder="Enter username"
                value={form.username} onChange={handle} required />
            </div>

            {mode === 'register' && (
              <div style={s.field}>
                <label style={s.label}>Email</label>
                <input className="input" name="email" type="email" placeholder="your@email.com"
                  value={form.email} onChange={handle} required />
              </div>
            )}

            <div style={s.field}>
              <label style={s.label}>Password</label>
              <input className="input" name="password" type="password" placeholder="••••••••"
                value={form.password} onChange={handle} required />
            </div>

            {error && <div style={s.error}>⚠ {error}</div>}

            <button className="btn btn-primary"
              style={{ width:'100%', justifyContent:'center', marginTop:8 }}
              disabled={loading}>
              {loading ? <span className="spinner" /> : mode==='login' ? 'Sign In →' : 'Create Account →'}
            </button>

            {mode === 'login' && (
              <p style={{ textAlign:'center', color:'var(--muted)', fontSize:13, marginTop:8 }}>
                Admin? Use <code style={{ color:'var(--accent)' }}>admin / admin123</code>
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

const s = {
  page:     { minHeight:'100vh', display:'flex', position:'relative', overflow:'hidden' },
  grid:     { position:'fixed', inset:0, backgroundImage:`linear-gradient(rgba(0,229,255,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(0,229,255,0.03) 1px,transparent 1px)`, backgroundSize:'60px 60px', pointerEvents:'none' },
  left:     { flex:1, padding:'64px 80px', display:'flex', flexDirection:'column', justifyContent:'center', gap:32 },
  logo:     { display:'flex', alignItems:'center', gap:12 },
  logoText: { fontFamily:'var(--font-head)', fontSize:22, fontWeight:800, letterSpacing:'-0.02em' },
  headline: { fontFamily:'var(--font-head)', fontSize:52, fontWeight:800, lineHeight:1.1, letterSpacing:'-0.03em' },
  sub:      { fontSize:17, color:'rgba(240,244,255,0.6)', lineHeight:1.7 },
  features: { display:'flex', flexDirection:'column', gap:12, marginTop:8 },
  feature:  { display:'flex', alignItems:'center', gap:12, padding:'12px 16px', background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:10 },
  right:    { width:480, display:'flex', alignItems:'center', justifyContent:'center', padding:40 },
  formCard: { width:'100%', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:20, padding:40, backdropFilter:'blur(20px)' },
  tabs:     { display:'flex', gap:4, background:'rgba(0,0,0,0.3)', borderRadius:10, padding:4, marginBottom:32 },
  tab:      { flex:1, padding:'10px', border:'none', borderRadius:8, background:'transparent', color:'var(--muted)', fontFamily:'var(--font-body)', fontSize:14, fontWeight:500, cursor:'pointer', transition:'all 0.2s' },
  tabActive:{ background:'var(--accent)', color:'#000', fontWeight:600 },
  form:     { display:'flex', flexDirection:'column', gap:20 },
  field:    { display:'flex', flexDirection:'column', gap:8 },
  label:    { fontSize:13, fontWeight:600, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.06em' },
  error:    { background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'var(--red)', padding:'10px 14px', borderRadius:8, fontSize:14 },
};
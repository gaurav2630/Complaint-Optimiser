import './index.css';
import { AuthProvider, useAuth } from './AuthContext';
import LoginPage   from './pages/LoginPage';
import CitizenPage from './pages/CitizenPage';
import AdminPage   from './pages/AdminPage';

function AppInner() {
  const { user, loading } = useAuth();

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'100vh' }}>
      <span className="spinner" style={{ width:40, height:40, borderWidth:3 }} />
    </div>
  );

  if (!user)                return <LoginPage />;
  if (user.role === 'admin') return <AdminPage />;
  return <CitizenPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
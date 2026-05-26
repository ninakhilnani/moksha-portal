import { supabase } from './supabase'

function Login() {
  const handleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    })
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>🪷 Moksha Portal</h1>
        <p style={styles.subtitle}>UMD Moksha practice video hub</p>
        <button onClick={handleLogin} style={styles.button}>
          Sign in with Google
        </button>
      </div>
    </div>
  )
}

const styles = {
  container: { display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f5f5f0', fontFamily: 'sans-serif' },
  card: { background: '#fff', padding: '2.5rem', borderRadius: '16px', border: '1px solid #e0e0d8', textAlign: 'center', width: '320px' },
  title: { fontSize: '24px', fontWeight: '500', margin: '0 0 8px' },
  subtitle: { color: '#888', fontSize: '14px', margin: '0 0 2rem' },
  button: { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', background: '#1a1a2e', color: '#fff', fontSize: '15px', cursor: 'pointer' }
}

export default Login
import { useState, useEffect } from 'react'
import { supabase } from './supabase'

function Dashboard({ session }) {
  const [profile, setProfile] = useState(null)
  const [assignments, setAssignments] = useState([])
  const [videos, setVideos] = useState([])
  const [activeTab, setActiveTab] = useState('videos')
  const [uploading, setUploading] = useState(false)
  const [selectedAssignment, setSelectedAssignment] = useState('')
  const [newAssignment, setNewAssignment] = useState({ title: '', description: '', due_date: '' })

  useEffect(() => { loadProfile(); loadAssignments(); loadVideos() }, [])

  async function loadProfile() {
    const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
    if (data) { setProfile(data) } else {
      const newProfile = { id: session.user.id, email: session.user.email, name: session.user.user_metadata.full_name, is_captain: false }
      await supabase.from('profiles').insert(newProfile)
      setProfile(newProfile)
    }
  }

  async function loadAssignments() {
    const { data } = await supabase.from('assignments').select('*').order('created_at', { ascending: false })
    setAssignments(data || [])
  }

  async function loadVideos() {
    const { data } = await supabase.from('videos').select('*, profiles(name, email), assignments(title)').order('uploaded_at', { ascending: false })
    setVideos(data || [])
  }

  async function uploadVideo(e) {
    const file = e.target.files[0]
    if (!file || !selectedAssignment) { alert('Please select an assignment first!'); return }
    setUploading(true)
    const fileName = `${session.user.id}/${Date.now()}_${file.name}`
    const { error: uploadError } = await supabase.storage.from('videos').upload(fileName, file, { cacheControl: '3600', upsert: false })
    if (uploadError) { alert('Upload failed: ' + uploadError.message); setUploading(false); return }
    const { data: { publicUrl } } = supabase.storage.from('videos').getPublicUrl(fileName)
    await supabase.from('videos').insert({ uploader_id: session.user.id, assignment_id: selectedAssignment, file_url: publicUrl, file_name: file.name })
    await supabase.from('completions').insert({ member_id: session.user.id, assignment_id: selectedAssignment, checked_off: false })
    setUploading(false)
    loadVideos()
    alert('Video uploaded successfully!')
  }

  async function createAssignment() {
    if (!newAssignment.title) { alert('Please enter a title'); return }
    await supabase.from('assignments').insert(newAssignment)
    setNewAssignment({ title: '', description: '', due_date: '' })
    loadAssignments()
  }

  async function checkOff(memberId, assignmentId) {
    await supabase.from('completions').upsert({ member_id: memberId, assignment_id: assignmentId, checked_off: true, checked_by: session.user.id, checked_at: new Date() }, { onConflict: 'member_id,assignment_id' })
    alert('Marked as complete!')
  }

  async function signOut() { await supabase.auth.signOut() }

  const tabs = ['videos', 'assignments', ...(profile?.is_captain ? ['homework'] : [])]

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.logo}>Moksha Portal</h1>
        <div style={styles.headerRight}>
          <span style={styles.userName}>{profile?.name}</span>
          {profile?.is_captain && <span style={styles.captainBadge}>Captain</span>}
          <button onClick={signOut} style={styles.signOutBtn}>Sign out</button>
        </div>
      </div>
      <div style={styles.tabBar}>
        {tabs.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{ ...styles.tab, ...(activeTab === tab ? styles.activeTab : {}) }}>
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>
      <div style={styles.content}>
        {activeTab === 'videos' && (
          <div>
            <div style={styles.card}>
              <h2 style={styles.sectionTitle}>Upload a video</h2>
              <select value={selectedAssignment} onChange={e => setSelectedAssignment(e.target.value)} style={styles.select}>
                <option value="">Select assignment...</option>
                {assignments.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
              </select>
              <label style={styles.uploadBtn}>
                {uploading ? 'Uploading...' : 'Choose video file'}
                <input type="file" accept="video/*" onChange={uploadVideo} style={{ display: 'none' }} disabled={uploading} />
              </label>
              <p style={styles.hint}>Large videos supported</p>
            </div>
            <h2 style={styles.sectionTitle}>All videos</h2>
            {videos.length === 0 && <p style={styles.empty}>No videos uploaded yet.</p>}
            {videos.map(v => (
              <div key={v.id} style={styles.videoCard}>
                <div style={styles.videoInfo}>
                  <p style={styles.videoName}>{v.file_name}</p>
                  <p style={styles.videoMeta}>{v.profiles?.name} - {v.assignments?.title} - {new Date(v.uploaded_at).toLocaleDateString()}</p>
                </div>
                <a href={v.file_url} target="_blank" rel="noreferrer" style={styles.watchBtn}>Watch</a>
              </div>
            ))}
          </div>
        )}
        {activeTab === 'assignments' && (
          <div>
            {profile?.is_captain && (
              <div style={styles.card}>
                <h2 style={styles.sectionTitle}>Create assignment</h2>
                <input placeholder="Title" value={newAssignment.title} onChange={e => setNewAssignment({ ...newAssignment, title: e.target.value })} style={styles.input} />
                <input placeholder="Description" value={newAssignment.description} onChange={e => setNewAssignment({ ...newAssignment, description: e.target.value })} style={styles.input} />
                <input type="date" value={newAssignment.due_date} onChange={e => setNewAssignment({ ...newAssignment, due_date: e.target.value })} style={styles.input} />
                <button onClick={createAssignment} style={styles.createBtn}>Create assignment</button>
              </div>
            )}
            {assignments.length === 0 && <p style={styles.empty}>No assignments yet.</p>}
            {assignments.map(a => (
              <div key={a.id} style={styles.assignmentCard}>
                <p style={styles.videoName}>{a.title}</p>
                <p style={styles.videoMeta}>{a.description}</p>
                {a.due_date && <p style={styles.dueDate}>Due: {new Date(a.due_date).toLocaleDateString()}</p>}
              </div>
            ))}
          </div>
        )}
        {activeTab === 'homework' && profile?.is_captain && (
          <div>
            <h2 style={styles.sectionTitle}>Homework submissions</h2>
            {assignments.map(a => (
              <div key={a.id} style={styles.assignmentCard}>
                <p style={styles.videoName}>{a.title}</p>
                {videos.filter(v => v.assignment_id === a.id).length === 0 && <p style={styles.empty}>No submissions yet.</p>}
                {videos.filter(v => v.assignment_id === a.id).map(v => (
                  <div key={v.id} style={styles.submissionRow}>
                    <span style={styles.videoName}>{v.profiles?.name}</span>
                    <span style={styles.videoMeta}>{v.file_name}</span>
                    <a href={v.file_url} target="_blank" rel="noreferrer" style={styles.watchBtn}>Watch</a>
                    <button onClick={() => checkOff(v.uploader_id, a.id)} style={styles.checkBtn}>Mark complete</button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const styles = {
  container: { fontFamily: 'sans-serif', minHeight: '100vh', background: '#f5f5f0' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 2rem', background: '#fff', borderBottom: '1px solid #e0e0d8' },
  logo: { fontSize: '20px', fontWeight: '500', margin: 0 },
  headerRight: { display: 'flex', alignItems: 'center', gap: '12px' },
  userName: { fontSize: '14px', color: '#555' },
  captainBadge: { background: '#e8e8f8', color: '#3C3489', padding: '2px 10px', borderRadius: '20px', fontSize: '12px' },
  signOutBtn: { padding: '6px 14px', borderRadius: '8px', border: '1px solid #ddd', background: '#fff', cursor: 'pointer', fontSize: '13px' },
  tabBar: { display: 'flex', gap: '4px', padding: '1rem 2rem 0', background: '#fff', borderBottom: '1px solid #e0e0d8' },
  tab: { padding: '8px 20px', borderRadius: '8px 8px 0 0', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '14px', color: '#888' },
  activeTab: { background: '#f5f5f0', color: '#1a1a1a', fontWeight: '500' },
  content: { padding: '2rem', maxWidth: '800px', margin: '0 auto' },
  card: { background: '#fff', border: '1px solid #e0e0d8', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' },
  sectionTitle: { fontSize: '16px', fontWeight: '500', margin: '0 0 1rem' },
  select: { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '14px', marginBottom: '10px', display: 'block' },
  input: { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '14px', marginBottom: '10px', boxSizing: 'border-box', display: 'block' },
  uploadBtn: { display: 'block', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', background: '#1a1a2e', color: '#fff', fontSize: '14px', cursor: 'pointer', textAlign: 'center', marginBottom: '8px' },
  hint: { fontSize: '12px', color: '#aaa', margin: 0 },
  videoCard: { background: '#fff', border: '1px solid #e0e0d8', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  videoInfo: { flex: 1 },
  videoName: { margin: '0 0 4px', fontWeight: '500', fontSize: '14px' },
  videoMeta: { margin: 0, fontSize: '12px', color: '#888' },
  watchBtn: { padding: '6px 16px', borderRadius: '8px', border: '1px solid #ddd', background: '#fff', fontSize: '13px', textDecoration: 'none', color: '#1a1a1a', whiteSpace: 'nowrap' },
  assignmentCard: { background: '#fff', border: '1px solid #e0e0d8', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '10px' },
  dueDate: { margin: '4px 0 0', fontSize: '12px', color: '#e87040' },
  createBtn: { padding: '10px 20px', borderRadius: '8px', border: 'none', background: '#1a1a2e', color: '#fff', fontSize: '14px', cursor: 'pointer' },
  submissionRow: { display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 0', borderTop: '1px solid #f0f0e8', flexWrap: 'wrap' },
  checkBtn: { padding: '4px 12px', borderRadius: '8px', border: '1px solid #c8e6c9', background: '#f1f8f1', color: '#2e7d32', fontSize: '12px', cursor: 'pointer' },
  empty: { color: '#aaa', fontSize: '13px', margin: '8px 0' }
}

export default Dashboard

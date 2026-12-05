import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

const seedBands = [
  { id: 'luna', name: 'Luna Seca', meta: 'Rock alternativo', color: '#9b7bff', songs: [
    { id: 's1', name: 'Ceniza', bpm: 124 }, { id: 's2', name: 'No vuelvas', bpm: 98 }, { id: 's3', name: 'La distancia', bpm: 112 }, { id: 's4', name: 'Interludio', bpm: 76 }
  ]},
  { id: 'norte', name: 'Proyecto Norte', meta: 'Sesiones acústicas', color: '#f7b267', songs: [
    { id: 's5', name: 'Mapa de sal', bpm: 86 }, { id: 's6', name: 'Cerca del río', bpm: 104 }
  ]}
]

const dbRequest = (request) => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
const openDB = () => new Promise((resolve, reject) => {
  const req = indexedDB.open('tempo-room-db', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('app', { keyPath: 'key' })
  req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error)
})
const loadState = async () => { try { const db = await openDB(); const value = await dbRequest(db.transaction('app').objectStore('app').get('state')); return value?.data || seedBands } catch { return seedBands } }
const saveState = async (bands) => { try { const db = await openDB(); const tx = db.transaction('app', 'readwrite'); tx.objectStore('app').put({ key: 'state', data: bands }) } catch { /* local fallback is enough for the session */ } }

function Icon({ name, size = 18 }) {
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>,
    play: <path d="m9 6 10 6-10 6V6Z" fill="currentColor" stroke="none" />,
    pause: <><path d="M8 6v12M16 6v12" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    back: <path d="m15 18-6-6 6-6" />,
    up: <path d="m6 14 6-6 6 6" />,
    down: <path d="m6 10 6 6 6-6" />,
    more: <><circle cx="5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1" fill="currentColor" stroke="none"/></>,
    edit: <><path d="m4 16-.8 4 4-.8L18.7 7.7a2.1 2.1 0 0 0-3-3L4 16Z"/><path d="m14.5 6.5 3 3"/></>,
    drag: <><path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" strokeWidth="3"/></>,
    speaker: <><path d="M5 10v4h3l4 3V7l-4 3H5Z"/><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/></>,
    mute: <><path d="M5 10v4h3l4 3V7l-4 3H5Z"/><path d="m17 10 4 4m0-4-4 4"/></>,
    check: <path d="m5 12 4 4L19 6" />,
    trash: <><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/></>,
    music: <><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function App() {
  const [bands, setBands] = useState([]); const [bandId, setBandId] = useState(''); const [activeSongId, setActiveSongId] = useState(''); const [userName, setUserName] = useState(() => localStorage.getItem('tempo-room-user') || 'Usuario'); const [editingProject, setEditingProject] = useState(false); const [projectForm, setProjectForm] = useState({ name: '', meta: '' }); const [playing, setPlaying] = useState(false); const [sound, setSound] = useState(true); const [beat, setBeat] = useState(0); const [dragId, setDragId] = useState(null); const [newSong, setNewSong] = useState(''); const audioRef = useRef(null); const timerRef = useRef(null)
  const band = bands.find(b => b.id === bandId) || bands[0]
  const songs = band?.songs || []
  const activeSong = songs.find(song => song.id === activeSongId) || songs[0]

  useEffect(() => { loadState().then(data => { setBands(data); setBandId(data[0]?.id || ''); setActiveSongId(data[0]?.songs[0]?.id || '') }) }, [])
  useEffect(() => { saveState(bands) }, [bands])
  useEffect(() => () => clearInterval(timerRef.current), [])
  useEffect(() => {
    if (activeSong && activeSong.id !== activeSongId) setActiveSongId(activeSong.id)
  }, [bandId, songs.length])
  useEffect(() => {
    clearInterval(timerRef.current)
    if (playing && activeSong) { timerRef.current = setInterval(() => setBeat(b => (b + 1) % 4), 60000 / activeSong.bpm) }
    return () => clearInterval(timerRef.current)
  }, [playing, activeSong?.bpm, bandId])
  useEffect(() => {
    if (!playing || !sound || !activeSong) return
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    const context = audioRef.current || new AudioContext(); audioRef.current = context
    if (context.state === 'suspended') context.resume()
    const oscillator = context.createOscillator(); const gain = context.createGain()
    oscillator.type = 'sine'; oscillator.frequency.value = beat === 0 ? 880 : 660
    gain.gain.setValueAtTime(0.0001, context.currentTime); gain.gain.exponentialRampToValueAtTime(beat === 0 ? 0.16 : 0.075, context.currentTime + 0.006); gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.075)
    oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.08)
  }, [beat, playing, sound, activeSong?.id])

  const updateBand = (fn) => setBands(current => current.map(b => b.id === band.id ? fn({ ...b, songs: b.songs.map(s => ({ ...s })) }) : b))
  const changeBpm = (id, delta) => updateBand(b => ({ ...b, songs: b.songs.map(s => s.id === id ? { ...s, bpm: Math.max(30, Math.min(240, s.bpm + delta)) } : s) }))
  const addSong = (e) => { e.preventDefault(); if (!newSong.trim()) return; updateBand(b => ({ ...b, songs: [...b.songs, { id: crypto.randomUUID(), name: newSong.trim(), bpm: 100 }] })); setNewSong('') }
  const deleteSong = (songId) => { const song = songs.find(item => item.id === songId); if (!song || !window.confirm(`¿Eliminar “${song.name}” del setlist?`)) return; updateBand(b => ({ ...b, songs: b.songs.filter(item => item.id !== songId) })); if (activeSongId === songId) { const next = songs.find(item => item.id !== songId); setActiveSongId(next?.id || ''); setPlaying(false); setBeat(0) } }
  const reorder = (targetId) => { if (!dragId || dragId === targetId) return; updateBand(b => { const list = [...b.songs]; const from = list.findIndex(s => s.id === dragId); const to = list.findIndex(s => s.id === targetId); const [item] = list.splice(from, 1); list.splice(to, 0, item); return { ...b, songs: list } }); setDragId(null) }
  const moveSong = (songId, direction) => { updateBand(b => { const list = [...b.songs]; const from = list.findIndex(song => song.id === songId); const to = from + direction; if (from < 0 || to < 0 || to >= list.length) return b; [list[from], list[to]] = [list[to], list[from]]; return { ...b, songs: list } }) }
  const togglePlay = () => { setPlaying(p => !p); setBeat(0) }
  const playSong = (songId) => { setActiveSongId(songId); setPlaying(true); setBeat(0) }
  const addBand = () => { const name = window.prompt('Nombre de la banda o proyecto'); if (!name?.trim()) return; const id = crypto.randomUUID(); setBands(b => [...b, { id, name: name.trim(), meta: 'Nuevo proyecto', color: '#72d6c0', songs: [] }]); setBandId(id) }
  const editUserName = () => { const nextName = window.prompt('¿Cómo querés que te llamemos?', userName); if (!nextName?.trim()) return; const cleanName = nextName.trim(); setUserName(cleanName); localStorage.setItem('tempo-room-user', cleanName) }
  const initials = userName.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase()
  const openProjectEditor = () => { setProjectForm({ name: band.name, meta: band.meta || '' }); setEditingProject(true) }
  const saveProject = (event) => { event.preventDefault(); if (!projectForm.name.trim()) return; updateBand(b => ({ ...b, name: projectForm.name.trim(), meta: projectForm.meta.trim() || 'Proyecto musical' })); setEditingProject(false) }
  const deleteProject = () => { if (bands.length === 1) { window.alert('Creá otro proyecto antes de eliminar este último espacio de trabajo.'); return } if (!window.confirm(`¿Eliminar “${band.name}” y todas sus canciones?`)) return; const nextBands = bands.filter(item => item.id !== band.id); const nextBand = nextBands[0]; setBands(nextBands); setBandId(nextBand.id); setActiveSongId(nextBand.songs[0]?.id || ''); setPlaying(false); setBeat(0); setEditingProject(false) }

  if (!band) return <div className="loading">Cargando tu sala…</div>
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Icon name="music" size={21}/></div><span>tempo<span className="brand-accent">room</span></span></div>
      <div className="sidebar-label">MIS PROYECTOS <button className="tiny-add" onClick={addBand}><Icon name="plus" size={15}/></button></div>
      <nav className="project-list">{bands.map(b => <button key={b.id} className={`project-item ${b.id === bandId ? 'selected' : ''}`} onClick={() => { setBandId(b.id); setPlaying(false) }}><span className="project-dot" style={{ background: b.color }}></span><span className="project-copy"><strong>{b.name}</strong><small>{b.songs.length} {b.songs.length === 1 ? 'canción' : 'canciones'}</small></span>{b.id === bandId && <Icon name="chevron" size={16}/>}</button>)}</nav>
      <button className="sidebar-foot" onClick={editUserName} title="Editar tu nombre"><span className="avatar">{initials}</span><div><strong>{userName}</strong><small>Editar tu nombre</small></div><Icon name="edit" size={15}/></button>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="crumb"><span>Mis proyectos</span><Icon name="chevron" size={14}/><b>{band.name}</b></div><button className="icon-button"><Icon name="more" size={20}/></button></header>
      <section className="content-wrap">
        <div className="hero"><div><div className="eyebrow"><span className="status-dot"></span> Proyecto activo</div><h1>{band.name}</h1><p>{band.meta} <span className="separator">•</span> Última edición hace un momento</p></div><button className="outline-button" onClick={openProjectEditor}><Icon name="edit" size={15}/> Editar proyecto</button></div>
        <div className="section-heading"><div><h2>Setlist</h2><p>Ordená tus canciones y encontrá el tempo perfecto.</p></div><span className="song-count">{songs.length} {songs.length === 1 ? 'canción' : 'canciones'}</span></div>
        <div className="song-list">{songs.map((song, index) => <div key={song.id} className={`song-row ${playing && activeSong?.id === song.id ? 'active-row' : ''}`} draggable onDragStart={() => setDragId(song.id)} onDragOver={e => e.preventDefault()} onDrop={() => reorder(song.id)}>
          <div className="drag-handle"><Icon name="drag" size={18}/></div><button className="song-play" onClick={() => activeSong?.id === song.id && playing ? togglePlay() : playSong(song.id)} aria-label={`${activeSong?.id === song.id && playing ? 'Pausar' : 'Reproducir'} ${song.name}`}><Icon name={activeSong?.id === song.id && playing ? 'pause' : 'play'} size={12}/></button><span className="song-index">{String(index + 1).padStart(2, '0')}</span><div className="song-info"><strong>{song.name}</strong></div><div className="tempo-control"><button onClick={() => changeBpm(song.id, -1)} aria-label="Bajar BPM">−</button><div><strong>{song.bpm}</strong><small>BPM</small></div><button onClick={() => changeBpm(song.id, 1)} aria-label="Subir BPM">+</button></div><div className="mobile-order"><button onClick={() => moveSong(song.id, -1)} disabled={index === 0} aria-label="Subir canción"><Icon name="up" size={14}/></button><button onClick={() => moveSong(song.id, 1)} disabled={index === songs.length - 1} aria-label="Bajar canción"><Icon name="down" size={14}/></button></div><button className="row-delete" onClick={() => deleteSong(song.id)} aria-label={`Eliminar ${song.name}`} title="Eliminar canción"><Icon name="trash" size={16}/></button>
        </div>)}
        <form className="add-song" onSubmit={addSong}><button type="submit" className="add-circle"><Icon name="plus" size={18}/></button><input value={newSong} onChange={e => setNewSong(e.target.value)} placeholder="Agregar una canción al setlist..."/><span>↵</span></form></div>
        <div className="tip"><span className="tip-icon">✦</span><div><strong>Tip de ensayo</strong><span>Arrastrá las canciones para cambiar el orden de tu setlist.</span></div></div>
      </section>
    </main>
    <aside className="player-panel"><div className="player-title"><span>METRÓNOMO</span><div className="live-indicator"><span></span> EN VIVO</div></div><div className="now-playing"><small>AHORA SUENA</small><h2>{activeSong?.name || 'Sin canciones'}</h2><div className="bpm-big"><strong>{activeSong?.bpm || 0}</strong><span>BPM</span></div></div><div className="beat-display" aria-label={`Pulso ${beat + 1}`}><div className="beat-label">PULSO <strong>{beat + 1}</strong> <span>/ 4</span></div><div className="beat-dots">{[0,1,2,3].map(i => <span key={i} className={`${beat === i ? 'current ' : ''}${i === 0 ? 'accent' : ''}`}></span>)}</div><div className="pulse-bars">{[0,1,2,3].map(i => <i key={i} className={`${beat === i ? 'lit ' : ''}${i === 0 ? 'accent' : ''}`} style={{ height: `${28 + ((i * 13) % 24)}px` }}></i>)}</div></div><div className="player-actions"><button className={`play-button ${playing ? 'is-playing' : ''}`} onClick={togglePlay}><Icon name={playing ? 'pause' : 'play'} size={22}/><span>{playing ? 'Pausar' : 'Reproducir'}</span></button><button className={`sound-button ${sound ? '' : 'muted'}`} onClick={() => setSound(s => !s)}><Icon name={sound ? 'speaker' : 'mute'} size={18}/><span>{sound ? 'Con sonido' : 'Sin sonido'}</span><Icon name="chevron" size={14}/></button></div><div className="meter-foot"><span className="meter-dot"></span><span>Compás de 4/4</span><span className="meter-separator"></span><span>{sound ? 'Sonido minimal' : 'Silencioso'}</span></div></aside>
    {editingProject && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setEditingProject(false)}><form className="project-modal" onSubmit={saveProject}><div className="modal-header"><div><span className="eyebrow">Configuración</span><h2>Editar proyecto</h2></div><button type="button" className="modal-close" onClick={() => setEditingProject(false)}>×</button></div><label>Nombre del proyecto<input autoFocus value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} /></label><label>Descripción<input value={projectForm.meta} onChange={e => setProjectForm({ ...projectForm, meta: e.target.value })} placeholder="Ej. Rock alternativo" /></label><div className="modal-danger"><button type="button" className="delete-project-button" onClick={deleteProject}><Icon name="trash" size={15}/> Eliminar proyecto</button><span>También se eliminarán todas sus canciones.</span></div><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setEditingProject(false)}>Cancelar</button><button type="submit" className="save-button">Guardar cambios</button></div></form></div>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)

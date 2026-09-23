import { useState } from 'react'
import './App.css'

function App() {
  const [note, setNote] = useState(null)
  const [loading, setLoading] = useState(false)

const loadNote = async () => {
  setLoading(true)

  try {
    const response = await fetch(
      'https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/api/get_note.php'
    )

    const data = await response.json()
    setNote(data)
  } catch (error) {
    console.error('Error loading note:', error)
  } finally {
    setLoading(false)
  }
}

  return (
    <main className="page">
      <div className="card">
        <p className="label">LEARNIFY POC</p>

        <h1>Notes Demo</h1>

        <p className="description">
          This page demonstrates how Learnify can retrieve and display note data.
        </p>

        <button onClick={loadNote}>
          {loading ? 'Loading...' : 'Load Demo Note'}
        </button>

        {note && (
          <div className="note">
            <h2>{note.title}</h2>
            <p>{note.content}</p>
          </div>
        )}
      </div>
    </main>
  )
}

export default App

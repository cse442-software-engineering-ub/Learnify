import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext } from '../../src/AuthContext'
import CreateQuiz from '../../src/pages/quizzes/creation/CreateQuiz'
import '../../src/index.css'

// Exercises the public submission callback without introducing a production test route.
createRoot(document.getElementById('root')).render(
  <MemoryRouter initialEntries={['/create-quiz']}>
    <AuthContext.Provider value={{ isAuthenticated: true, user: { user_id: 1, role: 'Student' } }}>
      <CreateQuiz onCreate={(payload) => { window.collectedQuiz = payload }} />
    </AuthContext.Provider>
  </MemoryRouter>,
)

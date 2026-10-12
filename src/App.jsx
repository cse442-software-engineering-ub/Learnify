import { HashRouter, Route, Routes } from 'react-router-dom'
import Signup from './Signup'
import Login from './Login'
import Home from './pages/home/Home'
import LandingPage from './pages/landing-page/LandingPage'
import StudyGroups from './pages/StudyGroups'
import TestPage from './test/TestPage'
import TestPage2 from './test/TestPage2'
import { AuthProvider, RequireAuth } from './AuthContext'


function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/home" element={<RequireAuth><Home /></RequireAuth>} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/study-groups" element={<RequireAuth><StudyGroups /></RequireAuth>} />
          <Route path="/study-groups/create" element={<RequireAuth><StudyGroups /></RequireAuth>} />
          <Route path="/test" element={<TestPage />} />
          <Route path="/test2" element={<TestPage2 />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  )
}

export default App

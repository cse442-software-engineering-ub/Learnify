import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import TestPage from './test/TestPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<TestPage />} />
        <Route path="/home" element={<Home />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Dashboard from './components/dashboard/Dashboard'
import TrainingDashboard from './components/training/TrainingDashboard'

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/training" element={<TrainingDashboard />} />
      </Routes>
    </Router>
  )
}

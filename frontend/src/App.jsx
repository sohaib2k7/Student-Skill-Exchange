import { Navigate, Route, Routes } from 'react-router-dom'

import DashboardLayout from './components/layout/DashboardLayout'
import ProtectedRoute from './components/layout/ProtectedRoute'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import ExploreSkills from './pages/ExploreSkills'
import MyTeachingSkills from './pages/MyTeachingSkills'
import MyLearningSkills from './pages/MyLearningSkills'
import StudentProfiles from './pages/StudentProfiles'
import ExchangeRequests from './pages/ExchangeRequests'
import LearningSessions from './pages/LearningSessions'
import Feedback from './pages/Feedback'
import Reports from './pages/Reports'
import MyProfile from './pages/MyProfile'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/students" element={<StudentProfiles />} />
          <Route path="/explore-skills" element={<ExploreSkills />} />
          <Route path="/my-teaching-skills" element={<MyTeachingSkills />} />
          <Route path="/my-learning-skills" element={<MyLearningSkills />} />
          <Route path="/student-profiles" element={<StudentProfiles />} />
          <Route path="/exchange-requests" element={<ExchangeRequests />} />
          <Route path="/learning-sessions" element={<LearningSessions />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/profile" element={<MyProfile />} />
          <Route path="/my-profile" element={<MyProfile />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

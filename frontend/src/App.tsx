import React from 'react'
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { McpProvider } from './context/McpContext'
import { ToastProvider } from './context/ToastContext'
import { Layout } from './components/Layout'
import { JoinDropDrawer } from './components/JoinDropDrawer'
import { McpStatusPanel } from './components/McpStatusPanel'
import { AuthModal } from './components/AuthModal'
import { ToastContainer } from './components/ToastContainer'
import { DashboardPage } from './pages/DashboardPage'
import { CampusDropsPage } from './pages/CampusDropsPage'
import { CraveAiPage } from './pages/CraveAiPage'
import { SavingsPage } from './pages/SavingsPage'
import { CampusPulsePage } from './pages/CampusPulsePage'
import { IntelligencePage } from './pages/IntelligencePage'
import { ProfilePage } from './pages/ProfilePage'

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <McpProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/campus-drops" element={<CampusDropsPage />} />
                <Route path="/crave-ai" element={<CraveAiPage />} />
                <Route path="/savings" element={<SavingsPage />} />
                <Route path="/campus-pulse" element={<CampusPulsePage />} />
                <Route path="/ai-engine" element={<IntelligencePage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
            <JoinDropDrawer />
            <McpStatusPanel />
            <AuthModal />
            <ToastContainer />
          </BrowserRouter>
        </McpProvider>
      </AuthProvider>
    </ToastProvider>
  )
}

export default App

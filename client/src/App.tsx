import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { JoinInvitePage } from './pages/JoinInvitePage';
import { WorkspacesPage } from './pages/WorkspacesPage';
import { DemoWorkspacePage } from './pages/DemoWorkspacePage';
import { GroupWorkspacePage } from './pages/GroupWorkspacePage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/login" element={<AuthPage defaultMode="login" />} />
          <Route path="/register" element={<AuthPage defaultMode="register" />} />
          <Route path="/join/:code" element={<JoinInvitePage />} />
          <Route path="/workspaces" element={<WorkspacesPage />} />
          <Route path="/demo" element={<DemoWorkspacePage />} />
          <Route path="/g/:slug" element={<GroupWorkspacePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

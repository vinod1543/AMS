import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import CreateAssignment from './pages/CreateAssignment';
import EditAssignment from './pages/EditAssignment';
import AssignmentView from './pages/AssignmentView';
import SubmissionsView from './pages/SubmissionsView';
import AssignmentHandwritingAnalysis from './pages/AssignmentHandwritingAnalysis';
import BulkGradingDashboard from './components/BulkGradingDashboard';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-gray-50">
          <Navbar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route 
              path="/dashboard" 
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/profile" 
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/create-assignment" 
              element={
                <ProtectedRoute requireRole="teacher">
                  <CreateAssignment />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/edit-assignment/:id" 
              element={
                <ProtectedRoute requireRole="teacher">
                  <EditAssignment />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/assignment/:id" 
              element={
                <ProtectedRoute>
                  <AssignmentView />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/assignment/:id/submissions" 
              element={
                <ProtectedRoute requireRole="teacher">
                  <SubmissionsView />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/assignment/:id/handwriting-analysis" 
              element={
                <ProtectedRoute requireRole="teacher">
                  <AssignmentHandwritingAnalysis />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/assignment/:id/grading" 
              element={
                <ProtectedRoute requireRole="teacher">
                  <BulkGradingDashboard />
                </ProtectedRoute>
              } 
            />
          </Routes>
          
          {/* Toast Notifications */}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#363636',
                color: '#fff',
              },
              success: {
                duration: 3000,
                theme: {
                  primary: 'green',
                  secondary: 'black',
                },
              },
              error: {
                duration: 5000,
                theme: {
                  primary: 'red',
                  secondary: 'black',
                },
              },
            }}
          />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
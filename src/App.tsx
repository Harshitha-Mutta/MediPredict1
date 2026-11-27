import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth } from './firebase';
import { LoginView } from './components/LoginView';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { PatientManagementView } from './components/PatientManagementView';
import { AddPatientView } from './components/AddPatientView';
import { RiskPredictionsView } from './components/RiskPredictionsView';
import { CareCoordinationView } from './components/CareCoordinationView';
import { DischargeSummaryView } from './components/DischargeSummaryView';
import { LogOut, User as UserIcon } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentView, setCurrentView] = useState('dashboard');
  const [highRiskCount, setHighRiskCount] = useState(0);
  const [prefilledPatientId, setPrefilledPatientId] = useState<string | undefined>();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      fetch('/api/stats')
        .then((res) => res.json())
        .then((data) => {
          if (data?.summary?.highRiskPatients !== undefined) {
            setHighRiskCount(data.summary.highRiskPatients);
          }
        })
        .catch((err) => console.error('Failed to load stats for badge:', err));
    }
  }, [currentView, user]);

  if (authLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-900">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-slate-300 font-medium text-sm">Authenticating session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const handleSelectPatient = (patientId: string) => {
    setCurrentView('patients');
  };

  const handleAddNewAdmission = (patientId: string) => {
    setPrefilledPatientId(patientId);
    setCurrentView('add-patient');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 font-sans antialiased text-slate-800">
      {/* Consistent Left Sidebar */}
      <Sidebar 
        currentView={currentView} 
        setCurrentView={(v) => {
          if (v !== 'add-patient') setPrefilledPatientId(undefined);
          setCurrentView(v);
        }} 
        highRiskCount={highRiskCount} 
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar with User Email & Sign Out */}
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Hospital Care Coordinator:</span>
            <span className="text-sm font-bold text-slate-800">{user.email}</span>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="flex items-center space-x-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </header>

        <main className="flex-1 flex flex-col overflow-hidden">
          {currentView === 'dashboard' && (
            <DashboardView 
              onNavigate={setCurrentView} 
              onSelectPatient={handleSelectPatient} 
            />
          )}
          {currentView === 'patients' && (
            <PatientManagementView 
              onSelectPatient={handleSelectPatient}
              onAddNewAdmission={handleAddNewAdmission}
            />
          )}
          {currentView === 'add-patient' && (
            <AddPatientView 
              prefilledPatientId={prefilledPatientId}
              onSuccess={() => setCurrentView('predictions')} 
            />
          )}
          {currentView === 'predictions' && (
            <RiskPredictionsView 
              onNavigate={setCurrentView} 
              onSelectPatient={handleSelectPatient} 
            />
          )}
          {currentView === 'coordination' && (
            <CareCoordinationView />
          )}
          {currentView === 'discharge' && (
            <DischargeSummaryView />
          )}
        </main>
      </div>
    </div>
  );
}

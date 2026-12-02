import React, { Component, ErrorInfo, ReactNode, useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth } from './firebase';
import { getDashboardStats } from './services/firestoreService';
import { LoginView } from './components/LoginView';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { PatientManagementView } from './components/PatientManagementView';
import { AddPatientView } from './components/AddPatientView';
import { RiskPredictionsView } from './components/RiskPredictionsView';
import { CareCoordinationView } from './components/CareCoordinationView';
import { DischargeSummaryView } from './components/DischargeSummaryView';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendlyMessage = `Database access error (${parsed.operationType || 'read/write'} on ${parsed.path || 'Firestore'}): ${parsed.error}`;
        }
      } catch {
        // Keep raw error message when not JSON
      }

      return (
        <div className="flex h-screen w-screen items-center justify-center bg-slate-100 p-6">
          <div className="max-w-lg w-full bg-white border border-red-200 rounded-2xl shadow-lg p-6 space-y-4">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold text-slate-900">Something went wrong</h2>
            </div>
            <p className="text-sm text-slate-600 break-words">{friendlyMessage}</p>
            <button
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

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
    let active = true;
    if (user) {
      getDashboardStats()
        .then((data) => {
          if (active && data?.summary?.highRiskPatients !== undefined) {
            setHighRiskCount(data.summary.highRiskPatients);
          }
        })
        .catch((err) => console.error('Failed to load stats for badge:', err));
    }
    return () => {
      active = false;
    };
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
    return (
      <ErrorBoundary>
        <LoginView />
      </ErrorBoundary>
    );
  }

  const handleSelectPatient = (_patientId: string) => {
    setCurrentView('patients');
  };

  const handleAddNewAdmission = (patientId: string) => {
    setPrefilledPatientId(patientId);
    setCurrentView('add-patient');
  };

  return (
    <ErrorBoundary>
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
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Hospital Care Coordinator:
              </span>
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
                onCancel={() => {
                  setPrefilledPatientId(undefined);
                  setCurrentView('patients');
                }}
                onSuccess={(_patientId, shouldPredict) => {
                  setPrefilledPatientId(undefined);
                  setCurrentView(shouldPredict ? 'predictions' : 'patients');
                }}
              />
            )}
            {currentView === 'predictions' && (
              <RiskPredictionsView
                onNavigate={setCurrentView}
                onSelectPatient={handleSelectPatient}
              />
            )}
            {currentView === 'coordination' && <CareCoordinationView />}
            {currentView === 'discharge' && <DischargeSummaryView />}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  );
}

import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import { auth } from '../firebase';
import { Stethoscope, Lock, Mail, ShieldAlert } from 'lucide-react';

const STATIC_EMAIL = 'admin@gmail.com';
const STATIC_PASSWORD = 'admin123';

export const LoginView: React.FC = () => {
  const [email, setEmail] = useState(STATIC_EMAIL);
  const [password, setPassword] = useState(STATIC_PASSWORD);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (
      email.trim().toLowerCase() !== STATIC_EMAIL ||
      password !== STATIC_PASSWORD
    ) {
      setError(
        `Invalid credentials. Please sign in with ${STATIC_EMAIL} and password ${STATIC_PASSWORD}.`
      );
      return;
    }

    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, STATIC_EMAIL, STATIC_PASSWORD);
    } catch (err: any) {
      if (
        err?.code === 'auth/user-not-found' ||
        err?.code === 'auth/invalid-credential'
      ) {
        try {
          await createUserWithEmailAndPassword(
            auth,
            STATIC_EMAIL,
            STATIC_PASSWORD
          );
          return;
        } catch (createErr: any) {
          setError(
            createErr?.message ||
              'Authentication failed. Please ensure Email/Password sign-in is enabled in Firebase Authentication.'
          );
        }
      } else {
        setError(
          err?.message || 'Authentication failed. Please check credentials.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-slate-900 p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 bg-blue-600 rounded-2xl mx-auto flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
            <Stethoscope className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            MediPredict
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Hospital Readmission & Care Coordination Assistant
          </p>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Static Email / Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
              Clinician Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@gmail.com"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-800"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-700">
              Care Coordinator Credentials
            </p>
            <p className="mt-0.5">
              Email: <span className="font-mono font-bold text-slate-900">admin@gmail.com</span> · Password:{' '}
              <span className="font-mono font-bold text-slate-900">admin123</span>
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2"
          >
            {loading ? 'Authenticating...' : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Users,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Activity,
  Building2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { getDashboardStats } from '../services/firestoreService';

interface DashboardProps {
  onNavigate: (view: string) => void;
  onSelectPatient: (patientId: string) => void;
}

export const DashboardView: React.FC<DashboardProps> = ({ onNavigate }) => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getDashboardStats()
      .then((data) => {
        if (active) {
          setStats(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load stats:', err);
        if (active) {
          setError(err?.message || 'Failed to load hospital statistics.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 font-medium">Loading hospital overview...</p>
        </div>
      </div>
    );
  }

  const summary = stats?.summary || {
    totalPatients: 0,
    highRiskPatients: 0,
    mediumRiskPatients: 0,
    lowRiskPatients: 0,
    pendingFollowups: 0,
  };

  const riskDistribution = stats?.riskDistribution || [];
  const monthlyTrends = stats?.monthlyTrends || [];
  const departmentOverview = stats?.departmentOverview || [];
  const recentActivities = stats?.recentActivities || [];

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Hospital Care Dashboard</h2>
          <p className="text-sm text-slate-600 mt-1">
            Real-time 30-day readmission risk analytics and care coordination overview.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('add-patient')}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-md transition flex items-center gap-2"
          >
            <Users className="w-4 h-4" /> Add New Patient / Admission
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* 4 Important Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Patients</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-1">{summary.totalPatients}</h3>
            <p className="text-xs text-slate-500 mt-1">Active hospital registry</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">High Risk ( &gt;60% )</p>
            <h3 className="text-3xl font-bold text-rose-600 mt-1">{summary.highRiskPatients}</h3>
            <p className="text-xs text-rose-500 mt-1">Requires immediate review</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Medium Risk ( 30-60% )</p>
            <h3 className="text-3xl font-bold text-amber-600 mt-1">{summary.mediumRiskPatients}</h3>
            <p className="text-xs text-amber-500 mt-1">Monitor care plan</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Pending Follow-ups</p>
            <h3 className="text-3xl font-bold text-emerald-600 mt-1">{summary.pendingFollowups}</h3>
            <p className="text-xs text-emerald-500 mt-1">Scheduled coordinator tasks</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Charts Section: A. Readmission Trends & B. Risk Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* A. Readmission Trends */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">30-Day Readmission Trends (%)</h3>
              <p className="text-xs text-slate-500">Monthly benchmark trajectory (illustrative baseline)</p>
            </div>
            <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg">
              Target &lt; 15%
            </span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} domain={[10, 25]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', color: '#fff', borderRadius: '12px', border: 'none' }}
                />
                <Line
                  type="monotone"
                  dataKey="readmissionRate"
                  stroke="#2563eb"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#2563eb' }}
                  activeDot={{ r: 8 }}
                  name="Readmission Rate (%)"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* B. Risk Distribution */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Risk Level Distribution</h3>
            <p className="text-xs text-slate-500">Current patient population stratification</p>
          </div>
          <div className="h-56 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={riskDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {riskDistribution.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 pt-2 border-t border-slate-100">
            {riskDistribution.map((item: any) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></span>
                  <span className="font-medium text-slate-700">{item.name}</span>
                </div>
                <span className="font-bold text-slate-900">{item.value} patients</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* C. Department Overview & D. Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* C. Department Overview */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-600" /> Department Admission Overview
            </h3>
            <span className="text-xs text-slate-500 font-medium">Active admissions</span>
          </div>
          <div className="space-y-4">
            {departmentOverview.map((dept: any) => (
              <div key={dept.department} className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                    {dept.department.charAt(0)}
                  </div>
                  <span className="font-semibold text-slate-800 text-sm">{dept.department}</span>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 shadow-2xs">
                    {dept.count} admissions
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* D. Recent Activities */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600" /> Recent Clinical Activities
            </h3>
            <span className="text-xs text-slate-500 font-medium">Live registry log</span>
          </div>
          <div className="space-y-3">
            {recentActivities.map((act: any) => (
              <div key={act.id} className="flex items-start space-x-3 p-3 bg-slate-50 rounded-xl text-sm">
                <div className="w-2 h-2 rounded-full bg-blue-600 mt-2 shrink-0"></div>
                <div className="flex-1">
                  <p className="text-slate-800 font-medium text-xs leading-relaxed">{act.text}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{act.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

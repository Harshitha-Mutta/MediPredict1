import React, { useEffect, useState } from 'react';
import {
  Search,
  Filter,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Edit3,
  X,
} from 'lucide-react';
import {
  getPatientsWithLatest,
  getPatientProfile,
  updatePatientDetails,
} from '../services/firestoreService';

interface PatientManagementProps {
  onSelectPatient: (patientId: string) => void;
  onAddNewAdmission: (patientId: string) => void;
}

export const PatientManagementView: React.FC<PatientManagementProps> = ({
  onAddNewAdmission,
}) => {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('All');

  // Selected patient modal state
  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    dateOfBirth: '',
    gender: '',
    phone: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadPatients = () => {
    setLoading(true);
    getPatientsWithLatest()
      .then((data) => {
        setPatients(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load patients:', err);
        setError(err?.message || 'Failed to load patient records.');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const handleViewProfile = (patientId: string) => {
    setLoadingProfile(true);
    getPatientProfile(patientId)
      .then((data) => {
        setSelectedProfile(data);
        setEditForm({
          name: data.name,
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          phone: data.phone,
        });
        setLoadingProfile(false);
      })
      .catch((err) => {
        console.error('Failed to load profile:', err);
        setError(err?.message || 'Failed to load patient profile.');
        setLoadingProfile(false);
      });
  };

  const handleUpdatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile) return;
    setSavingEdit(true);

    try {
      const updated = await updatePatientDetails(
        selectedProfile.patientId,
        editForm
      );
      setSelectedProfile({ ...selectedProfile, ...updated });
      setIsEditModalOpen(false);
      loadPatients();
    } catch (err: any) {
      console.error('Failed to update patient:', err);
      setError(err?.message || 'Failed to update patient profile.');
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredPatients = patients.filter((patient) => {
    const matchesSearch =
      patient.patientId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (patient.latestAdmission &&
        patient.latestAdmission.diagnosis
          .toLowerCase()
          .includes(searchQuery.toLowerCase()));

    const riskCategory = patient.latestPrediction?.riskCategory || 'Low Risk';
    const matchesRisk = riskFilter === 'All' || riskCategory === riskFilter;

    return matchesSearch && matchesRisk;
  });

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Patient Management Registry
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Search patient records, manage repeat admissions, and review
            readmission risk history.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Patient ID, Name, or Diagnosis..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-800"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-semibold text-slate-600">
            Risk Filter:
          </span>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="All">All Risk Levels</option>
            <option value="High Risk">High Risk (&gt;60%)</option>
            <option value="Medium Risk">Medium Risk (30-60%)</option>
            <option value="Low Risk">Low Risk (&lt;30%)</option>
          </select>
        </div>
      </div>

      {/* Patient Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-4 px-6">Patient ID</th>
                <th className="py-4 px-6">Patient Name</th>
                <th className="py-4 px-6">Age / Gender</th>
                <th className="py-4 px-6">Latest Admission</th>
                <th className="py-4 px-6">Primary Diagnosis</th>
                <th className="py-4 px-6">30-Day Risk Level</th>
                <th className="py-4 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-slate-500 font-medium"
                  >
                    Loading patient records...
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-slate-500 font-medium"
                  >
                    No matching patient records found.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => {
                  const admission = patient.latestAdmission;
                  const prediction = patient.latestPrediction;
                  const riskCategory = prediction?.riskCategory || 'Low Risk';
                  const riskScore = prediction?.riskScore ?? 15;

                  const riskBadgeColor =
                    riskCategory === 'High Risk'
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : riskCategory === 'Medium Risk'
                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                        : 'bg-emerald-100 text-emerald-800 border-emerald-200';

                  const age = Math.max(
                    0,
                    new Date().getFullYear() -
                      new Date(patient.dateOfBirth).getFullYear()
                  );

                  return (
                    <tr
                      key={patient.patientId}
                      className="hover:bg-slate-50/80 transition"
                    >
                      <td className="py-4 px-6 font-mono font-bold text-blue-600">
                        {patient.patientId}
                      </td>
                      <td className="py-4 px-6 font-semibold text-slate-900">
                        {patient.name}
                      </td>
                      <td className="py-4 px-6 text-slate-600">
                        {age} yrs, {patient.gender}
                      </td>
                      <td className="py-4 px-6 text-slate-600">
                        {admission ? admission.admissionDate : 'No Admission'}
                      </td>
                      <td className="py-4 px-6 text-slate-800 font-medium">
                        {admission ? admission.diagnosis : 'N/A'}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${riskBadgeColor}`}
                        >
                          {riskCategory === 'High Risk' && (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          )}
                          {riskCategory === 'Medium Risk' && (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {riskCategory === 'Low Risk' && (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {riskCategory} ({riskScore}%)
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right space-x-2">
                        <button
                          onClick={() => handleViewProfile(patient.patientId)}
                          disabled={loadingProfile}
                          className="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium text-xs rounded-lg transition"
                        >
                          View Profile
                        </button>
                        <button
                          onClick={() => onAddNewAdmission(patient.patientId)}
                          className="px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium text-xs rounded-lg transition"
                        >
                          + New Admission
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patient Profile & History Modal */}
      {selectedProfile && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-lg text-white">
                  {selectedProfile.patientId}
                </div>
                <div>
                  <h3 className="text-xl font-bold">{selectedProfile.name}</h3>
                  <p className="text-xs text-slate-400">
                    DOB: {selectedProfile.dateOfBirth} | Gender:{' '}
                    {selectedProfile.gender} | Phone: {selectedProfile.phone}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsEditModalOpen(true)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 transition"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                </button>
                <button
                  onClick={() => setSelectedProfile(null)}
                  className="p-2 text-slate-400 hover:text-white rounded-lg transition"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Modal Body: Admission History (Repeat Patient Management) */}
            <div className="p-6 overflow-y-auto flex-1 space-y-6 bg-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    Admission History & Records
                  </h4>
                  <p className="text-xs text-slate-500">
                    All historical admissions are preserved independently with
                    distinct risk predictions.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const pid = selectedProfile.patientId;
                    setSelectedProfile(null);
                    onAddNewAdmission(pid);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-md transition flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add New Admission
                </button>
              </div>

              {selectedProfile.admissions?.length === 0 ? (
                <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500">
                  No admission records found for this patient.
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedProfile.admissions.map((adm: any) => (
                    <div
                      key={adm.admissionId}
                      className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                        <div className="flex items-center space-x-3">
                          <span className="px-3 py-1 bg-slate-100 font-mono font-bold text-slate-800 text-xs rounded-lg">
                            {adm.admissionId}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {adm.department} Dept
                          </span>
                          <span className="text-xs text-slate-500">
                            ({adm.admissionDate} to {adm.dischargeDate},{' '}
                            {adm.lengthOfStay} days)
                          </span>
                        </div>
                        {adm.prediction && (
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold border ${
                              adm.prediction.riskCategory === 'High Risk'
                                ? 'bg-rose-100 text-rose-800 border-rose-200'
                                : adm.prediction.riskCategory === 'Medium Risk'
                                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                                  : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {adm.prediction.riskCategory} (
                            {adm.prediction.riskScore}%)
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="bg-slate-50 p-3.5 rounded-xl space-y-1.5">
                          <p>
                            <strong className="text-slate-700">
                              Primary Diagnosis:
                            </strong>{' '}
                            <span className="text-slate-900 font-medium">
                              {adm.diagnosis}
                            </span>
                          </p>
                          <p>
                            <strong className="text-slate-700">
                              Secondary Diagnoses:
                            </strong>{' '}
                            <span className="text-slate-900">
                              {adm.secondaryDiagnoses}
                            </span>
                          </p>
                          <p>
                            <strong className="text-slate-700">
                              Prior Inpatient Stays:
                            </strong>{' '}
                            <span className="text-slate-900">
                              {adm.numberInpatient}
                            </span>
                          </p>
                          <p>
                            <strong className="text-slate-700">
                              Prior ER Visits:
                            </strong>{' '}
                            <span className="text-slate-900">
                              {adm.numberEmergency}
                            </span>
                          </p>
                        </div>
                        <div className="bg-slate-50 p-3.5 rounded-xl space-y-1.5">
                          <p>
                            <strong className="text-slate-700">
                              Medication Count:
                            </strong>{' '}
                            <span className="text-slate-900 font-medium">
                              {adm.numMedications} active
                            </span>
                          </p>
                          <p>
                            <strong className="text-slate-700">
                              Medications:
                            </strong>{' '}
                            <span className="text-slate-900">
                              {adm.medicationDetails}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Prediction Contributing Factors */}
                      {adm.prediction && (
                        <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-100">
                          <p className="text-xs font-bold text-blue-900 mb-1">
                            AI Risk Contributing Factors:
                          </p>
                          <ul className="list-disc list-inside text-xs text-blue-800 space-y-1">
                            {adm.prediction.contributingFactors.map(
                              (f: string, i: number) => (
                                <li key={i}>{f}</li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Patient Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                Edit Patient Details
              </h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdatePatient} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Patient Name
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={editForm.dateOfBirth}
                  onChange={(e) =>
                    setEditForm({ ...editForm, dateOfBirth: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Gender
                </label>
                <select
                  value={editForm.gender}
                  onChange={(e) =>
                    setEditForm({ ...editForm, gender: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Contact Phone
                </label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) =>
                    setEditForm({ ...editForm, phone: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-medium rounded-xl hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 shadow-md"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

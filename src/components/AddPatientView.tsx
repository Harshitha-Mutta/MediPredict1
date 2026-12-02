import React, { useEffect, useState } from 'react';
import {
  Upload,
  FileText,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Stethoscope,
  Sparkles,
} from 'lucide-react';
import {
  createPatientWithAdmission,
  createAdmissionForExistingPatient,
  extractDocumentInfo,
  getPatientProfile,
} from '../services/firestoreService';

interface AddPatientProps {
  onSuccess: (patientId: string, shouldPredict: boolean) => void;
  onCancel?: () => void;
  prefilledPatientId?: string;
}

export const AddPatientView: React.FC<AddPatientProps> = ({
  onSuccess,
  onCancel,
  prefilledPatientId,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'manual'>(
    prefilledPatientId ? 'manual' : 'upload'
  );
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Document upload state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isVerified, setIsVerified] = useState(false);

  // Manual form state (used for both new patient or new admission)
  const [formData, setFormData] = useState({
    patientId: prefilledPatientId || '',
    isExistingPatient: !!prefilledPatientId,
    name: '',
    dateOfBirth: '1965-05-14',
    gender: 'Female',
    phone: '',
    admissionDate: new Date().toISOString().split('T')[0],
    dischargeDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0],
    diagnosis: '',
    secondaryDiagnoses: '',
    department: 'Cardiology',
    lengthOfStay: 5,
    numberInpatient: 0,
    numberEmergency: 0,
    numMedications: 5,
    medicationDetails: '',
  });

  useEffect(() => {
    if (prefilledPatientId) {
      getPatientProfile(prefilledPatientId)
        .then((profile) => {
          setFormData((prev) => ({
            ...prev,
            patientId: profile.patientId,
            isExistingPatient: true,
            name: profile.name,
            dateOfBirth: profile.dateOfBirth,
            gender: profile.gender,
            phone: profile.phone,
            numberInpatient: profile.admissions?.length || prev.numberInpatient,
          }));
          setActiveTab('manual');
        })
        .catch((err) => {
          console.error('Failed to prefill existing patient:', err);
        });
    }
  }, [prefilledPatientId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadedFile(e.target.files[0]);
      setError('');
    }
  };

  const handleDocumentUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedFile) {
      setError(
        'Please select a discharge summary PDF or medical document to upload.'
      );
      return;
    }

    setExtracting(true);
    setError('');

    try {
      const result = await extractDocumentInfo(uploadedFile);
      const ext = result?.extractedData || {};
      setFormData((prev) => ({
        ...prev,
        name: ext.patientName || prev.name,
        gender: ext.gender || prev.gender,
        diagnosis: ext.diagnosis || prev.diagnosis,
        admissionDate: ext.admissionDate || prev.admissionDate,
        dischargeDate: ext.dischargeDate || prev.dischargeDate,
        lengthOfStay: ext.lengthOfStay || prev.lengthOfStay,
        numberInpatient:
          ext.numberInpatient !== undefined
            ? ext.numberInpatient
            : prev.numberInpatient,
        numberEmergency:
          ext.numberEmergency !== undefined
            ? ext.numberEmergency
            : prev.numberEmergency,
        numMedications:
          ext.numMedications !== undefined
            ? ext.numMedications
            : prev.numMedications,
        medicationDetails:
          Array.isArray(ext.medications) && ext.medications.length > 0
            ? ext.medications.join(', ')
            : prev.medicationDetails,
      }));
      setIsVerified(true);
    } catch (err: any) {
      setError(err?.message || 'Document upload and extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSavePatient = async (shouldPredict: boolean) => {
    setError('');
    setSuccessMsg('');

    if (!formData.name.trim()) {
      setError('Please enter the patient name before saving.');
      return;
    }
    if (!formData.diagnosis.trim()) {
      setError('Please enter the primary diagnosis before saving.');
      return;
    }

    setLoading(true);

    try {
      const admissionPayload = {
        admissionDate: formData.admissionDate,
        dischargeDate: formData.dischargeDate,
        diagnosis: formData.diagnosis,
        secondaryDiagnoses: formData.secondaryDiagnoses || 'None',
        department: formData.department,
        lengthOfStay: Number(formData.lengthOfStay) || 0,
        numberInpatient: Number(formData.numberInpatient) || 0,
        numberEmergency: Number(formData.numberEmergency) || 0,
        numMedications: Number(formData.numMedications) || 0,
        medicationDetails:
          formData.medicationDetails || 'Standard supportive care',
      };

      let targetPatientId = formData.patientId;

      if (formData.isExistingPatient && formData.patientId) {
        await createAdmissionForExistingPatient(
          formData.patientId,
          admissionPayload,
          {
            shouldPredict,
            uploadedFileName: uploadedFile?.name,
          }
        );
      } else {
        const created = await createPatientWithAdmission(
          {
            name: formData.name,
            dateOfBirth: formData.dateOfBirth,
            gender: formData.gender,
            phone: formData.phone || 'Not provided',
          },
          admissionPayload,
          {
            shouldPredict,
            uploadedFileName: uploadedFile?.name,
          }
        );
        targetPatientId = created.patient.patientId;
      }

      setSuccessMsg(
        'Patient and admission information successfully saved to Firestore!'
      );
      setTimeout(() => {
        onSuccess(targetPatientId, shouldPredict);
      }, 900);
    } catch (err: any) {
      setError(err?.message || 'An error occurred while saving to Firestore.');
    } finally {
      setLoading(false);
    }
  };

  // Shared form render helper ensuring uploaded verification form and manual entry form are identical
  const renderPatientAdmissionForm = () => (
    <div className="space-y-6">
      {formData.isExistingPatient && formData.patientId && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-xs font-medium">
          Adding a new admission for existing patient{' '}
          <span className="font-mono font-bold">{formData.patientId}</span> (
          {formData.name}). Previous admission history will be preserved.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
        {/* Patient Information Section */}
        <div className="space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
          <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-blue-600" /> Patient
            Information
          </h4>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Patient Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Arthur Pendelton"
              value={formData.name}
              disabled={formData.isExistingPatient}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                value={formData.dateOfBirth}
                disabled={formData.isExistingPatient}
                onChange={(e) =>
                  setFormData({ ...formData, dateOfBirth: e.target.value })
                }
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Gender
              </label>
              <select
                value={formData.gender}
                disabled={formData.isExistingPatient}
                onChange={(e) =>
                  setFormData({ ...formData, gender: e.target.value })
                }
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Contact Phone
            </label>
            <input
              type="text"
              placeholder="(555) 123-4567"
              value={formData.phone}
              disabled={formData.isExistingPatient}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
            />
          </div>
        </div>

        {/* Admission Information Section */}
        <div className="space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
          <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" /> Admission
            Information
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Admission Date
              </label>
              <input
                type="date"
                value={formData.admissionDate}
                onChange={(e) =>
                  setFormData({ ...formData, admissionDate: e.target.value })
                }
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Discharge Date
              </label>
              <input
                type="date"
                value={formData.dischargeDate}
                onChange={(e) =>
                  setFormData({ ...formData, dischargeDate: e.target.value })
                }
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Primary Diagnosis *
            </label>
            <input
              type="text"
              placeholder="e.g. Congestive Heart Failure"
              value={formData.diagnosis}
              onChange={(e) =>
                setFormData({ ...formData, diagnosis: e.target.value })
              }
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Secondary Diagnoses
            </label>
            <input
              type="text"
              placeholder="e.g. Type 2 Diabetes, Hypertension"
              value={formData.secondaryDiagnoses}
              onChange={(e) =>
                setFormData({ ...formData, secondaryDiagnoses: e.target.value })
              }
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Department
            </label>
            <select
              value={formData.department}
              onChange={(e) =>
                setFormData({ ...formData, department: e.target.value })
              }
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
            >
              <option value="Cardiology">Cardiology</option>
              <option value="Medicine">Medicine</option>
              <option value="Endocrinology">Endocrinology</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>
      </div>

      {/* Clinical Risk Features */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm bg-slate-50 p-5 rounded-2xl border border-slate-200">
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Length of Stay (Days)
          </label>
          <input
            type="number"
            min={0}
            value={formData.lengthOfStay}
            onChange={(e) =>
              setFormData({ ...formData, lengthOfStay: Number(e.target.value) })
            }
            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Prior Inpatient Stays
          </label>
          <input
            type="number"
            min={0}
            value={formData.numberInpatient}
            onChange={(e) =>
              setFormData({
                ...formData,
                numberInpatient: Number(e.target.value),
              })
            }
            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Prior ER Visits
          </label>
          <input
            type="number"
            min={0}
            value={formData.numberEmergency}
            onChange={(e) =>
              setFormData({
                ...formData,
                numberEmergency: Number(e.target.value),
              })
            }
            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Medication Count
          </label>
          <input
            type="number"
            min={0}
            value={formData.numMedications}
            onChange={(e) =>
              setFormData({
                ...formData,
                numMedications: Number(e.target.value),
              })
            }
            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
          Medication Details
        </label>
        <textarea
          rows={2}
          value={formData.medicationDetails}
          onChange={(e) =>
            setFormData({ ...formData, medicationDetails: e.target.value })
          }
          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 text-sm"
          placeholder="List active prescriptions and dosages..."
        />
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-5 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl transition"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={() => handleSavePatient(false)}
          disabled={loading}
          className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-xl transition"
        >
          Save Patient
        </button>
        <button
          type="button"
          onClick={() => handleSavePatient(true)}
          disabled={loading}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md transition flex items-center gap-2"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Save & Predict Risk
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-8 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Add Patient & Document Intake
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Upload medical discharge summaries for AI extraction or enter patient
          admission details manually.
        </p>
      </div>

      {/* Two Clear Options Tabs */}
      <div className="flex space-x-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs max-w-lg">
        <button
          onClick={() => setActiveTab('upload')}
          className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-xl text-sm font-semibold transition ${
            activeTab === 'upload'
              ? 'bg-blue-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>Upload Document (AI OCR)</span>
        </button>
        <button
          onClick={() => setActiveTab('manual')}
          className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-xl text-sm font-semibold transition ${
            activeTab === 'manual'
              ? 'bg-blue-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Manual Entry Form</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Tab 1: Upload Document Workflow */}
      {activeTab === 'upload' && (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6 max-w-4xl">
          <div className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center bg-slate-50/50 hover:bg-slate-50 transition">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Upload Discharge Summary or Medical Report
            </h3>
            <p className="text-xs text-slate-500 mb-6">
              Supports PDF, scanned clinical notes, or hospital records.
            </p>
            <input
              type="file"
              accept=".pdf,.txt,.doc,.docx"
              onChange={handleFileChange}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className="px-6 py-3 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-sm rounded-xl cursor-pointer shadow-sm transition inline-block"
            >
              Browse Patient Document
            </label>
            {uploadedFile && (
              <p className="mt-4 text-sm font-semibold text-blue-600 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Selected:{' '}
                {uploadedFile.name}
              </p>
            )}
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleDocumentUpload}
              disabled={!uploadedFile || extracting}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold text-sm rounded-xl shadow-md transition flex items-center gap-2"
            >
              {extracting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Extracting with
                  AI...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" /> Extract & Verify Information
                </>
              )}
            </button>
          </div>

          {/* Extracted Information Verification Form (Identical to Manual Entry Form) */}
          {isVerified && (
            <div className="border-t border-slate-200 pt-6 space-y-6 animate-fadeIn">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                <div className="flex items-center space-x-2 text-emerald-800 text-sm font-semibold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>
                    Document processed. Please review, enter any missing details,
                    and verify before saving:
                  </span>
                </div>
              </div>

              {renderPatientAdmissionForm()}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Manual Entry Form */}
      {activeTab === 'manual' && (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6 max-w-4xl">
          <div className="border-b border-slate-200 pb-4">
            <h3 className="text-lg font-bold text-slate-900">
              Patient & Admission Entry Form
            </h3>
            <p className="text-xs text-slate-500">
              Enter permanent patient demographics and current hospital
              admission details.
            </p>
          </div>

          {renderPatientAdmissionForm()}
        </div>
      )}
    </div>
  );
};

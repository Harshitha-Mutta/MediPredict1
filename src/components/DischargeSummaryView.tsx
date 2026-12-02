import React, { useEffect, useState } from 'react';
import {
  FileText,
  Printer,
  Download,
  Globe,
  CheckCircle2,
  User,
  Calendar,
  Stethoscope,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import {
  getPatientsWithLatest,
  getDischargeSummary,
} from '../services/firestoreService';

export const DischargeSummaryView: React.FC = () => {
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string>('');
  const [selectedLang, setSelectedLang] = useState<string>('en');
  const [summaryData, setSummaryData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [translating, setTranslating] = useState(false);

  const fetchSummary = (admissionId: string, lang: string) => {
    setTranslating(true);
    getDischargeSummary(admissionId, lang)
      .then((data) => {
        setSummaryData(data);
        setTranslating(false);
      })
      .catch((err) => {
        console.error('Failed to load summary:', err);
        setTranslating(false);
      });
  };

  useEffect(() => {
    getPatientsWithLatest()
      .then((data) => {
        setPatients(data);
        if (data.length > 0 && data[0].latestAdmission) {
          const admId = data[0].latestAdmission.admissionId;
          setSelectedAdmissionId(admId);
          fetchSummary(admId, 'en');
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load patients:', err);
        setLoading(false);
      });
  }, []);

  const handlePatientChange = (admId: string) => {
    setSelectedAdmissionId(admId);
    fetchSummary(admId, selectedLang);
  };

  const handleLangChange = (lang: string) => {
    setSelectedLang(lang);
    if (selectedAdmissionId) {
      fetchSummary(selectedAdmissionId, lang);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadTxt = () => {
    if (!summaryData) return;
    const content = `DISCHARGE SUMMARY\nPatient: ${summaryData.patientName} (${summaryData.patientId})\nDiagnosis: ${summaryData.primaryDiagnosis}\nDischarge Date: ${summaryData.dischargeDate}\nMedications: ${summaryData.medications}\nFollow-up: ${summaryData.followupAppointment}\nInstructions: ${summaryData.doctorInstructions}\nWarning Signs: ${summaryData.warningSigns}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `discharge_summary_${summaryData.patientId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Patient Discharge Summary Generator
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Generate patient-friendly discharge instructions with verified
            medication lists and regional language support.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center space-x-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-xs">
            <Globe className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-semibold text-slate-700">
              Language:
            </span>
            <select
              value={selectedLang}
              onChange={(e) => handleLangChange(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="kn">Kannada (ಕನ್ನಡ)</option>
              <option value="tamil">Tamil (தமிழ்)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Patient Selector */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <User className="w-5 h-5 text-blue-600" /> Select Patient Admission
          </h3>
          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {loading ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Loading admissions...
              </p>
            ) : patients.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No admissions found yet. Add a patient first.
              </p>
            ) : (
              patients.map((pat) => {
                const adm = pat.latestAdmission;
                if (!adm) return null;
                const isSelected = adm.admissionId === selectedAdmissionId;
                return (
                  <div
                    key={adm.admissionId}
                    onClick={() => handlePatientChange(adm.admissionId)}
                    className={`p-4 rounded-xl border cursor-pointer transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50 shadow-xs'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-sm text-slate-900">
                        {pat.name}
                      </span>
                      <span className="font-mono text-xs text-blue-600 bg-blue-100 px-2 py-0.5 rounded-md">
                        {pat.patientId}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {adm.diagnosis}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Discharge Summary Document Preview */}
        <div className="lg:col-span-2 space-y-6">
          {translating ? (
            <div className="bg-white p-16 rounded-2xl border border-slate-200 shadow-sm text-center space-y-4">
              <Loader2 className="w-10 h-10 text-blue-600 animate-spin mx-auto" />
              <p className="text-slate-700 font-medium">
                Generating patient-friendly discharge instructions...
              </p>
            </div>
          ) : summaryData ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-8 print:shadow-none">
              {/* Document Header */}
              <div className="border-b border-slate-200 pb-6 flex items-start justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Hospital Discharge Summary
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    MediPredict Verified Clinical Care Record
                  </p>
                </div>
                <div className="flex items-center gap-2 print:hidden">
                  <button
                    onClick={handlePrint}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition"
                  >
                    <Printer className="w-4 h-4" /> Print
                  </button>
                  <button
                    onClick={handleDownloadTxt}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 shadow-md transition"
                  >
                    <Download className="w-4 h-4" /> Download
                  </button>
                </div>
              </div>

              {/* Patient & Admission Meta */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl text-xs">
                <div>
                  <p className="font-semibold text-slate-500 uppercase">
                    Patient Name
                  </p>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">
                    {summaryData.patientName}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 uppercase">
                    Patient ID
                  </p>
                  <p className="font-mono font-bold text-blue-600 text-sm mt-0.5">
                    {summaryData.patientId}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 uppercase">
                    Discharge Date
                  </p>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">
                    {summaryData.dischargeDate}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 uppercase">
                    Risk Category
                  </p>
                  <p className="font-bold text-rose-600 text-sm mt-0.5">
                    {summaryData.riskCategory}
                  </p>
                </div>
              </div>

              {/* Clinical Details */}
              <div className="space-y-6 text-sm">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-2">
                    <Stethoscope className="w-4 h-4 text-blue-600" /> Primary
                    Diagnosis
                  </h4>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-800 font-medium">
                    {summaryData.primaryDiagnosis}
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-2">
                    <FileText className="w-4 h-4 text-blue-600" /> Medication
                    Instructions (Verified)
                  </h4>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-800">
                    {summaryData.medications}
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-2">
                    <Calendar className="w-4 h-4 text-blue-600" /> Follow-up
                    Appointment
                  </h4>
                  <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 text-blue-900 font-semibold">
                    {summaryData.followupAppointment}
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />{' '}
                    Doctor-Approved Care Instructions
                  </h4>
                  <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 text-emerald-900 leading-relaxed">
                    {summaryData.doctorInstructions}
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-rose-700 text-sm flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600" /> Warning
                    Signs & Emergency Guidance
                  </h4>
                  <div className="p-4 bg-rose-50 rounded-xl border border-rose-200 text-rose-900 leading-relaxed font-medium">
                    {summaryData.warningSigns}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
              Select a patient to generate discharge summary.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

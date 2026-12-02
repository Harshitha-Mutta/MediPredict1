import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  User,
  ClipboardList,
} from 'lucide-react';
import {
  getPatientsWithLatest,
  runPredictionForAdmissionId,
} from '../services/firestoreService';

interface RiskPredictionsProps {
  onNavigate: (view: string) => void;
  onSelectPatient: (patientId: string) => void;
}

export const RiskPredictionsView: React.FC<RiskPredictionsProps> = ({
  onNavigate,
  onSelectPatient,
}) => {
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string>('');
  const [predictionResult, setPredictionResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);

  const loadPatients = async (selectAdmId?: string) => {
    try {
      const data = await getPatientsWithLatest();
      setPatients(data);
      const targetAdm =
        selectAdmId ||
        (data.length > 0 && data[0].latestAdmission
          ? data[0].latestAdmission.admissionId
          : '');
      if (targetAdm) {
        setSelectedAdmissionId(targetAdm);
        const matched = data.find(
          (p) => p.latestAdmission?.admissionId === targetAdm
        );
        setPredictionResult(matched?.latestPrediction || null);
      }
    } catch (err) {
      console.error('Failed to load patients:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const handleRunPrediction = async (admissionId: string) => {
    setSelectedAdmissionId(admissionId);
    setPredicting(true);
    try {
      const pred = await runPredictionForAdmissionId(admissionId);
      setPredictionResult(pred);
      await loadPatients(admissionId);
    } catch (err) {
      console.error('Prediction error:', err);
    } finally {
      setPredicting(false);
    }
  };

  let currentPatient: any = null;
  let currentAdmission: any = null;

  if (selectedAdmissionId) {
    for (const p of patients) {
      const adm = p.latestAdmission;
      if (adm && adm.admissionId === selectedAdmissionId) {
        currentPatient = p;
        currentAdmission = adm;
        break;
      }
    }
  }

  const riskCategory = predictionResult?.riskCategory || 'Low Risk';
  const riskScore = predictionResult?.riskScore ?? 15;

  const riskColorClass =
    riskCategory === 'High Risk'
      ? 'text-rose-600 bg-rose-50 border-rose-200'
      : riskCategory === 'Medium Risk'
        ? 'text-amber-600 bg-amber-50 border-amber-200'
        : 'text-emerald-600 bg-emerald-50 border-emerald-200';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-8 space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          AI Readmission Risk Predictions
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Illustrative prototype risk estimates (UCI Diabetes 130-US clinical
          features). Requires clinician review before care decisions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Patient & Admission Selector */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <User className="w-5 h-5 text-blue-600" /> Select Patient Admission
          </h3>
          <p className="text-xs text-slate-500">
            Choose a patient admission record to evaluate readmission risk.
          </p>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {loading ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Loading registry...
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
                const pred = pat.latestPrediction;

                return (
                  <div
                    key={adm.admissionId}
                    onClick={() => handleRunPrediction(adm.admissionId)}
                    className={`p-4 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50 shadow-xs'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div>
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
                    <div className="text-right">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                          pred?.riskCategory === 'High Risk'
                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                            : pred?.riskCategory === 'Medium Risk'
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {pred ? `${pred.riskScore}%` : 'Predict'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Prediction Results & Explainable Factors */}
        <div className="lg:col-span-2 space-y-6">
          {predicting ? (
            <div className="bg-white p-16 rounded-2xl border border-slate-200 shadow-sm text-center space-y-4">
              <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-slate-700 font-medium">
                Calculating 30-day readmission risk score...
              </p>
            </div>
          ) : predictionResult && currentPatient ? (
            <div className="space-y-6">
              {/* Risk Summary Card */}
              <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                  <div>
                    <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">
                      Patient: {currentPatient.patientId} - {currentPatient.name}
                    </span>
                    <h3 className="text-xl font-bold text-slate-900 mt-2">
                      {currentAdmission.diagnosis}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Department: {currentAdmission.department} | Length of
                      Stay: {currentAdmission.lengthOfStay} days | Model:{' '}
                      {predictionResult.modelVersion} (Demo Mode)
                    </p>
                  </div>
                  <div
                    className={`px-6 py-4 rounded-2xl border flex flex-col items-center justify-center ${riskColorClass}`}
                  >
                    <span className="text-3xl font-extrabold">{riskScore}%</span>
                    <span className="text-xs font-bold uppercase tracking-wider mt-0.5">
                      {riskCategory}
                    </span>
                  </div>
                </div>

                {/* Visual Risk Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold text-slate-600">
                    <span>Low Risk (&lt;30%)</span>
                    <span>Medium Risk (30-60%)</span>
                    <span>High Risk (&gt;60%)</span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        riskScore >= 60
                          ? 'bg-rose-500'
                          : riskScore >= 30
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${riskScore}%` }}
                    ></div>
                  </div>
                </div>

                {/* Why is this patient at risk? */}
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-600" /> Why is this
                    patient at risk?
                  </h4>
                  <p className="text-xs text-slate-500">
                    Key contributing model indicators (not confirmed medical
                    diagnoses — clinician verification required):
                  </p>
                  <div className="space-y-2.5">
                    {predictionResult.contributingFactors?.map(
                      (factor: string, idx: number) => (
                        <div
                          key={idx}
                          className="flex items-start space-x-3 bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs"
                        >
                          <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0"></div>
                          <span className="text-slate-800 font-medium leading-relaxed">
                            {factor}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    onClick={() => onSelectPatient(currentPatient.patientId)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs rounded-xl transition flex items-center gap-1.5"
                  >
                    View Patient History
                  </button>
                  <button
                    onClick={() => onNavigate('coordination')}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-md transition flex items-center gap-1.5"
                  >
                    <ClipboardList className="w-4 h-4" /> Send for Clinician
                    Review & Care Actions
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
              Select a patient admission to view readmission risk prediction.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

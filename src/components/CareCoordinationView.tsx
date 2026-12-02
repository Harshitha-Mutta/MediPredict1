import React, { useEffect, useState } from 'react';
import {
  Check,
  X,
  Stethoscope,
} from 'lucide-react';
import {
  getInterventionsWorklist,
  reviewIntervention,
  updateFollowupStatus,
} from '../services/firestoreService';

export const CareCoordinationView: React.FC = () => {
  const [interventions, setInterventions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterTab, setFilterTab] = useState('All');

  // Selected intervention review modal state
  const [selectedIntv, setSelectedIntv] = useState<any>(null);
  const [reviewerName, setReviewerName] = useState('Dr. Sarah Jenkins');
  const [reviewerComments, setReviewerComments] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const loadInterventions = () => {
    setLoading(true);
    getInterventionsWorklist()
      .then((data) => {
        setInterventions(data);
        setLoading(false);
        if (selectedIntv) {
          const refreshed = data.find(
            (i) => i.interventionId === selectedIntv.interventionId
          );
          if (refreshed) setSelectedIntv(refreshed);
        }
      })
      .catch((err) => {
        console.error('Failed to load interventions:', err);
        setError(err?.message || 'Failed to load care coordination worklist.');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadInterventions();
  }, []);

  const handleReviewSubmit = async (
    status: 'Approved' | 'Modified' | 'Rejected'
  ) => {
    if (!selectedIntv) return;
    setSavingReview(true);
    setError('');

    try {
      await reviewIntervention(selectedIntv.interventionId, {
        approvalStatus: status,
        reviewerComments,
        reviewerName,
      });
      setSelectedIntv(null);
      setReviewerComments('');
      loadInterventions();
    } catch (err: any) {
      console.error('Failed to submit review:', err);
      setError(err?.message || 'Failed to save clinician review.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleUpdateFollowup = async (
    followupId: string,
    newStatus: 'Pending' | 'Scheduled' | 'Completed' | 'Missed'
  ) => {
    try {
      await updateFollowupStatus(followupId, { status: newStatus });
      loadInterventions();
    } catch (err: any) {
      console.error('Failed to update followup:', err);
      setError(err?.message || 'Failed to update follow-up status.');
    }
  };

  const filteredInterventions = interventions.filter((item) => {
    const risk = item.prediction?.riskCategory || 'Low Risk';
    const approval = item.approvalStatus;
    const flStatus = item.followup?.status || 'Pending';

    if (filterTab === 'High Risk') return risk === 'High Risk';
    if (filterTab === 'Medium Risk') return risk === 'Medium Risk';
    if (filterTab === 'Low Risk') return risk === 'Low Risk';
    if (filterTab === 'Pending Review') return approval === 'Pending Review';
    if (filterTab === 'Pending Follow-up')
      return flStatus === 'Pending' || flStatus === 'Scheduled';
    if (filterTab === 'Completed Follow-up') return flStatus === 'Completed';
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-8 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Care Coordination & Prioritized Worklist
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Review AI-suggested interventions, record clinician approvals, and
          track patient follow-up activities.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
        {[
          'All',
          'High Risk',
          'Medium Risk',
          'Pending Review',
          'Pending Follow-up',
          'Completed Follow-up',
        ].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilterTab(tab)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              filterTab === tab
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Prioritized Worklist Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-4 px-6">Patient</th>
                <th className="py-4 px-6">Diagnosis & Risk</th>
                <th className="py-4 px-6">Suggested Intervention</th>
                <th className="py-4 px-6">Clinician Review</th>
                <th className="py-4 px-6">Follow-up Status</th>
                <th className="py-4 px-6 text-right">Review / Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-slate-500 font-medium"
                  >
                    Loading worklist...
                  </td>
                </tr>
              ) : filteredInterventions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-slate-500 font-medium"
                  >
                    No care coordination tasks found for this filter.
                  </td>
                </tr>
              ) : (
                filteredInterventions.map((item) => {
                  const pat = item.patient;
                  const pred = item.prediction;
                  const adm = item.admission;
                  const fl = item.followup;

                  const riskCategory = pred?.riskCategory || 'Low Risk';
                  const riskBadge =
                    riskCategory === 'High Risk'
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : riskCategory === 'Medium Risk'
                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                        : 'bg-emerald-100 text-emerald-800 border-emerald-200';

                  const approvalBadge =
                    item.approvalStatus === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : item.approvalStatus === 'Modified'
                        ? 'bg-blue-100 text-blue-800 border-blue-200'
                        : item.approvalStatus === 'Rejected'
                          ? 'bg-rose-100 text-rose-800 border-rose-200'
                          : 'bg-amber-100 text-amber-800 border-amber-200';

                  const flBadge =
                    fl?.status === 'Completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : fl?.status === 'Scheduled'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800';

                  return (
                    <tr
                      key={item.interventionId}
                      className="hover:bg-slate-50/80 transition"
                    >
                      <td className="py-4 px-6">
                        <div className="font-bold text-slate-900">
                          {pat?.name || 'Patient'}
                        </div>
                        <div className="font-mono text-xs text-blue-600">
                          {pat?.patientId}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-medium text-slate-800">
                          {adm?.diagnosis}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border mt-1 ${riskBadge}`}
                        >
                          {riskCategory} ({pred?.riskScore || 0}%)
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-800 text-xs">
                          {item.interventionType}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {item.recommendationReason}
                        </p>
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border ${approvalBadge}`}
                        >
                          {item.approvalStatus}
                        </span>
                        {item.reviewerName && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            By {item.reviewerName}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${flBadge}`}
                        >
                          {fl?.status || 'Pending'}
                        </span>
                        {fl?.scheduledDate && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            Due: {fl.scheduledDate}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right space-x-2">
                        <button
                          onClick={() => {
                            setSelectedIntv(item);
                            setReviewerComments(item.reviewerComments || '');
                          }}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg shadow-sm transition"
                        >
                          Clinician Review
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

      {/* Clinician Review Modal */}
      {selectedIntv && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">
                    Clinician Review & Approval
                  </h3>
                  <p className="text-xs text-slate-400">
                    Mandatory clinician sign-off for AI recommended care plan.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedIntv(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <p>
                  <strong className="text-slate-700">Patient:</strong>{' '}
                  <span className="text-slate-900 font-semibold">
                    {selectedIntv.patient?.name} (
                    {selectedIntv.patient?.patientId})
                  </span>
                </p>
                <p>
                  <strong className="text-slate-700">Diagnosis:</strong>{' '}
                  <span className="text-slate-900">
                    {selectedIntv.admission?.diagnosis}
                  </span>
                </p>
                <p>
                  <strong className="text-slate-700">Readmission Risk:</strong>{' '}
                  <span className="text-rose-600 font-bold">
                    {selectedIntv.prediction?.riskCategory} (
                    {selectedIntv.prediction?.riskScore}%)
                  </span>
                </p>
              </div>

              <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 space-y-1">
                <p className="text-xs font-bold text-blue-900">
                  AI Suggested Intervention:
                </p>
                <p className="font-bold text-slate-900 text-sm">
                  {selectedIntv.interventionType}
                </p>
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-700">Reason:</strong>{' '}
                  {selectedIntv.recommendationReason}
                </p>
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-700">Timeframe:</strong>{' '}
                  {selectedIntv.suggestedTimeframe}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Reviewing Clinician Name
                </label>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Clinician Comments & Modifications
                </label>
                <textarea
                  rows={3}
                  value={reviewerComments}
                  onChange={(e) => setReviewerComments(e.target.value)}
                  placeholder="Enter clinical notes, approved instructions, or modifications..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Follow-up status update inside review modal */}
              {selectedIntv.followup && (
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <label className="block text-xs font-semibold uppercase text-slate-600">
                    Follow-up Activity Status
                  </label>
                  <div className="flex gap-2">
                    {(
                      ['Pending', 'Scheduled', 'Completed', 'Missed'] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          handleUpdateFollowup(
                            selectedIntv.followup.followupId,
                            st
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          selectedIntv.followup.status === st
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Approval Action Buttons */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                onClick={() => handleReviewSubmit('Rejected')}
                disabled={savingReview}
                className="px-4 py-2.5 bg-rose-100 hover:bg-rose-200 text-rose-700 font-semibold text-xs rounded-xl transition"
              >
                Reject Recommendation
              </button>
              <button
                onClick={() => handleReviewSubmit('Modified')}
                disabled={savingReview}
                className="px-4 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-800 font-semibold text-xs rounded-xl transition"
              >
                Modify & Approve
              </button>
              <button
                onClick={() => handleReviewSubmit('Approved')}
                disabled={savingReview}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-md transition flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Approve Recommendation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

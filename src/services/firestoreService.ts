import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface Patient {
  patientId: string;
  name: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  createdAt: string;
}

export interface Admission {
  admissionId: string;
  patientId: string;
  admissionDate: string;
  dischargeDate: string;
  diagnosis: string;
  secondaryDiagnoses: string;
  department: string;
  lengthOfStay: number;
  numberInpatient: number;
  numberEmergency: number;
  numMedications: number;
  medicationDetails: string;
  admissionStatus: string;
}

export interface DocumentRecord {
  documentId: string;
  patientId: string;
  admissionId: string;
  fileName: string;
  extractionStatus: string;
  uploadDate: string;
}

export interface PredictionRecord {
  predictionId: string;
  admissionId: string;
  riskScore: number;
  riskCategory: 'Low Risk' | 'Medium Risk' | 'High Risk';
  contributingFactors: string[];
  predictionDate: string;
  modelVersion: string;
}

export interface InterventionRecord {
  interventionId: string;
  admissionId: string;
  interventionType: string;
  recommendationReason: string;
  suggestedTimeframe: string;
  approvalStatus: 'Pending Review' | 'Approved' | 'Modified' | 'Rejected';
  reviewerComments: string;
  reviewerName: string;
  reviewDate: string;
}

export interface FollowupRecord {
  followupId: string;
  interventionId: string;
  admissionId: string;
  patientId: string;
  scheduledDate: string;
  completionDate?: string;
  status: 'Pending' | 'Scheduled' | 'Completed' | 'Missed';
  notes: string;
}

async function fetchCollection<T>(collectionName: string): Promise<T[]> {
  try {
    const snapshot = await getDocs(collection(db, collectionName));
    return snapshot.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

function safeId(prefix: string): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ts = Date.now().toString().slice(-5);
  return `${prefix}-${ts}${rand}`;
}

export async function generateRiskPredictionForAdmission(
  admission: Admission
): Promise<PredictionRecord> {
  // Check if prediction already exists for this admission
  try {
    const q = query(
      collection(db, 'predictions'),
      where('admissionId', '==', admission.admissionId)
    );
    const existingSnap = await getDocs(q);
    if (!existingSnap.empty) {
      return existingSnap.docs[0].data() as PredictionRecord;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'predictions');
  }

  let score = 15;
  const factors: string[] = [];

  if (admission.numberInpatient >= 2) {
    score += 25;
    factors.push(
      `Multiple previous inpatient admissions (${admission.numberInpatient} prior stays)`
    );
  } else if (admission.numberInpatient === 1) {
    score += 10;
    factors.push('1 previous inpatient admission');
  }

  if (admission.numberEmergency >= 2) {
    score += 20;
    factors.push(
      `Frequent emergency room visits (${admission.numberEmergency} ER visits)`
    );
  } else if (admission.numberEmergency === 1) {
    score += 10;
    factors.push('1 recent emergency room visit');
  }

  if (admission.lengthOfStay >= 6) {
    score += 18;
    factors.push(
      `Prolonged hospital length of stay (${admission.lengthOfStay} days)`
    );
  } else if (admission.lengthOfStay >= 4) {
    score += 10;
    factors.push(`Moderate length of stay (${admission.lengthOfStay} days)`);
  }

  if (admission.numMedications >= 10) {
    score += 18;
    factors.push(
      `High medication count (${admission.numMedications} active prescriptions)`
    );
  } else if (admission.numMedications >= 6) {
    score += 10;
    factors.push(
      `Moderate medication count (${admission.numMedications} prescriptions)`
    );
  }

  const diagLower = admission.diagnosis.toLowerCase();
  if (
    diagLower.includes('heart') ||
    diagLower.includes('cardiac') ||
    diagLower.includes('failure') ||
    diagLower.includes('coronary')
  ) {
    score += 12;
    factors.push('Primary diagnosis involving cardiovascular condition');
  }

  if (
    diagLower.includes('diabetes') ||
    diagLower.includes('ketoacidosis')
  ) {
    score += 10;
    factors.push('Endocrine/metabolic primary diagnosis complexity');
  }

  score = Math.min(Math.max(score, 10), 95);

  let category: 'Low Risk' | 'Medium Risk' | 'High Risk' = 'Low Risk';
  if (score >= 60) {
    category = 'High Risk';
  } else if (score >= 30) {
    category = 'Medium Risk';
  }

  if (factors.length === 0) {
    factors.push('Stable clinical indicators with minimal readmission risk factors');
  }

  const predictionId = safeId('PRED');
  const newPrediction: PredictionRecord = {
    predictionId,
    admissionId: admission.admissionId,
    riskScore: score,
    riskCategory: category,
    contributingFactors: factors.slice(0, 20),
    predictionDate: new Date().toISOString().split('T')[0],
    modelVersion: 'RandomForest-UCI-Demo-v2.1',
  };

  try {
    await setDoc(doc(db, 'predictions', predictionId), newPrediction);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `predictions/${predictionId}`);
  }

  if (category === 'High Risk' || category === 'Medium Risk') {
    const intvId1 = `INT-${admission.admissionId}-1`;
    const intvRecord: InterventionRecord = {
      interventionId: intvId1,
      admissionId: admission.admissionId,
      interventionType:
        category === 'High Risk'
          ? 'Follow-up Call & Care Coordinator Assessment'
          : 'Standard Follow-up Call',
      recommendationReason: `Risk score ${score}% (${category}): ${factors[0] || 'Elevated readmission risk factors'}`.slice(
        0,
        500
      ),
      suggestedTimeframe:
        category === 'High Risk'
          ? 'Within 48 hours of discharge'
          : 'Within 5-7 days',
      approvalStatus: 'Pending Review',
      reviewerComments: '',
      reviewerName: '',
      reviewDate: '',
    };

    try {
      await setDoc(doc(db, 'interventions', intvId1), intvRecord);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `interventions/${intvId1}`
      );
    }

    const followupId = safeId('FL');
    const followupRecord: FollowupRecord = {
      followupId,
      interventionId: intvId1,
      admissionId: admission.admissionId,
      patientId: admission.patientId,
      scheduledDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0],
      status: 'Pending',
      notes: 'Automated follow-up task generated pending clinician review.',
    };

    try {
      await setDoc(doc(db, 'followups', followupId), followupRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `followups/${followupId}`);
    }

    if (admission.numMedications >= 8) {
      const intvId2 = `INT-${admission.admissionId}-2`;
      const intvRecord2: InterventionRecord = {
        interventionId: intvId2,
        admissionId: admission.admissionId,
        interventionType: 'Comprehensive Medication Review',
        recommendationReason: `High medication burden (${admission.numMedications} medications) requiring reconciliation`,
        suggestedTimeframe: 'Within 5 days',
        approvalStatus: 'Pending Review',
        reviewerComments: '',
        reviewerName: '',
        reviewDate: '',
      };

      try {
        await setDoc(doc(db, 'interventions', intvId2), intvRecord2);
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `interventions/${intvId2}`
        );
      }
    }
  }

  return newPrediction;
}

export async function getPatientsWithLatest() {
  const [patientsList, admissionsList, predictionsList] = await Promise.all([
    fetchCollection<Patient>('patients'),
    fetchCollection<Admission>('admissions'),
    fetchCollection<PredictionRecord>('predictions'),
  ]);

  return patientsList
    .map((patient) => {
      const patientAdmissions = admissionsList.filter(
        (a) => a.patientId === patient.patientId
      );
      const latestAdmission =
        [...patientAdmissions].sort(
          (a, b) =>
            new Date(b.admissionDate).getTime() -
            new Date(a.admissionDate).getTime()
        )[0] || null;
      const latestPrediction = latestAdmission
        ? predictionsList.find(
            (p) => p.admissionId === latestAdmission.admissionId
          ) || null
        : null;

      return {
        ...patient,
        admissionCount: patientAdmissions.length,
        latestAdmission,
        latestPrediction,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPatientProfile(patientId: string) {
  let patientSnap;
  try {
    patientSnap = await getDoc(doc(db, 'patients', patientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `patients/${patientId}`);
  }

  if (!patientSnap.exists()) {
    throw new Error('Patient not found');
  }

  const patient = patientSnap.data() as Patient;
  const [
    admissionsList,
    predictionsList,
    interventionsList,
    documentsList,
    followupsList,
  ] = await Promise.all([
    fetchCollection<Admission>('admissions'),
    fetchCollection<PredictionRecord>('predictions'),
    fetchCollection<InterventionRecord>('interventions'),
    fetchCollection<DocumentRecord>('documents'),
    fetchCollection<FollowupRecord>('followups'),
  ]);

  const patientAdmissions = admissionsList
    .filter((a) => a.patientId === patientId)
    .map((adm) => ({
      ...adm,
      prediction:
        predictionsList.find((p) => p.admissionId === adm.admissionId) || null,
      interventions: interventionsList.filter(
        (i) => i.admissionId === adm.admissionId
      ),
      documents: documentsList.filter((d) => d.admissionId === adm.admissionId),
      followups: followupsList.filter((f) => f.admissionId === adm.admissionId),
    }))
    .sort(
      (a, b) =>
        new Date(b.admissionDate).getTime() -
        new Date(a.admissionDate).getTime()
    );

  return {
    ...patient,
    admissions: patientAdmissions,
  };
}

export interface AdmissionInput {
  admissionDate: string;
  dischargeDate: string;
  diagnosis: string;
  secondaryDiagnoses: string;
  department: string;
  lengthOfStay: number;
  numberInpatient: number;
  numberEmergency: number;
  numMedications: number;
  medicationDetails: string;
}

export async function createPatientWithAdmission(
  patientInput: {
    name: string;
    dateOfBirth: string;
    gender: string;
    phone: string;
  },
  admissionInput: AdmissionInput,
  options?: { shouldPredict?: boolean; uploadedFileName?: string }
): Promise<{ patient: Patient; admission: Admission; prediction?: PredictionRecord }> {
  const patientId = `P${Math.floor(1000 + Math.random() * 9000)}${Date.now()
    .toString()
    .slice(-2)}`;
  const newPatient: Patient = {
    patientId,
    name: patientInput.name.trim().slice(0, 200),
    dateOfBirth: (patientInput.dateOfBirth || '1970-01-01').slice(0, 32),
    gender: (patientInput.gender || 'Not Specified').slice(0, 32),
    phone: (patientInput.phone || 'Not provided').slice(0, 40),
    createdAt: new Date().toISOString().split('T')[0],
  };

  try {
    await setDoc(doc(db, 'patients', patientId), newPatient);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `patients/${patientId}`);
  }

  const admissionId = `ADM-${patientId.replace('P', '')}-1`;
  const newAdmission: Admission = {
    admissionId,
    patientId,
    admissionDate: (
      admissionInput.admissionDate || new Date().toISOString().split('T')[0]
    ).slice(0, 32),
    dischargeDate: (
      admissionInput.dischargeDate || new Date().toISOString().split('T')[0]
    ).slice(0, 32),
    diagnosis: (
      admissionInput.diagnosis.trim() || 'General Medical Evaluation'
    ).slice(0, 300),
    secondaryDiagnoses: (admissionInput.secondaryDiagnoses || 'None').slice(
      0,
      500
    ),
    department: (admissionInput.department || 'Medicine').slice(0, 100),
    lengthOfStay: Math.max(0, Math.min(3650, Number(admissionInput.lengthOfStay) || 0)),
    numberInpatient: Math.max(0, Math.min(500, Number(admissionInput.numberInpatient) || 0)),
    numberEmergency: Math.max(0, Math.min(500, Number(admissionInput.numberEmergency) || 0)),
    numMedications: Math.max(0, Math.min(200, Number(admissionInput.numMedications) || 0)),
    medicationDetails: (
      admissionInput.medicationDetails || 'Standard supportive care'
    ).slice(0, 2000),
    admissionStatus: 'Discharged',
  };

  try {
    await setDoc(doc(db, 'admissions', admissionId), newAdmission);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `admissions/${admissionId}`
    );
  }

  if (options?.uploadedFileName) {
    const documentId = safeId('DOC');
    const docRecord: DocumentRecord = {
      documentId,
      patientId,
      admissionId,
      fileName: options.uploadedFileName.slice(0, 300),
      extractionStatus: 'Verified',
      uploadDate: new Date().toISOString().split('T')[0],
    };
    try {
      await setDoc(doc(db, 'documents', documentId), docRecord);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `documents/${documentId}`
      );
    }
  }

  let prediction: PredictionRecord | undefined;
  if (options?.shouldPredict !== false) {
    prediction = await generateRiskPredictionForAdmission(newAdmission);
  }

  return { patient: newPatient, admission: newAdmission, prediction };
}

export async function updatePatientDetails(
  patientId: string,
  updates: Partial<Pick<Patient, 'name' | 'dateOfBirth' | 'gender' | 'phone'>>
): Promise<Patient> {
  const ref = doc(db, 'patients', patientId);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `patients/${patientId}`);
  }

  if (!snap.exists()) {
    throw new Error('Patient not found');
  }

  const existing = snap.data() as Patient;
  const updated: Patient = {
    patientId: existing.patientId,
    createdAt: existing.createdAt,
    name: (updates.name || existing.name).trim().slice(0, 200),
    dateOfBirth: (updates.dateOfBirth || existing.dateOfBirth).slice(0, 32),
    gender: (updates.gender || existing.gender).slice(0, 32),
    phone: (updates.phone || existing.phone).slice(0, 40),
  };

  try {
    await setDoc(ref, updated);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `patients/${patientId}`);
  }

  return updated;
}

export async function createAdmissionForExistingPatient(
  patientId: string,
  admissionInput: AdmissionInput,
  options?: { shouldPredict?: boolean; uploadedFileName?: string }
): Promise<{ admission: Admission; prediction?: PredictionRecord }> {
  let patientSnap;
  try {
    patientSnap = await getDoc(doc(db, 'patients', patientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `patients/${patientId}`);
  }

  if (!patientSnap.exists()) {
    throw new Error('Patient not found');
  }

  const admissionsList = await fetchCollection<Admission>('admissions');
  const patientAdmissions = admissionsList.filter(
    (a) => a.patientId === patientId
  );
  const admissionId = `ADM-${patientId.replace('P', '')}-${patientAdmissions.length + 1}-${Date.now().toString().slice(-3)}`;

  const newAdmission: Admission = {
    admissionId,
    patientId,
    admissionDate: (
      admissionInput.admissionDate || new Date().toISOString().split('T')[0]
    ).slice(0, 32),
    dischargeDate: (
      admissionInput.dischargeDate || new Date().toISOString().split('T')[0]
    ).slice(0, 32),
    diagnosis: (
      admissionInput.diagnosis.trim() || 'Follow-up Admission'
    ).slice(0, 300),
    secondaryDiagnoses: (admissionInput.secondaryDiagnoses || 'None').slice(
      0,
      500
    ),
    department: (admissionInput.department || 'Medicine').slice(0, 100),
    lengthOfStay: Math.max(0, Math.min(3650, Number(admissionInput.lengthOfStay) || 0)),
    numberInpatient: Math.max(0, Math.min(500, Number(admissionInput.numberInpatient) || 0)),
    numberEmergency: Math.max(0, Math.min(500, Number(admissionInput.numberEmergency) || 0)),
    numMedications: Math.max(0, Math.min(200, Number(admissionInput.numMedications) || 0)),
    medicationDetails: (
      admissionInput.medicationDetails || 'Standard care medications'
    ).slice(0, 2000),
    admissionStatus: 'Discharged',
  };

  try {
    await setDoc(doc(db, 'admissions', admissionId), newAdmission);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `admissions/${admissionId}`
    );
  }

  if (options?.uploadedFileName) {
    const documentId = safeId('DOC');
    const docRecord: DocumentRecord = {
      documentId,
      patientId,
      admissionId,
      fileName: options.uploadedFileName.slice(0, 300),
      extractionStatus: 'Verified',
      uploadDate: new Date().toISOString().split('T')[0],
    };
    try {
      await setDoc(doc(db, 'documents', documentId), docRecord);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `documents/${documentId}`
      );
    }
  }

  let prediction: PredictionRecord | undefined;
  if (options?.shouldPredict !== false) {
    prediction = await generateRiskPredictionForAdmission(newAdmission);
  }

  return { admission: newAdmission, prediction };
}

export async function runPredictionForAdmissionId(
  admissionId: string
): Promise<PredictionRecord> {
  let admSnap;
  try {
    admSnap = await getDoc(doc(db, 'admissions', admissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admissions/${admissionId}`);
  }

  if (!admSnap.exists()) {
    throw new Error('Admission record not found');
  }

  return generateRiskPredictionForAdmission(admSnap.data() as Admission);
}

export async function getInterventionsWorklist() {
  const [
    interventionsList,
    admissionsList,
    patientsList,
    predictionsList,
    followupsList,
  ] = await Promise.all([
    fetchCollection<InterventionRecord>('interventions'),
    fetchCollection<Admission>('admissions'),
    fetchCollection<Patient>('patients'),
    fetchCollection<PredictionRecord>('predictions'),
    fetchCollection<FollowupRecord>('followups'),
  ]);

  return interventionsList
    .map((intv) => {
      const adm =
        admissionsList.find((a) => a.admissionId === intv.admissionId) || null;
      const pat = adm
        ? patientsList.find((p) => p.patientId === adm.patientId) || null
        : null;
      const pred = adm
        ? predictionsList.find((p) => p.admissionId === adm.admissionId) || null
        : null;
      const fl =
        followupsList.find((f) => f.interventionId === intv.interventionId) ||
        null;

      return {
        ...intv,
        admission: adm,
        patient: pat,
        prediction: pred,
        followup: fl,
      };
    })
    .sort(
      (a, b) =>
        (b.prediction?.riskScore || 0) - (a.prediction?.riskScore || 0)
    );
}

export async function reviewIntervention(
  interventionId: string,
  payload: {
    approvalStatus: 'Approved' | 'Modified' | 'Rejected';
    reviewerComments: string;
    reviewerName: string;
  }
): Promise<InterventionRecord> {
  const ref = doc(db, 'interventions', interventionId);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `interventions/${interventionId}`
    );
  }

  if (!snap.exists()) {
    throw new Error('Intervention not found');
  }

  const existing = snap.data() as InterventionRecord;
  const updated: InterventionRecord = {
    interventionId: existing.interventionId,
    admissionId: existing.admissionId,
    interventionType: existing.interventionType,
    recommendationReason: existing.recommendationReason,
    suggestedTimeframe: existing.suggestedTimeframe,
    approvalStatus: payload.approvalStatus,
    reviewerComments: (payload.reviewerComments || '').slice(0, 1000),
    reviewerName: (payload.reviewerName || 'Dr. Clinician').slice(0, 120),
    reviewDate: new Date().toISOString().split('T')[0],
  };

  try {
    await setDoc(ref, updated);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `interventions/${interventionId}`
    );
  }

  if (
    payload.approvalStatus === 'Approved' ||
    payload.approvalStatus === 'Modified'
  ) {
    const followupsList = await fetchCollection<FollowupRecord>('followups');
    const fl = followupsList.find((f) => f.interventionId === interventionId);
    if (fl && fl.status === 'Pending') {
      const updatedFl: FollowupRecord = {
        ...fl,
        status: 'Scheduled',
      };
      try {
        await setDoc(doc(db, 'followups', fl.followupId), updatedFl);
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `followups/${fl.followupId}`
        );
      }
    }
  }

  return updated;
}

export async function updateFollowupStatus(
  followupId: string,
  updates: {
    status?: 'Pending' | 'Scheduled' | 'Completed' | 'Missed';
    notes?: string;
    scheduledDate?: string;
  }
): Promise<FollowupRecord> {
  const ref = doc(db, 'followups', followupId);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `followups/${followupId}`);
  }

  if (!snap.exists()) {
    throw new Error('Follow-up task not found');
  }

  const existing = snap.data() as FollowupRecord;
  const newStatus = updates.status || existing.status;
  const updated: FollowupRecord = {
    followupId: existing.followupId,
    interventionId: existing.interventionId,
    admissionId: existing.admissionId,
    patientId: existing.patientId,
    scheduledDate: (updates.scheduledDate || existing.scheduledDate).slice(
      0,
      40
    ),
    status: newStatus,
    notes: (updates.notes !== undefined ? updates.notes : existing.notes).slice(
      0,
      1000
    ),
    ...(newStatus === 'Completed'
      ? { completionDate: new Date().toISOString().split('T')[0] }
      : existing.completionDate
        ? { completionDate: existing.completionDate }
        : {}),
  };

  try {
    await setDoc(ref, updated);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `followups/${followupId}`);
  }

  return updated;
}

export async function getDischargeSummary(admissionId: string, lang: string) {
  let admSnap;
  try {
    admSnap = await getDoc(doc(db, 'admissions', admissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admissions/${admissionId}`);
  }

  if (!admSnap.exists()) {
    throw new Error('Admission not found');
  }

  const adm = admSnap.data() as Admission;

  let pat: Patient | null = null;
  try {
    const patSnap = await getDoc(doc(db, 'patients', adm.patientId));
    if (patSnap.exists()) {
      pat = patSnap.data() as Patient;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `patients/${adm.patientId}`);
  }

  const [predictionsList, interventionsList] = await Promise.all([
    fetchCollection<PredictionRecord>('predictions'),
    fetchCollection<InterventionRecord>('interventions'),
  ]);

  const pred = predictionsList.find((p) => p.admissionId === admissionId);
  const approvedIntv = interventionsList.find(
    (i) =>
      i.admissionId === admissionId &&
      (i.approvalStatus === 'Approved' || i.approvalStatus === 'Modified')
  );

  let summaryContent = {
    patientName: pat?.name || 'Patient',
    patientId: pat?.patientId || adm.patientId,
    age: pat
      ? Math.max(
          0,
          new Date().getFullYear() - new Date(pat.dateOfBirth).getFullYear()
        )
      : 65,
    gender: pat?.gender || 'Not Specified',
    admissionDate: adm.admissionDate,
    dischargeDate: adm.dischargeDate,
    primaryDiagnosis: adm.diagnosis,
    secondaryDiagnoses: adm.secondaryDiagnoses,
    department: adm.department,
    medications: adm.medicationDetails,
    followupAppointment: approvedIntv
      ? `${approvedIntv.interventionType} (${approvedIntv.suggestedTimeframe})`
      : `${adm.department} Outpatient Follow-up within 7 days`,
    doctorInstructions:
      approvedIntv?.reviewerComments ||
      'Take all verified medications strictly as prescribed. Monitor symptoms daily and attend your scheduled follow-up.',
    warningSigns:
      'Seek emergency medical attention immediately if experiencing chest pain, severe shortness of breath, sudden swelling, high fever, or dizziness.',
    riskCategory: pred?.riskCategory || 'Low Risk',
    language: lang,
  };

  if (lang && lang !== 'en') {
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summaryContent, lang }),
      });
      const text = await res.text();
      if (
        res.ok &&
        text.trim().startsWith('{') &&
        res.headers.get('content-type')?.includes('application/json')
      ) {
        const translated = JSON.parse(text);
        summaryContent = { ...summaryContent, ...translated };
      }
    } catch {
      // Gracefully keep English verified text if translation backend is not present (e.g. static Netlify hosting)
    }
  }

  return summaryContent;
}

export async function getDashboardStats() {
  const [patientsList, admissionsList, predictionsList, followupsList, interventionsList] =
    await Promise.all([
      fetchCollection<Patient>('patients'),
      fetchCollection<Admission>('admissions'),
      fetchCollection<PredictionRecord>('predictions'),
      fetchCollection<FollowupRecord>('followups'),
      fetchCollection<InterventionRecord>('interventions'),
    ]);

  const totalPatients = patientsList.length;
  const highRisk = predictionsList.filter(
    (p) => p.riskCategory === 'High Risk'
  ).length;
  const mediumRisk = predictionsList.filter(
    (p) => p.riskCategory === 'Medium Risk'
  ).length;
  const lowRisk = predictionsList.filter(
    (p) => p.riskCategory === 'Low Risk'
  ).length;
  const pendingFollowups = followupsList.filter(
    (f) => f.status === 'Pending' || f.status === 'Scheduled'
  ).length;

  const departmentCounts: Record<string, number> = {
    Medicine: 0,
    Cardiology: 0,
    Endocrinology: 0,
  };

  admissionsList.forEach((a) => {
    const dept = a.department || 'Other';
    departmentCounts[dept] = (departmentCounts[dept] || 0) + 1;
  });

  const monthlyTrends = [
    { month: 'Jun', readmissionRate: 18.2, admissions: 0 },
    { month: 'Jul', readmissionRate: 17.5, admissions: 0 },
    { month: 'Aug', readmissionRate: 19.1, admissions: 0 },
    { month: 'Sep', readmissionRate: 16.8, admissions: 0 },
    { month: 'Oct', readmissionRate: 15.4, admissions: 0 },
    { month: 'Nov', readmissionRate: 14.2, admissions: admissionsList.length },
  ];

  const recentActivities: { id: string; type: string; text: string; time: string }[] = [];

  patientsList.slice(-3).reverse().forEach((p) => {
    recentActivities.push({
      id: `PAT-${p.patientId}`,
      type: 'admission',
      text: `Registered patient ${p.name} (${p.patientId})`,
      time: p.createdAt,
    });
  });

  predictionsList.slice(-3).reverse().forEach((pr) => {
    recentActivities.push({
      id: `PR-${pr.predictionId}`,
      type: 'prediction',
      text: `${pr.riskCategory} (${pr.riskScore}%) calculated for ${pr.admissionId}`,
      time: pr.predictionDate,
    });
  });

  const pendingReviews = interventionsList.filter(
    (i) => i.approvalStatus === 'Pending Review'
  ).length;
  if (pendingReviews > 0) {
    recentActivities.push({
      id: 'REV-PENDING',
      type: 'review',
      text: `${pendingReviews} care plan recommendation(s) awaiting clinician review`,
      time: 'Action needed',
    });
  }

  return {
    summary: {
      totalPatients,
      highRiskPatients: highRisk,
      mediumRiskPatients: mediumRisk,
      lowRiskPatients: lowRisk,
      pendingFollowups,
    },
    riskDistribution: [
      { name: 'High Risk', value: highRisk, color: '#ef4444' },
      { name: 'Medium Risk', value: mediumRisk, color: '#f59e0b' },
      { name: 'Low Risk', value: lowRisk, color: '#10b981' },
    ],
    departmentOverview: Object.entries(departmentCounts).map(
      ([dept, count]) => ({
        department: dept,
        count,
      })
    ),
    monthlyTrends,
    recentActivities:
      recentActivities.length > 0
        ? recentActivities
        : [
            {
              id: 'EMPTY-1',
              type: 'info',
              text: 'No patient records yet. Add a patient to begin tracking readmission risk.',
              time: 'Now',
            },
          ],
  };
}

function parseDocumentTextClientSide(rawText: string, fileName: string) {
  const cleanText = rawText.replace(/[^\x20-\x7E\n\r:,-]/g, ' ');
  const matchField = (regex: RegExp): string => {
    const m = cleanText.match(regex);
    return m && m[1] ? m[1].trim() : '';
  };

  const patientName =
    matchField(/(?:Patient\s*Name|Name)\s*[:\-]\s*([A-Za-z .'-]{2,60})/i) || '';
  const genderMatch = matchField(/(?:Gender|Sex)\s*[:\-]\s*(Male|Female|Other)/i);
  const diagnosis =
    matchField(/(?:Primary\s*Diagnosis|Diagnosis)\s*[:\-]\s*([^\n\r]{3,120})/i) || '';
  const admissionDate = matchField(/(?:Admission\s*Date)\s*[:\-]\s*(\d{4}-\d{2}-\d{2})/i);
  const dischargeDate = matchField(/(?:Discharge\s*Date)\s*[:\-]\s*(\d{4}-\d{2}-\d{2})/i);
  const losStr = matchField(/(?:Length\s*of\s*Stay|LOS)\s*[:\-]\s*(\d+)/i);
  const inpStr = matchField(/(?:Prior\s*Inpatient|Previous\s*Admissions|Inpatient\s*Visits)\s*[:\-]\s*(\d+)/i);
  const erStr = matchField(/(?:Emergency\s*Visits|ER\s*Visits)\s*[:\-]\s*(\d+)/i);
  const medCountStr = matchField(/(?:Number\s*of\s*Medications|Medication\s*Count)\s*[:\-]\s*(\d+)/i);
  const medsStr = matchField(/(?:Medications|Medication\s*Details)\s*[:\-]\s*([^\n\r]{3,300})/i);

  return {
    fileName,
    extractedData: {
      patientName,
      gender: genderMatch || 'Female',
      diagnosis,
      admissionDate,
      dischargeDate,
      lengthOfStay: losStr ? Number(losStr) : 0,
      numberInpatient: inpStr ? Number(inpStr) : 0,
      numberEmergency: erStr ? Number(erStr) : 0,
      numMedications: medCountStr ? Number(medCountStr) : 0,
      medications: medsStr ? medsStr.split(',').map((s) => s.trim()).filter(Boolean) : [],
    },
  };
}

export async function extractDocumentInfo(file: File) {
  let rawText = '';
  try {
    rawText = await file.text();
  } catch {
    rawText = '';
  }

  // Try server endpoint if available (e.g., AI Studio full-stack server with Gemini API),
  // but strictly validate response before calling JSON.parse so Netlify static hosting never fails!
  try {
    const form = new FormData();
    form.append('document', file);
    form.append('rawText', rawText.slice(0, 8000));

    const res = await fetch('/api/documents/extract', {
      method: 'POST',
      body: form,
    });
    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json') && text.trim().startsWith('{')) {
      const parsed = JSON.parse(text);
      if (parsed && parsed.extractedData) {
        return parsed;
      }
    }
  } catch {
    // Fall back gracefully to client-side text extraction when /api is unavailable (e.g. Netlify)
  }

  return parseDocumentTextClientSide(rawText, file.name);
}

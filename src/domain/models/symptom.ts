export const SYMPTOMS = [
  "pain",
  "headache",
  "fever",
  "cough",
  "fatigue",
  "nausea",
] as const;

export type Symptom = (typeof SYMPTOMS)[number];

export const SYMPTOM_LABELS: Record<Symptom, string> = {
  pain: "ألم",
  headache: "صداع",
  fever: "حرارة",
  cough: "سعال",
  fatigue: "إرهاق",
  nausea: "غثيان",
};

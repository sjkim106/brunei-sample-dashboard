export type PressureVerdictLevel = "normal" | "suspect" | "anomaly" | "confirmed"

export type PressureEvidenceCode =
  | "PRESSURE_SPIKE"
  | "HEAD_OUT_OF_RANGE"
  | "FLOW_ANOMALY"
  | "MODEL_LEAK_SCORE"
  | "TEMPORAL_PERSISTENCE"

export type PressureEvidence = {
  code: PressureEvidenceCode
  labelKo: string
  labelEn: string
  detailKo?: string
  detailEn?: string
}

export type PressureVerdict = {
  level: PressureVerdictLevel
  confidence: number
  titleKo: string
  titleEn: string
  subtitleKo: string
  subtitleEn: string
  dmaId: string
  dmaName: string
  pipeId?: string
  sensorIds: string[]
  baselineBar: number
  currentBar: number
  dropPercent: number
  spikeThreshold: number
  modelScore: number
  evidence: PressureEvidence[]
  anomalyStartIndex: number | null
  seriesLength: number
}

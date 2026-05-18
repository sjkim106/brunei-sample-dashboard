/** DMA별 이상 판정 임계값 (raw_data dma_thresholds를 bar/L/s 스케일로 POC 매핑) */
export type DmaAnomalyThresholds = {
  pMinBar: number
  pMaxBar: number
  qMaxLps: number
  spikeThreshold: number
}

const DEFAULT: DmaAnomalyThresholds = {
  pMinBar: 2.4,
  pMaxBar: 5.2,
  qMaxLps: 55,
  spikeThreshold: 0.4,
}

/** Residential / Commercial / Mixed → DMA-D1~D6 휴리스틱 매핑 */
export const DMA_ANOMALY_THRESHOLDS: Record<string, DmaAnomalyThresholds> = {
  "DMA-D1": { pMinBar: 3.5, pMaxBar: 5.0, qMaxLps: 50, spikeThreshold: 0.4 },
  "DMA-D2": { pMinBar: 2.8, pMaxBar: 4.2, qMaxLps: 48, spikeThreshold: 0.35 },
  "DMA-D3": { pMinBar: 3.2, pMaxBar: 5.1, qMaxLps: 45, spikeThreshold: 0.4 },
  "DMA-D4": { pMinBar: 2.2, pMaxBar: 3.5, qMaxLps: 42, spikeThreshold: 0.45 },
  "DMA-D5": { pMinBar: 3.4, pMaxBar: 5.0, qMaxLps: 52, spikeThreshold: 0.4 },
  "DMA-D6": { pMinBar: 2.5, pMaxBar: 4.5, qMaxLps: 40, spikeThreshold: 0.45 },
}

export function getDmaThresholds(dmaId: string): DmaAnomalyThresholds {
  return DMA_ANOMALY_THRESHOLDS[dmaId] ?? DEFAULT
}

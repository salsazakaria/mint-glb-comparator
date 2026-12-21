export type ShadingMode = 'pbr' | 'clay' | 'normals'

export type ScaleMode = 'true' | 'normalized'

export type SlotId = 'A' | 'B'

export interface DimensionsMeters {
  width: number
  height: number
  depth: number
}

export interface ModelStats {
  triangleCount: number
  vertexCount: number
  meshCount: number
  partNames: string[]
  materialCount: number
  dimensionsMeters: DimensionsMeters
  fileSizeBytes: number
  isDemo: boolean
}

export interface SlotState {
  id: SlotId
  label: string
  fileName: string
  stats: ModelStats | null
  loading: boolean
}

export interface ToastMessage {
  id: number
  kind: 'error' | 'info'
  title: string
  detail?: string
}

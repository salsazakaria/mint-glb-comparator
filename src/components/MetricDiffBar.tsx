import { ChevronDown, ChevronUp } from 'lucide-react'
import type { ModelStats, SlotState } from '../types/comparator'
import { formatBytes, formatDimensions, formatNumber } from '../engine/modelUtils'

interface MetricDiffBarProps {
  slotA: SlotState
  slotB: SlotState
  collapsed: boolean
  onToggleCollapse: () => void
}

function ratioBadge(a: number, b: number, lowerIsBetter: boolean): {
  winner: 'A' | 'B' | 'tie'
  text: string
} {
  if (a === b) return { winner: 'tie', text: 'Equal' }
  const minVal = Math.min(a, b)
  const maxVal = Math.max(a, b)
  const winner: 'A' | 'B' = lowerIsBetter ? (a < b ? 'A' : 'B') : a > b ? 'A' : 'B'

  if (minVal === 0) {
    return { winner, text: `${winner} +${formatNumber(maxVal)}` }
  }

  const ratio = maxVal / minVal
  if (ratio >= 1.5) {
    return {
      winner,
      text: lowerIsBetter
        ? `${winner} · ${ratio.toFixed(1)}× lighter`
        : `${winner} · ${ratio.toFixed(1)}× more`,
    }
  }
  const pct = Math.round(((maxVal - minVal) / maxVal) * 100)
  return {
    winner,
    text: lowerIsBetter ? `${winner} −${pct}%` : `${winner} +${pct}%`,
  }
}

function dimensionDelta(a: ModelStats, b: ModelStats): string {
  const maxA = Math.max(
    a.dimensionsMeters.width,
    a.dimensionsMeters.height,
    a.dimensionsMeters.depth,
    1e-4
  )
  const maxB = Math.max(
    b.dimensionsMeters.width,
    b.dimensionsMeters.height,
    b.dimensionsMeters.depth,
    1e-4
  )
  const ratio = Math.max(maxA, maxB) / Math.min(maxA, maxB)
  if (ratio < 1.03) return 'Matched scale'
  return `${ratio.toFixed(2)}× scale diff`
}

interface MetricCellProps {
  label: string
  valueA: string
  valueB: string
  winner?: 'A' | 'B' | 'tie'
  delta?: string
}

function MetricCell({
  label,
  valueA,
  valueB,
  winner = 'tie',
  delta,
}: MetricCellProps) {
  return (
    <div className="flex min-w-0 flex-col justify-between bg-ink px-3.5 py-2.5 transition-colors hover:bg-panel">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
          {label}
        </span>
        {delta && (
          <span className="shrink-0 rounded-full border border-line-strong bg-raised px-2 py-0.5 font-mono text-[10px] leading-none text-light">
            {delta}
          </span>
        )}
      </div>

      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {/* Value A */}
        <div
          className={`relative min-w-0 pl-2 ${
            winner === 'A' ? 'before:bg-white' : 'before:bg-line'
          } before:absolute before:inset-y-0.5 before:left-0 before:w-[2px]`}
        >
          <div className="font-mono text-[10px] leading-tight text-dim">A</div>
          <div
            className={`truncate font-mono text-[12px] leading-snug ${
              winner === 'A' ? 'font-medium text-white' : 'text-light'
            }`}
            title={valueA}
          >
            {valueA}
          </div>
        </div>

        {/* Value B */}
        <div
          className={`relative min-w-0 pl-2 ${
            winner === 'B' ? 'before:bg-white' : 'before:bg-line'
          } before:absolute before:inset-y-0.5 before:left-0 before:w-[2px]`}
        >
          <div className="font-mono text-[10px] leading-tight text-dim">B</div>
          <div
            className={`truncate font-mono text-[12px] leading-snug ${
              winner === 'B' ? 'font-medium text-white' : 'text-light'
            }`}
            title={valueB}
          >
            {valueB}
          </div>
        </div>
      </div>
    </div>
  )
}

export function MetricDiffBar({
  slotA,
  slotB,
  collapsed,
  onToggleCollapse,
}: MetricDiffBarProps) {
  const a = slotA.stats
  const b = slotB.stats

  const trisDiff =
    a && b ? ratioBadge(a.triangleCount, b.triangleCount, true) : undefined
  const partsDiff =
    a && b ? ratioBadge(a.meshCount, b.meshCount, false) : undefined
  const matsDiff =
    a && b ? ratioBadge(a.materialCount, b.materialCount, false) : undefined
  const sizeDiff =
    a && b ? ratioBadge(a.fileSizeBytes, b.fileSizeBytes, true) : undefined
  const dimsDiff = a && b ? dimensionDelta(a, b) : undefined

  return (
    <section
      aria-label="Model metric comparison"
      className="relative z-20 shrink-0 border-t border-line bg-ink"
    >
      {/* Compact Header Strip / Collapse Toggle */}
      <div className="flex h-8 items-center justify-between border-b border-line bg-panel px-3 md:px-5">
        <div className="flex min-w-0 items-center gap-3 font-mono text-[11px] text-muted">
          <span className="uppercase tracking-[0.1em] text-light">
            Topology Diff
          </span>
          {a && b && (
            <>
              <span className="text-line-strong">·</span>
              <span className="hidden truncate sm:inline">
                <span className="text-white">{slotA.label}</span>
                <span className="mx-1.5 text-dim">vs</span>
                <span className="text-white">{slotB.label}</span>
              </span>
              {collapsed && (
                <>
                  <span className="text-line-strong">·</span>
                  <span className="truncate text-light">
                    {formatNumber(a.triangleCount)} vs {formatNumber(b.triangleCount)} tris
                  </span>
                </>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 font-mono text-[11px] text-muted transition-colors hover:bg-raised hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-expanded={!collapsed}
        >
          <span>{collapsed ? 'Show metrics' : 'Collapse'}</span>
          {collapsed ? (
            <ChevronUp className="size-3.5" strokeWidth={1.6} />
          ) : (
            <ChevronDown className="size-3.5" strokeWidth={1.6} />
          )}
        </button>
      </div>

      {/* Expanded 5-Column Mint Hairline Metric Grid */}
      {!collapsed && (
        <div className="grid grid-cols-2 gap-px bg-line md:grid-cols-[1fr_0.9fr_0.75fr_1.75fr_0.85fr]">
          <MetricCell
            label="Triangles"
            valueA={a ? formatNumber(a.triangleCount) : '—'}
            valueB={b ? formatNumber(b.triangleCount) : '—'}
            winner={trisDiff?.winner}
            delta={trisDiff?.text}
          />
          <MetricCell
            label="Named Parts"
            valueA={
              a
                ? `${a.meshCount} ${a.meshCount === 1 ? 'mesh' : 'parts'}`
                : '—'
            }
            valueB={
              b
                ? `${b.meshCount} ${b.meshCount === 1 ? 'mesh' : 'parts'}`
                : '—'
            }
            winner={partsDiff?.winner}
            delta={partsDiff?.text}
          />
          <MetricCell
            label="Materials"
            valueA={a ? String(a.materialCount) : '—'}
            valueB={b ? String(b.materialCount) : '—'}
            winner={matsDiff?.winner}
            delta={
              a && b
                ? a.materialCount === b.materialCount
                  ? 'Equal'
                  : `${matsDiff?.winner} · ${Math.max(a.materialCount, b.materialCount)} mats`
                : undefined
            }
          />
          <MetricCell
            label="Dimensions (W×H×D)"
            valueA={a ? formatDimensions(a.dimensionsMeters) : '—'}
            valueB={b ? formatDimensions(b.dimensionsMeters) : '—'}
            delta={dimsDiff}
          />
          <MetricCell
            label="File Size"
            valueA={a ? formatBytes(a.fileSizeBytes) : '—'}
            valueB={b ? formatBytes(b.fileSizeBytes) : '—'}
            winner={sizeDiff?.winner}
            delta={sizeDiff?.text}
          />
        </div>
      )}
    </section>
  )
}

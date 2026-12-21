import { Download, Grid3x3, RotateCcw } from 'lucide-react'
import type { ShadingMode } from '../types/comparator'
import { MintLogoMark, MintWordmark } from './MintLogo'

interface TopHeaderProps {
  shadingMode: ShadingMode
  onShadingModeChange: (mode: ShadingMode) => void
  wireframeEnabled: boolean
  onWireframeToggle: () => void
  onLoadDemoPair: () => void
  onExportCard: () => void
  exporting: boolean
}

const SHADING_OPTIONS: { id: ShadingMode; label: string; keyHint: string }[] = [
  { id: 'pbr', label: 'PBR', keyHint: '1' },
  { id: 'clay', label: 'Clay', keyHint: '2' },
  { id: 'normals', label: 'Normals', keyHint: '3' },
]

export function TopHeader({
  shadingMode,
  onShadingModeChange,
  wireframeEnabled,
  onWireframeToggle,
  onLoadDemoPair,
  onExportCard,
  exporting,
}: TopHeaderProps) {
  return (
    <header className="relative z-30 flex h-12 shrink-0 items-center justify-between border-b border-line bg-ink px-3 md:px-5">
      {/* Left: Mint mark + GLB Diff title + 100% Client-Side pill */}
      <div className="flex min-w-0 items-center gap-2.5">
        <a
          href="https://mint.gg"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white rounded-md"
          aria-label="Mint"
        >
          <MintLogoMark size={26} />
          <MintWordmark height={13} />
        </a>

        <span className="h-4 w-px bg-line" aria-hidden="true" />

        <h1 className="truncate text-[14px] font-normal tracking-[-0.02em] text-white">
          GLB Diff
        </h1>

        <span className="hidden items-center gap-2 rounded-full border border-line-control bg-raised px-2.5 py-1 font-mono text-[11px] leading-none tracking-[0.04em] text-light lg:inline-flex">
          <span
            className="dot-live inline-block size-1.5 shrink-0 rounded-full bg-mint text-mint"
            aria-hidden="true"
          />
          100% Client-Side
        </span>
      </div>

      {/* Center: Shading Mode segmented control + Wireframe Overlay toggle */}
      <div className="flex items-center gap-2">
        <div
          className="seg"
          role="radiogroup"
          aria-label="Shading mode"
        >
          {SHADING_OPTIONS.map((opt) => {
            const active = shadingMode === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-selected={active}
                className="seg-btn"
                onClick={() => onShadingModeChange(opt.id)}
                title={`${opt.label} shading (${opt.keyHint})`}
              >
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          aria-pressed={wireframeEnabled}
          onClick={onWireframeToggle}
          title="Toggle Wireframe Overlay (W)"
          className={`inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            wireframeEnabled
              ? 'border-[#3a3a3a] bg-[#262626] text-white shadow-[inset_0_0_0_1px_#333333]'
              : 'border-line-control bg-control text-muted hover:border-line-hover hover:bg-control-hover hover:text-white'
          }`}
        >
          <Grid3x3 className="size-3.5" strokeWidth={1.6} />
          <span className="hidden sm:inline">Wireframe</span>
        </button>
      </div>

      {/* Right: Load Demo Pair + Export PNG Card (Primary white pill) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onLoadDemoPair}
          className="btn btn-secondary hidden sm:inline-flex"
          title="Reload built-in procedural Clean Topology vs. Melted Blob demo pair"
        >
          <RotateCcw className="size-3.5" strokeWidth={1.6} />
          <span>Load Demo Pair</span>
        </button>

        <button
          type="button"
          onClick={onExportCard}
          disabled={exporting}
          className="btn btn-primary disabled:opacity-60"
        >
          <Download className="size-3.5" strokeWidth={1.8} />
          <span>{exporting ? 'Exporting...' : 'Export PNG Card'}</span>
        </button>
      </div>
    </header>
  )
}

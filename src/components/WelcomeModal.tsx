import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { MintLogoMark } from './MintLogo'

interface WelcomeModalProps {
  open: boolean
  onClose: () => void
}

const CAPABILITIES = [
  {
    num: '01',
    title: 'Drop two .glb files side by side',
    description:
      'Drag models onto the left or right pane to inspect revisions, LODs, or generated meshes with synchronized orbit cameras.',
  },
  {
    num: '02',
    title: 'Reveal mesh topology instantly',
    description:
      'Switch between PBR, Clay, and Normals shading and layer a clean Wireframe overlay to expose surface artifacts and density.',
  },
  {
    num: '03',
    title: 'Compare real scale and structure',
    description:
      'Toggle True Scale (1:1 meters) against Normalized Fit, and audit triangles, named parts, materials, dimensions, and file size.',
  },
  {
    num: '04',
    title: 'Export a 1600×900 comparison card',
    description:
      'Rename either model label inline and download a branded PNG card ready for reviews, benchmarks, or posts.',
  },
] as const

export function WelcomeModal({ open, onClose }: WelcomeModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    cardRef.current?.focus({ preventScroll: true })

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="mint-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        className="mint-modal-card relative w-full max-w-[520px] overflow-hidden rounded-[12px] border border-line-strong bg-panel shadow-[0_30px_80px_-20px_rgb(0_0_0_/_0.9)] outline-none"
      >
        {/* Top Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close welcome guide"
          className="absolute right-4 top-4 inline-grid size-8 cursor-pointer place-items-center rounded-full border border-transparent text-muted transition-colors hover:border-line-control hover:bg-control hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="size-4" strokeWidth={1.6} />
        </button>

        {/* Header: 48px Mint logo tile + two-tone display title */}
        <div className="px-6 pb-5 pt-6 sm:px-7 sm:pt-7">
          <div className="flex items-center gap-3.5">
            <div className="rounded-[12px] shadow-[0_12px_32px_-12px_rgba(242,65,46,0.7)]">
              <MintLogoMark size={44} />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-dim">
                Mint · GLB Diff Studio
              </p>
              <h2
                id="welcome-modal-title"
                className="mt-0.5 text-[24px] font-normal leading-[1.2] tracking-[-0.04em] text-white"
              >
                Inspect two 3D models.
                <span className="block text-muted">
                  Zero uploads, right in your browser.
                </span>
              </h2>
            </div>
          </div>
        </div>

        {/* Hairline 4-step capability list */}
        <ul className="divide-y divide-line border-y border-line bg-ink">
          {CAPABILITIES.map((item) => (
            <li
              key={item.num}
              className="flex items-start gap-3.5 px-6 py-3.5 transition-colors hover:bg-raised sm:px-7"
            >
              <span className="mt-0.5 shrink-0 font-mono text-[11px] tracking-[0.08em] text-dim">
                {item.num}
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-normal leading-5 text-white">
                  {item.title}
                </p>
                <p className="mt-0.5 text-[13px] leading-[1.45] text-muted">
                  {item.description}
                </p>
              </div>
            </li>
          ))}
        </ul>

        {/* Footer: keyboard shortcuts meta + single white pill primary CTA */}
        <div className="flex flex-col gap-3 bg-panel px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <p className="font-mono text-[11px] tracking-[0.02em] text-dim">
            1–3 shading · W wireframe · G grid · R reset
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-primary h-9 px-5"
          >
            Start inspecting
          </button>
        </div>
      </div>
    </div>
  )
}

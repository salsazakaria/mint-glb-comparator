import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { ModelStats, ScaleMode, ShadingMode, SlotId } from '../types/comparator'
import { buildCleanSciFiCrate, buildMeltedBlobCrate } from './demoModels'
import {
  WIREFRAME_OVERLAY_FLAG,
  alignModelToFloor,
  computeModelStats,
  disposeObject3D,
  estimateGeometryBinaryBytes,
  isWireframeOverlay,
} from './modelUtils'

interface SlotRuntime {
  scene: THREE.Scene
  wrapper: THREE.Group
  grid: THREE.GridHelper
  root: THREE.Object3D | null
  maxDim: number
  dimensions: { width: number; height: number; depth: number }
}

export class SplitViewportEngine {
  private container: HTMLElement
  private canvas: HTMLCanvasElement
  private renderer: THREE.WebGLRenderer
  private pmremGenerator: THREE.PMREMGenerator
  private envRenderTarget: THREE.WebGLRenderTarget
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private resizeObserver: ResizeObserver
  private gltfLoader: GLTFLoader

  private slots: Record<SlotId, SlotRuntime>
  private originalMaterials = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>()
  private clayMaterial: THREE.MeshStandardMaterial
  private normalsMaterial: THREE.MeshNormalMaterial
  private wireframeDarkMaterial: THREE.MeshBasicMaterial
  private wireframeLightMaterial: THREE.MeshBasicMaterial
  private sharedMaterials: Set<THREE.Material>

  private shadingMode: ShadingMode = 'pbr'
  private wireframeEnabled = false
  private scaleMode: ScaleMode = 'true'
  private autoRotate = false

  private width = 1
  private height = 1
  private rafId: number | null = null
  private disposed = false

  constructor(container: HTMLElement, canvas: HTMLCanvasElement) {
    this.container = container
    this.canvas = canvas

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.06
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    // Local studio environment via RoomEnvironment (zero external network fetches)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer)
    const roomEnv = new RoomEnvironment()
    this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04)
    roomEnv.dispose()

    // Shared materials
    this.clayMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d4d4d8'),
      roughness: 0.65,
      metalness: 0.05,
    })
    this.normalsMaterial = new THREE.MeshNormalMaterial({
      flatShading: false,
    })
    this.wireframeDarkMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#090909'),
      wireframe: true,
      transparent: true,
      opacity: 0.34,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    this.wireframeLightMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      wireframe: true,
      transparent: true,
      opacity: 0.24,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    this.sharedMaterials = new Set<THREE.Material>([
      this.clayMaterial,
      this.normalsMaterial,
      this.wireframeDarkMaterial,
      this.wireframeLightMaterial,
    ])

    this.gltfLoader = new GLTFLoader()

    // Build scenes A and B sharing environment & lighting setup
    this.slots = {
      A: this.createSlotRuntime(),
      B: this.createSlotRuntime(),
    }

    // Shared PerspectiveCamera + OrbitControls attached to canvas (so floating UI overlays never conflict)
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.01, 500)
    this.camera.position.set(1.05, 0.78, 1.25)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.065
    this.controls.minDistance = 0.08
    this.controls.maxDistance = 120
    this.controls.maxPolarAngle = Math.PI * 0.495
    this.controls.autoRotate = this.autoRotate
    this.controls.autoRotateSpeed = 1.6
    this.controls.target.set(0, 0.28, 0)
    this.controls.update()

    // Resize handling
    this.resizeObserver = new ResizeObserver(() => this.handleResize())
    this.resizeObserver.observe(this.container)
    this.handleResize()

    this.animate()
  }

  private createSlotRuntime(): SlotRuntime {
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#090909')
    scene.environment = this.envRenderTarget.texture

    // Crisp monochrome studio three-point light rig
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35)
    keyLight.position.set(3.5, 5.5, 4.0)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xe5e7eb, 0.45)
    fillLight.position.set(-4.0, 2.5, 2.0)
    scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.55)
    rimLight.position.set(-1.5, 3.0, -4.5)
    scene.add(rimLight)

    // 1-meter precision floor grid (10m x 10m, 1m major squares via 10 divisions)
    const grid = new THREE.GridHelper(10, 10, 0x303030, 0x1a1a1a)
    grid.position.y = 0
    if (Array.isArray(grid.material)) {
      for (const m of grid.material) {
        m.transparent = true
        m.opacity = 0.75
      }
    } else {
      grid.material.transparent = true
      grid.material.opacity = 0.75
    }
    scene.add(grid)

    const wrapper = new THREE.Group()
    scene.add(wrapper)

    return {
      scene,
      wrapper,
      grid,
      root: null,
      maxDim: 1,
      dimensions: { width: 0, height: 0, depth: 0 },
    }
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect()
    const w = Math.max(Math.floor(rect.width), 2)
    const h = Math.max(Math.floor(rect.height), 2)
    if (w === this.width && h === this.height) return

    this.width = w
    this.height = h
    this.renderer.setSize(w, h, false)

    // Each split pane is half the canvas width
    this.camera.aspect = (w / 2) / h
    this.camera.updateProjectionMatrix()
    this.renderFrame()
  }

  private animate = (): void => {
    if (this.disposed) return
    this.rafId = requestAnimationFrame(this.animate)
    this.controls.update()
    this.renderFrame()
  }

  public renderFrame(): void {
    const halfW = Math.floor(this.width / 2)
    const rightW = this.width - halfW

    this.renderer.setScissorTest(true)

    // Left Half: Scene A
    this.renderer.setViewport(0, 0, halfW, this.height)
    this.renderer.setScissor(0, 0, halfW, this.height)
    this.renderer.render(this.slots.A.scene, this.camera)

    // Right Half: Scene B
    this.renderer.setViewport(halfW, 0, rightW, this.height)
    this.renderer.setScissor(halfW, 0, rightW, this.height)
    this.renderer.render(this.slots.B.scene, this.camera)

    this.renderer.setScissorTest(false)
  }

  private installObjectIntoSlot(
    slotId: SlotId,
    root: THREE.Object3D,
    fileSizeBytes: number,
    isDemo: boolean
  ): ModelStats {
    const slot = this.slots[slotId]

    // Dispose previous model cleanly
    if (slot.root) {
      slot.wrapper.remove(slot.root)
      disposeObject3D(slot.root, this.originalMaterials, this.sharedMaterials)
      slot.root = null
    }

    // Store original materials before applying active shading mode
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !isWireframeOverlay(obj)) {
        this.originalMaterials.set(obj, obj.material)
      }
    })

    // Center horizontally & rest bottom cleanly on floor (Y = 0)
    const { dimensions, maxDim } = alignModelToFloor(root)
    slot.root = root
    slot.maxDim = maxDim
    slot.dimensions = dimensions
    slot.wrapper.add(root)

    // Apply current scale mode, shading mode, and wireframe overlay
    this.applyScaleModeToSlot(slot)
    this.applyShadingToSlot(slot)
    this.applyWireframeToSlot(slot)

    const stats = computeModelStats(
      root,
      dimensions,
      fileSizeBytes,
      isDemo,
      this.originalMaterials
    )

    return stats
  }

  public loadDemoPair(): { statsA: ModelStats; statsB: ModelStats } {
    const cleanCrate = buildCleanSciFiCrate()
    const meltedBlob = buildMeltedBlobCrate()

    const bytesA = estimateGeometryBinaryBytes(cleanCrate)
    const bytesB = estimateGeometryBinaryBytes(meltedBlob)

    const statsA = this.installObjectIntoSlot('A', cleanCrate, bytesA, true)
    const statsB = this.installObjectIntoSlot('B', meltedBlob, bytesB, true)

    this.frameCamera()
    this.renderFrame()

    return { statsA, statsB }
  }

  public async loadGLBFile(slotId: SlotId, file: File): Promise<ModelStats> {
    const lowerName = file.name.toLowerCase()
    if (!lowerName.endsWith('.glb') && !lowerName.endsWith('.gltf')) {
      throw new Error('Unsupported file type. Please drop a binary .glb file.')
    }

    const buffer = await file.arrayBuffer()
    if (buffer.byteLength < 12) {
      throw new Error('File is too small to be a valid GLB model.')
    }

    // Validate binary glTF magic header when .glb
    if (lowerName.endsWith('.glb')) {
      const view = new DataView(buffer)
      const magic = view.getUint32(0, true)
      if (magic !== 0x46546c67) {
        throw new Error('Invalid GLB header. File may be corrupted or not a binary glTF.')
      }
    }

    let gltf
    try {
      gltf = await this.gltfLoader.parseAsync(buffer, '')
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Parser error'
      throw new Error(`Could not parse ${file.name}: ${detail}`)
    }

    // Verify at least one renderable mesh exists before replacing current slot
    let hasMesh = false
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) hasMesh = true
    })
    if (!hasMesh) {
      disposeObject3D(gltf.scene)
      throw new Error(`${file.name} contains no mesh geometry.`)
    }

    const stats = this.installObjectIntoSlot(slotId, gltf.scene, file.size, false)
    this.frameCamera()
    this.renderFrame()
    return stats
  }

  private applyScaleModeToSlot(slot: SlotRuntime): void {
    if (!slot.root) return
    if (this.scaleMode === 'normalized') {
      const factor = 1.0 / Math.max(slot.maxDim, 1e-4)
      slot.wrapper.scale.setScalar(factor)
    } else {
      slot.wrapper.scale.setScalar(1)
    }
    slot.wrapper.updateMatrixWorld(true)
  }

  private applyShadingToSlot(slot: SlotRuntime): void {
    if (!slot.root) return
    slot.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || isWireframeOverlay(obj)) return

      if (this.shadingMode === 'clay') {
        obj.material = this.clayMaterial
      } else if (this.shadingMode === 'normals') {
        obj.material = this.normalsMaterial
      } else {
        const orig = this.originalMaterials.get(obj)
        if (orig) obj.material = orig
      }
    })
  }

  private applyWireframeToSlot(slot: SlotRuntime): void {
    if (!slot.root) return
    const activeWireMat =
      this.shadingMode === 'pbr'
        ? this.wireframeLightMaterial
        : this.wireframeDarkMaterial

    const sourceMeshes: THREE.Mesh[] = []
    slot.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !isWireframeOverlay(obj)) {
        sourceMeshes.push(obj)
      }
    })

    for (const mesh of sourceMeshes) {
      let overlay = mesh.children.find((c) => isWireframeOverlay(c)) as
        | THREE.Mesh
        | undefined

      if (this.wireframeEnabled) {
        if (!overlay) {
          overlay = new THREE.Mesh(mesh.geometry, activeWireMat)
          overlay.userData[WIREFRAME_OVERLAY_FLAG] = true
          overlay.raycast = () => {}
          overlay.renderOrder = 2
          mesh.add(overlay)
        } else {
          overlay.material = activeWireMat
          overlay.visible = true
        }
      } else if (overlay) {
        overlay.visible = false
      }
    }
  }

  public setShadingMode(mode: ShadingMode): void {
    if (this.shadingMode === mode) return
    this.shadingMode = mode
    this.applyShadingToSlot(this.slots.A)
    this.applyShadingToSlot(this.slots.B)
    // Refresh wireframe contrast when switching between dark PBR and light Clay/Normals
    if (this.wireframeEnabled) {
      this.applyWireframeToSlot(this.slots.A)
      this.applyWireframeToSlot(this.slots.B)
    }
    this.renderFrame()
  }

  public setWireframeEnabled(enabled: boolean): void {
    if (this.wireframeEnabled === enabled) return
    this.wireframeEnabled = enabled
    this.applyWireframeToSlot(this.slots.A)
    this.applyWireframeToSlot(this.slots.B)
    this.renderFrame()
  }

  public setScaleMode(mode: ScaleMode): void {
    if (this.scaleMode === mode) return
    this.scaleMode = mode
    this.applyScaleModeToSlot(this.slots.A)
    this.applyScaleModeToSlot(this.slots.B)
    this.frameCamera()
    this.renderFrame()
  }

  public setGridVisible(visible: boolean): void {
    this.slots.A.grid.visible = visible
    this.slots.B.grid.visible = visible
    this.renderFrame()
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled
    this.controls.autoRotate = enabled
  }

  /**
   * Auto-frames the shared camera to fit the larger of the two loaded models
   * at a crisp 3/4 studio angle.
   */
  public frameCamera(): void {
    let maxRadius = 0.45
    let maxHeight = 0.56

    for (const id of ['A', 'B'] as const) {
      const slot = this.slots[id]
      if (!slot.root) continue

      const scale = slot.wrapper.scale.x
      const w = slot.dimensions.width * scale
      const h = slot.dimensions.height * scale
      const d = slot.dimensions.depth * scale
      const radius = Math.sqrt(w * w + h * h + d * d) * 0.5
      if (radius > maxRadius) maxRadius = radius
      if (h > maxHeight) maxHeight = h
    }

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov)
    const halfPaneAspect = Math.max(this.camera.aspect, 0.55)
    const hFov = 2 * Math.atan(Math.tan(fovRad / 2) * halfPaneAspect)
    const limitingFov = Math.min(fovRad, hFov)

    const distance = Math.max((maxRadius / Math.sin(limitingFov / 2)) * 1.18, 0.55)
    const targetY = maxHeight * 0.48

    const azimuth = THREE.MathUtils.degToRad(34)
    const elevation = THREE.MathUtils.degToRad(22)

    const cosEl = Math.cos(elevation)
    this.camera.position.set(
      distance * cosEl * Math.sin(azimuth),
      targetY + distance * Math.sin(elevation),
      distance * cosEl * Math.cos(azimuth)
    )

    this.camera.near = Math.max(distance / 200, 0.005)
    this.camera.far = Math.max(distance * 50, 200)
    this.camera.updateProjectionMatrix()

    this.controls.target.set(0, targetY, 0)
    this.controls.minDistance = Math.max(maxRadius * 0.6, 0.05)
    this.controls.maxDistance = Math.max(distance * 8, 25)
    this.controls.update()
    this.renderFrame()
  }

  public captureCanvasForExport(): HTMLCanvasElement {
    this.renderFrame()
    return this.canvas
  }

  public dispose(): void {
    this.disposed = true
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }

    this.resizeObserver.disconnect()
    this.controls.dispose()

    for (const id of ['A', 'B'] as const) {
      const slot = this.slots[id]
      if (slot.root) {
        disposeObject3D(slot.root, this.originalMaterials, this.sharedMaterials)
        slot.root = null
      }
      slot.grid.geometry.dispose()
      if (Array.isArray(slot.grid.material)) {
        slot.grid.material.forEach((m) => m.dispose())
      } else {
        slot.grid.material.dispose()
      }
    }

    for (const mat of this.sharedMaterials) {
      mat.dispose()
    }

    this.envRenderTarget.dispose()
    this.pmremGenerator.dispose()
    this.renderer.dispose()
  }
}

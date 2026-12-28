import { useEffect, useRef } from 'react'
import * as THREE from 'three'

interface OrbitalCanvasProps {
  accentColor: string
  calmMode: boolean
}

/**
 * Lightweight WebGL2 orbital starfield & mentor-tinted planet backdrop.
 * Tuned for Lenovo G50-80 (Intel HD 5500, 4-8 GB RAM):
 * - Single WebGL context shared across all screens
 * - 4 draw calls total, < 1,500 triangles, 0 textures, 0 shadows, 0 post-processing
 * - DPR capped at 1.5; pauses rAF loop completely in Calm Mode or hidden tabs
 * - Full GPU disposal on unmount and silent CSS fallback if WebGL is unavailable
 */
export function OrbitalCanvas({ accentColor, calmMode }: OrbitalCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const accentRef = useRef(accentColor)
  const calmRef = useRef(calmMode)
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const planetMatRef = useRef<THREE.MeshStandardMaterial | null>(null)
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null)
  const renderOnceRef = useRef<(() => void) | null>(null)
  const syncLoopRef = useRef<(() => void) | null>(null)

  accentRef.current = accentColor
  calmRef.current = calmMode

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let renderer: THREE.WebGLRenderer | null = null
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      })
    } catch {
      // WebGL unavailable — CSS .star-backdrop continues cleanly.
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.setClearColor(0x000000, 0)
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80)
    camera.position.set(0, 0.6, 10.5)

    // Lightweight 2-light setup (no shadows)
    const hemi = new THREE.HemisphereLight(0xc6d2f0, 0x0b1026, 0.95)
    const keyLight = new THREE.DirectionalLight(new THREE.Color(accentRef.current), 1.6)
    keyLight.position.set(6, 5, 6)
    keyLightRef.current = keyLight
    scene.add(hemi, keyLight)

    // Draw call 1: Procedural starfield Points (0 textures, 340 vertices)
    const starCount = 340
    const starPositions = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3
      starPositions[i3] = (((i * 73) % 200) / 100 - 1) * 18
      starPositions[i3 + 1] = (((i * 41) % 200) / 100 - 1) * 11
      starPositions[i3 + 2] = -2 - ((i * 29) % 18)
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.085,
      transparent: true,
      opacity: 0.58,
      sizeAttenuation: true,
      depthWrite: false,
    })
    const stars = new THREE.Points(starGeo, starMat)
    scene.add(stars)

    // Orbital group positioned gracefully in upper-right distance so text stays 100% legible
    const orbitGroup = new THREE.Group()
    orbitGroup.position.set(5.4, 2.2, -2.5)
    scene.add(orbitGroup)

    // Draw call 2: Low-poly stylized planet (320 triangles)
    const planetGeo = new THREE.IcosahedronGeometry(1.45, 2)
    const planetMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1d2b57'),
      emissive: new THREE.Color(accentRef.current),
      emissiveIntensity: 0.16,
      roughness: 0.65,
      metalness: 0.18,
      flatShading: true,
    })
    planetMatRef.current = planetMat
    const planet = new THREE.Mesh(planetGeo, planetMat)
    orbitGroup.add(planet)

    // Draw call 3: Tilted orbital ring (static matrixAutoUpdate = false)
    const ringGeo = new THREE.TorusGeometry(2.3, 0.03, 8, 56)
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentRef.current),
      transparent: true,
      opacity: 0.34,
    })
    ringMatRef.current = ringMat
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = Math.PI * 0.39
    ring.rotation.y = Math.PI * 0.12
    ring.matrixAutoUpdate = false
    ring.updateMatrix()
    orbitGroup.add(ring)

    // Draw call 4: Tiny orbiting moon satellite (80 triangles)
    const moonGeo = new THREE.IcosahedronGeometry(0.22, 1)
    const moonMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.72,
      metalness: 0.1,
      flatShading: true,
    })
    const moon = new THREE.Mesh(moonGeo, moonMat)
    moon.position.set(2.3, 0, 0)
    orbitGroup.add(moon)

    // Pre-position moon nicely for static Calm Mode frame
    let angle = 0.85
    const positionMoon = (a: number) => {
      moon.position.set(Math.cos(a) * 2.3, Math.sin(a) * 0.48, Math.sin(a) * 1.1)
    }
    positionMoon(angle)

    const renderFrame = () => {
      renderer?.render(scene, camera)
    }
    renderOnceRef.current = renderFrame

    let lastTime = performance.now()
    const animate = () => {
      const now = performance.now()
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      planet.rotation.y += dt * 0.16
      stars.rotation.y += dt * 0.008
      angle += dt * 0.34
      positionMoon(angle)
      renderFrame()
    }

    const syncLoop = () => {
      if (!renderer) return
      if (calmRef.current || document.hidden) {
        renderer.setAnimationLoop(null)
        renderFrame()
      } else {
        lastTime = performance.now()
        renderer.setAnimationLoop(animate)
      }
    }
    syncLoopRef.current = syncLoop

    const handleResize = () => {
      if (!renderer) return
      const w = window.innerWidth
      const h = window.innerHeight
      camera.aspect = w / Math.max(1, h)
      camera.updateProjectionMatrix()
      // Move planet gently off-center on narrow mobile screens
      orbitGroup.position.set(w < 640 ? 2.6 : 5.4, w < 640 ? 3.2 : 2.2, -2.5)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setSize(w, h)
      renderFrame()
    }

    const handleVisibility = () => syncLoop()

    handleResize()
    syncLoop()

    window.addEventListener('resize', handleResize)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', handleVisibility)
      renderer?.setAnimationLoop(null)
      renderOnceRef.current = null
      syncLoopRef.current = null
      starGeo.dispose()
      starMat.dispose()
      planetGeo.dispose()
      planetMat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      moonGeo.dispose()
      moonMat.dispose()
      renderer?.dispose()
      if (renderer?.domElement && renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement)
      }
    }
  }, [])

  // React to mentor accent color changes without recreating the WebGL context
  useEffect(() => {
    const color = new THREE.Color(accentColor)
    if (ringMatRef.current) ringMatRef.current.color.copy(color)
    if (planetMatRef.current) planetMatRef.current.emissive.copy(color)
    if (keyLightRef.current) keyLightRef.current.color.copy(color)
    renderOnceRef.current?.()
  }, [accentColor])

  // Immediately pause or resume the animation loop when Calm Mode toggles
  useEffect(() => {
    syncLoopRef.current?.()
  }, [calmMode])

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-85"
    />
  )
}

export default OrbitalCanvas

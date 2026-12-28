import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { Box, HelpCircle, MousePointerClick } from 'lucide-react'
import type { HeroDefinition, VideoScene } from '../types'

export interface Deck3DStageProps {
  scenes: VideoScene[]
  activeIndex: number
  onSelectScene: (index: number) => void
  onOpenQuiz?: () => void
  missionTitle: string
  nasaImageUrl: string
  hero: HeroDefinition
  calmMode: boolean
  hasUnsolvedQuiz?: boolean
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const lines: string[] = []
  let line = words[0]
  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate
    } else {
      lines.push(line)
      line = words[i]
      if (lines.length === maxLines - 1) break
    }
  }
  const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length
  if (consumed < words.length && lines.length < maxLines) {
    let tail = words.slice(consumed).join(' ')
    while (tail.length > 4 && ctx.measureText(`${tail}…`).width > maxWidth) {
      tail = tail.slice(0, -1).trimEnd()
    }
    lines.push(consumed + tail.split(/\s+/).length < words.length ? `${tail}…` : tail)
  } else if (lines.length < maxLines) {
    lines.push(line)
  }
  return lines.slice(0, maxLines)
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function paintSlideCanvas(
  canvas: HTMLCanvasElement,
  scene: VideoScene,
  index: number,
  total: number,
  missionTitle: string,
  hero: HeroDefinition,
  isActive: boolean,
  nasaImg: HTMLImageElement | null
): void {
  const w = canvas.width
  const h = canvas.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const accent = hero.accent_color || '#F5B942'
  const secondary = hero.secondary_color || '#2DD4BF'

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#091029')
  bg.addColorStop(0.55, '#111A3A')
  bg.addColorStop(1, '#070B1E')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle ambient accent glow in top-right
  const glow = ctx.createRadialGradient(w * 0.8, h * 0.2, 16, w * 0.8, h * 0.2, 420)
  glow.addColorStop(0, `${accent}44`)
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Light holographic grid (ultra-low contrast)
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.045)'
  ctx.lineWidth = 1
  for (let gx = 64; gx < w; gx += 64) {
    ctx.beginPath()
    ctx.moveTo(gx, 0)
    ctx.lineTo(gx, h)
    ctx.stroke()
  }
  for (let gy = 64; gy < h; gy += 64) {
    ctx.beginPath()
    ctx.moveTo(0, gy)
    ctx.lineTo(w, gy)
    ctx.stroke()
  }

  // Outer comic/hologram border
  ctx.strokeStyle = isActive ? accent : 'rgba(255,255,255,0.28)'
  ctx.lineWidth = isActive ? 10 : 5
  roundRect(ctx, 14, 14, w - 28, h - 28, 26)
  ctx.stroke()

  // Top accent bar
  ctx.fillStyle = accent
  roundRect(ctx, 36, 36, 178, 42, 12)
  ctx.fill()
  ctx.fillStyle = '#070B1E'
  ctx.font = '800 22px system-ui, -apple-system, sans-serif'
  ctx.fillText(`SLIDE 0${index + 1} / 0${total}`, 54, 65)

  // Emotion tag pill
  const emotion = (scene.hero_emotion || 'excited').toUpperCase()
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  roundRect(ctx, 228, 36, 170, 42, 12)
  ctx.fill()
  ctx.fillStyle = secondary
  ctx.font = '700 20px system-ui, -apple-system, sans-serif'
  ctx.fillText(emotion, 248, 65)

  // Mission title top-right
  ctx.fillStyle = 'rgba(198,210,240,0.85)'
  ctx.font = '600 19px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'right'
  const shortTitle =
    missionTitle.length > 34 ? `${missionTitle.slice(0, 32)}…` : missionTitle
  ctx.fillText(shortTitle, w - 44, 64)
  ctx.textAlign = 'left'

  // Right-hand media frame (NASA photo or holographic keyword emblem)
  const imgX = 636
  const imgY = 108
  const imgW = 342
  const imgH = 340
  ctx.save()
  roundRect(ctx, imgX, imgY, imgW, imgH, 22)
  ctx.clip()
  if (nasaImg && nasaImg.complete && nasaImg.naturalWidth > 0) {
    // Cover-crop photo into frame
    const scale = Math.max(imgW / nasaImg.naturalWidth, imgH / nasaImg.naturalHeight)
    const dw = nasaImg.naturalWidth * scale
    const dh = nasaImg.naturalHeight * scale
    ctx.drawImage(nasaImg, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh)
    const shade = ctx.createLinearGradient(0, imgY + imgH * 0.55, 0, imgY + imgH)
    shade.addColorStop(0, 'rgba(7,11,30,0)')
    shade.addColorStop(1, 'rgba(7,11,30,0.86)')
    ctx.fillStyle = shade
    ctx.fillRect(imgX, imgY, imgW, imgH)
  } else {
    const ph = ctx.createLinearGradient(imgX, imgY, imgX + imgW, imgY + imgH)
    ph.addColorStop(0, '#16214D')
    ph.addColorStop(1, '#090F27')
    ctx.fillStyle = ph
    ctx.fillRect(imgX, imgY, imgW, imgH)
    // Orbital rings graphic
    ctx.strokeStyle = `${accent}77`
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(imgX + imgW / 2, imgY + imgH / 2 - 12, 110, 42, -0.32, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(imgX + imgW / 2, imgY + imgH / 2 - 12, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = '72px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(hero.badge_emoji || '🚀', imgX + imgW / 2, imgY + imgH / 2 + 12)
    ctx.textAlign = 'left'
  }
  ctx.restore()

  ctx.strokeStyle = `${accent}99`
  ctx.lineWidth = 3
  roundRect(ctx, imgX, imgY, imgW, imgH, 22)
  ctx.stroke()

  // Visual keyword ribbon at bottom of media box
  if (scene.visual_keyword) {
    ctx.fillStyle = 'rgba(7,11,30,0.88)'
    roundRect(ctx, imgX + 16, imgY + imgH - 58, imgW - 32, 42, 12)
    ctx.fill()
    ctx.fillStyle = '#F8FAFC'
    ctx.font = '700 18px system-ui, -apple-system, sans-serif'
    const kw =
      scene.visual_keyword.length > 26
        ? `${scene.visual_keyword.slice(0, 24)}…`
        : scene.visual_keyword
    ctx.fillText(`🔍 ${kw.toUpperCase()}`, imgX + 30, imgY + imgH - 31)
  }

  // Left-hand Headline
  ctx.fillStyle = '#F8FAFC'
  ctx.font = '800 44px system-ui, -apple-system, sans-serif'
  const headlineLines = wrapCanvasText(ctx, scene.headline, 560, 2)
  let hy = 152
  headlineLines.forEach((ln) => {
    ctx.fillText(ln, 44, hy)
    hy += 52
  })

  // Divider accent bar
  ctx.fillStyle = accent
  roundRect(ctx, 44, hy - 28, 120, 7, 4)
  ctx.fill()

  // Caption / takeaway body
  ctx.fillStyle = '#E2E8F0'
  ctx.font = '500 28px system-ui, -apple-system, sans-serif'
  const captionLines = wrapCanvasText(ctx, scene.caption_text || scene.narration_script, 560, 5)
  let cy = hy + 26
  captionLines.forEach((ln) => {
    ctx.fillText(ln, 44, cy)
    cy += 38
  })

  // Footer hero attribution + quiz badge
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  roundRect(ctx, 40, h - 98, 564, 60, 14)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.font = '800 23px system-ui, -apple-system, sans-serif'
  ctx.fillText(`${hero.badge_emoji || '⚡'} ${hero.name}`, 58, h - 60)
  ctx.fillStyle = '#C6D2F0'
  ctx.font = '600 19px system-ui, -apple-system, sans-serif'
  ctx.fillText(`· ${hero.title}`, 58 + ctx.measureText(`${hero.badge_emoji || '⚡'} ${hero.name} `).width + 16, h - 61)

  const hasQuiz =
    Boolean(scene.checkpoint_question) &&
    (scene.correct_option === 'A' || scene.correct_option === 'B')
  if (hasQuiz) {
    ctx.fillStyle = '#F5B942'
    roundRect(ctx, 636, h - 98, 342, 60, 14)
    ctx.fill()
    ctx.fillStyle = '#070B1E'
    ctx.font = '800 22px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('⚡ CHECKPOINT QUIZ READY', 636 + 342 / 2, h - 60)
    ctx.textAlign = 'left'
  }
}

/**
 * Lightweight Three.js WebGL2 3D Interactive PPT / Holographic Slide Deck.
 * Lenovo G50-80 safe:
 * - DPR capped at 1.5, zero shadows, zero post-processing
 * - <= 12 draw calls (1 starfield + 1 ring + 1 floor grid + up to ~8 slides)
 * - Pauses rAF loop when calmMode or tab hidden
 * - Full disposal of geometries, materials, CanvasTextures, and renderer
 */
export function Deck3DStage({
  scenes,
  activeIndex,
  onSelectScene,
  onOpenQuiz,
  missionTitle,
  nasaImageUrl,
  hero,
  calmMode,
  hasUnsolvedQuiz,
}: Deck3DStageProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  const activeIndexRef = useRef(activeIndex)
  const calmRef = useRef(calmMode)
  const onSelectRef = useRef(onSelectScene)
  activeIndexRef.current = activeIndex
  calmRef.current = calmMode
  onSelectRef.current = onSelectScene

  const focusRef = useRef<((idx: number, instant?: boolean) => void) | null>(null)
  const repaintRef = useRef<((idx: number) => void) | null>(null)
  const syncLoopRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host || scenes.length === 0) return

    let renderer: THREE.WebGLRenderer | null = null
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      })
    } catch {
      setWebglUnavailable(true)
      return
    }

    const getSize = () => ({
      w: Math.max(300, host.clientWidth || 640),
      h: Math.max(220, host.clientHeight || 360),
    })

    const initialSize = getSize()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setSize(initialSize.w, initialSize.h)
    renderer.setClearColor(0x070b1e, 1)
    host.appendChild(renderer.domElement)

    const threeScene = new THREE.Scene()
    threeScene.fog = new THREE.FogExp2(0x070b1e, 0.042)

    const camera = new THREE.PerspectiveCamera(44, initialSize.w / initialSize.h, 0.1, 80)

    const accentColor = new THREE.Color(hero.accent_color || '#F5B942')

    // Subtle cosmic starfield (1 draw call, 260 points)
    const starCount = 260
    const starPos = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3
      starPos[i3] = (((i * 83) % 200) / 100 - 1) * 20
      starPos[i3 + 1] = (((i * 47) % 200) / 100 - 1) * 10
      starPos[i3 + 2] = (((i * 61) % 200) / 100 - 1) * 18 - 4
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.08,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
    const stars = new THREE.Points(starGeo, starMat)
    threeScene.add(stars)

    // Holographic pedestal ring below the slide arc (1 draw call)
    const ringGeo = new THREE.TorusGeometry(6.8, 0.045, 8, 72)
    const ringMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.35,
    })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(0, -1.85, 0)
    threeScene.add(ring)

    // Arrange slides gently in a curved horizontal deck arc
    const slideCount = scenes.length
    const arcRadius = 7.4
    const arcStep = slideCount <= 2 ? 0.62 : Math.min(0.68, 2.3 / Math.max(1, slideCount - 1))
    const slideGeo = new THREE.PlaneGeometry(4.8, 2.7)

    interface SlideEntry {
      mesh: THREE.Mesh
      canvas: HTMLCanvasElement
      texture: THREE.CanvasTexture
      material: THREE.MeshBasicMaterial
      angle: number
      sceneIndex: number
    }

    const entries: SlideEntry[] = []
    let nasaImg: HTMLImageElement | null = null

    scenes.forEach((sc, idx) => {
      const offset = idx - (slideCount - 1) / 2
      const angle = offset * arcStep

      const canvas = document.createElement('canvas')
      canvas.width = 1024
      canvas.height = 576
      paintSlideCanvas(canvas, sc, idx, slideCount, missionTitle, hero, idx === activeIndexRef.current, null)

      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.minFilter = THREE.LinearFilter
      texture.magFilter = THREE.LinearFilter

      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: idx === activeIndexRef.current ? 1 : 0.62,
      })

      const mesh = new THREE.Mesh(slideGeo, material)
      mesh.position.set(Math.sin(angle) * arcRadius, 0, -Math.cos(angle) * arcRadius + arcRadius - 5.2)
      mesh.rotation.y = -angle
      mesh.userData = { sceneIndex: idx }
      threeScene.add(mesh)

      entries.push({ mesh, canvas, texture, material, angle, sceneIndex: idx })
    })

    const repaintSlides = (activeIdx: number) => {
      entries.forEach((entry) => {
        paintSlideCanvas(
          entry.canvas,
          scenes[entry.sceneIndex],
          entry.sceneIndex,
          slideCount,
          missionTitle,
          hero,
          entry.sceneIndex === activeIdx,
          nasaImg
        )
        entry.texture.needsUpdate = true
      })
    }
    repaintRef.current = repaintSlides

    // Optional NASA photo loaded via same-origin proxy to avoid CORS canvas taint
    if (nasaImageUrl) {
      const proxied = nasaImageUrl.startsWith('https://images-assets.nasa.gov/')
        ? `/api/image-proxy?url=${encodeURIComponent(nasaImageUrl)}`
        : nasaImageUrl
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        nasaImg = img
        repaintSlides(activeIndexRef.current)
        renderOnce()
      }
      img.onerror = () => {
        nasaImg = null
      }
      img.src = proxied
    }

    // Camera rig state
    const lookTarget = new THREE.Vector3(0, 0, -5)
    let tiltX = 0
    let tiltY = 0
    let dragActive = false
    let movedDist = 0
    let startX = 0
    let startY = 0

    const getCameraGoal = (idx: number) => {
      const entry = entries[Math.max(0, Math.min(entries.length - 1, idx))]
      const pos = entry.mesh.position
      const forwardX = Math.sin(entry.angle)
      const forwardZ = -Math.cos(entry.angle)
      const dist = 5.45
      return {
        camX: pos.x - forwardX * dist,
        camY: pos.y + 0.14,
        camZ: pos.z - forwardZ * dist,
        tgtX: pos.x,
        tgtY: pos.y,
        tgtZ: pos.z,
      }
    }

    const baseCam = { x: 0, y: 0.14, z: 0 }
    const renderOnce = () => {
      if (!renderer) return
      camera.position.set(baseCam.x + tiltX * 1.15, baseCam.y + tiltY * 0.65, baseCam.z)
      camera.lookAt(lookTarget)
      renderer.render(threeScene, camera)
    }

    const focusSlide = (idx: number, instant = false) => {
      const goal = getCameraGoal(idx)
      repaintSlides(idx)
      entries.forEach((entry) => {
        const isCurrent = entry.sceneIndex === idx
        if (instant || calmRef.current) {
          entry.material.opacity = isCurrent ? 1 : 0.6
          entry.mesh.scale.setScalar(isCurrent ? 1.03 : 0.94)
        } else {
          gsap.to(entry.material, {
            opacity: isCurrent ? 1 : 0.6,
            duration: 0.45,
            ease: 'power2.out',
          })
          gsap.to(entry.mesh.scale, {
            x: isCurrent ? 1.03 : 0.94,
            y: isCurrent ? 1.03 : 0.94,
            z: 1,
            duration: 0.45,
            ease: 'power2.out',
          })
        }
      })

      if (instant || calmRef.current) {
        gsap.killTweensOf(baseCam)
        gsap.killTweensOf(lookTarget)
        baseCam.x = goal.camX
        baseCam.y = goal.camY
        baseCam.z = goal.camZ
        lookTarget.set(goal.tgtX, goal.tgtY, goal.tgtZ)
        renderOnce()
      } else {
        gsap.to(baseCam, {
          x: goal.camX,
          y: goal.camY,
          z: goal.camZ,
          duration: 0.72,
          ease: 'power3.out',
          onUpdate: renderOnce,
        })
        gsap.to(lookTarget, {
          x: goal.tgtX,
          y: goal.tgtY,
          z: goal.tgtZ,
          duration: 0.72,
          ease: 'power3.out',
        })
      }
    }
    focusRef.current = focusSlide

    focusSlide(activeIndexRef.current, true)

    // Pointer drag orbit + click-on-slide raycasting
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()

    const onPointerDown = (e: PointerEvent) => {
      dragActive = true
      movedDist = 0
      startX = e.clientX
      startY = e.clientY
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!dragActive) return
      const dx = e.clientX - startX
      const dy = e.clientY - startY
      movedDist += Math.hypot(dx, dy)
      startX = e.clientX
      startY = e.clientY
      tiltX = Math.max(-1, Math.min(1, tiltX - dx * 0.0055))
      tiltY = Math.max(-0.6, Math.min(0.6, tiltY + dy * 0.0045))
      renderOnce()
    }

    const onPointerUp = (e: PointerEvent) => {
      if (!dragActive) return
      dragActive = false
      // Spring tilt gently back toward center when not in Calm Mode
      if (!calmRef.current) {
        gsap.to({ tx: tiltX, ty: tiltY }, {
          tx: 0,
          ty: 0,
          duration: 0.6,
          ease: 'power2.out',
          onUpdate: function () {
            const t = this.targets()[0] as { tx: number; ty: number }
            tiltX = t.tx
            tiltY = t.ty
            renderOnce()
          },
        })
      }
      if (movedDist < 6 && renderer) {
        const rect = renderer.domElement.getBoundingClientRect()
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointer, camera)
        const hits = raycaster.intersectObjects(entries.map((it) => it.mesh))
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData?.sceneIndex
          if (typeof hitIdx === 'number' && hitIdx !== activeIndexRef.current) {
            onSelectRef.current(hitIdx)
          }
        }
      }
    }

    const dom = renderer.domElement
    dom.style.cursor = 'grab'
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    // Subtle idle breathing loop (paused completely in Calm Mode or hidden tab)
    let elapsed = 0
    let lastTs = performance.now()
    const animate = () => {
      const now = performance.now()
      const dt = Math.min(0.05, (now - lastTs) / 1000)
      lastTs = now
      elapsed += dt
      stars.rotation.y += dt * 0.012
      ring.rotation.z += dt * 0.06
      const activeEntry = entries[activeIndexRef.current]
      if (activeEntry) {
        activeEntry.mesh.position.y = Math.sin(elapsed * 1.4) * 0.06
      }
      renderOnce()
    }

    const syncLoop = () => {
      if (!renderer) return
      if (calmRef.current || document.hidden) {
        renderer.setAnimationLoop(null)
        renderOnce()
      } else {
        lastTs = performance.now()
        renderer.setAnimationLoop(animate)
      }
    }
    syncLoopRef.current = syncLoop
    syncLoop()

    const onResize = () => {
      if (!renderer || !host) return
      const { w, h } = getSize()
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setSize(w, h)
      renderOnce()
    }
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', syncLoop)

    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', syncLoop)
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      renderer?.setAnimationLoop(null)
      gsap.killTweensOf(baseCam)
      gsap.killTweensOf(lookTarget)
      focusRef.current = null
      repaintRef.current = null
      syncLoopRef.current = null
      entries.forEach((entry) => {
        gsap.killTweensOf(entry.material)
        gsap.killTweensOf(entry.mesh.scale)
        entry.texture.dispose()
        entry.material.dispose()
      })
      slideGeo.dispose()
      starGeo.dispose()
      starMat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      renderer?.dispose()
      if (dom.parentNode === host) {
        host.removeChild(dom)
      }
    }
    // Recreate deck only when mission scenes, hero, or NASA photo URL changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes, missionTitle, nasaImageUrl, hero.id, hero.accent_color, hero.name])

  useEffect(() => {
    focusRef.current?.(activeIndex, false)
  }, [activeIndex])

  useEffect(() => {
    syncLoopRef.current?.()
  }, [calmMode])

  if (webglUnavailable) {
    const sc = scenes[activeIndex] || scenes[0]
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-white/15 bg-[#091029] p-6 text-center">
        <Box className="h-10 w-10 text-[#F5B942]" />
        <p className="mt-2 font-display text-lg font-bold text-[#F8FAFC]">{sc?.headline}</p>
        <p className="mt-1 max-w-md text-sm text-[#C6D2F0]">{sc?.caption_text}</p>
        <p className="mt-3 text-xs text-[#C6D2F0]/80">
          WebGL2 3D deck is unavailable on this browser — switch to 16:9 Edit or 9:16 Short.
        </p>
      </div>
    )
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#070B1E]">
      <div ref={hostRef} className="h-full w-full touch-none" aria-label="Interactive 3D holographic slide deck" />

      {/* Top-left 3D mode badge */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-white/20 bg-[#070B1E]/80 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#F5B942] backdrop-blur-sm">
        <Box className="h-3.5 w-3.5" />
        3D Holographic Deck · {activeIndex + 1}/{scenes.length}
      </div>

      {/* Bottom hint bar + optional quiz button */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#070B1E]/80 px-3 py-1 text-[11px] font-bold text-[#C6D2F0] backdrop-blur-sm">
          <MousePointerClick className="h-3.5 w-3.5 text-[#2DD4BF]" />
          Drag to orbit · Click side slides to jump
        </span>

        {hasUnsolvedQuiz && onOpenQuiz && (
          <button
            type="button"
            onClick={onOpenQuiz}
            className="pointer-events-auto tap-target inline-flex items-center gap-1.5 rounded-full bg-[#F5B942] px-4 py-1.5 text-xs font-extrabold text-[#070B1E] shadow-lg transition hover:brightness-110"
          >
            <HelpCircle className="h-4 w-4" />
            Take Checkpoint Quiz
          </button>
        )}
      </div>
    </div>
  )
}

export default Deck3DStage

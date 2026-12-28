import React from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import type { HeroDefinition, VideoScene } from '../types'

export interface SpaceSceneProps {
  scene: VideoScene
  missionTitle: string
  nasaImageUrl: string
  hero: HeroDefinition
  calmMode: boolean
  imageFailed: boolean
  onImageError: () => void
  shortMode?: boolean
}

const EMOTION_META: Record<string, { label: string; sfx: string; tone: string }> = {
  excited: { label: 'POW! EXCITED', sfx: 'BOOM!', tone: '#F5B942' },
  thinking: { label: 'HM! THINKING', sfx: 'ZAP!', tone: '#60A5FA' },
  curious: { label: 'WHOA! CURIOUS', sfx: 'WHOOSH!', tone: '#2DD4BF' },
  proud: { label: 'EPIC! PROUD', sfx: 'VICTORY!', tone: '#34D399' },
}

const SPEED_RAYS = Array.from({ length: 18 }, (_, i) => i * 20)

export const SpaceScene: React.FC<SpaceSceneProps> = ({
  scene,
  missionTitle,
  nasaImageUrl,
  hero,
  calmMode,
  imageFailed,
  onImageError,
  shortMode = false,
}) => {
  const frame = useCurrentFrame()
  const { fps, durationInFrames } = useVideoConfig()

  const slam = calmMode
    ? interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' })
    : spring({ frame, fps, config: { damping: 11, stiffness: 150, mass: 0.75 } })

  const heroSlide = calmMode
    ? 0
    : interpolate(slam, [0, 1], [shortMode ? -90 : -110, 0])

  const photoSlide = calmMode
    ? 0
    : interpolate(slam, [0, 1], [shortMode ? 90 : 110, 0])

  // Brief motion-comic impact camera punch on frames 0-9
  const impactScale = calmMode
    ? 1
    : interpolate(frame, [0, 5, 12], [1.08, 1.02, 1], { extrapolateRight: 'clamp' })

  const microShakeX =
    calmMode || frame > 9 ? 0 : Math.sin(frame * 2.8) * (9 - frame) * 0.7

  // Anime/comic-edit opening impact flash (frames 0-4)
  const flashOpacity =
    calmMode || frame > 5 ? 0 : interpolate(frame, [0, 2, 5], [0.72, 0.35, 0], { extrapolateRight: 'clamp' })

  const imageZoom = calmMode ? 1 : interpolate(frame, [0, durationInFrames], [1, 1.12])
  const sfxPop = calmMode
    ? 1
    : spring({ frame: Math.max(0, frame - 3), fps, config: { damping: 9, stiffness: 180 } })
  const rayRotate = calmMode ? 0 : (frame * 0.18) % 360

  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)))
  const words = scene.caption_text.split(/\s+/).filter(Boolean)
  const highlightedCount = Math.max(1, Math.ceil(progress * words.length * 1.15))

  const emotion = EMOTION_META[scene.hero_emotion] || EMOTION_META.excited
  const comicPanelTitle = scene.headline.toUpperCase()

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0B1026',
        background: `radial-gradient(circle at 50% 42%, ${hero.accent_color}45 0%, #162044 50%, #050814 100%)`,
        color: '#F8FAFC',
        fontFamily: '"Nunito", system-ui, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Animated Radial Comic Speed-Lines */}
      <div
        style={{
          position: 'absolute',
          inset: '-45%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `rotate(${rayRotate}deg)`,
          pointerEvents: 'none',
          opacity: 0.22,
        }}
      >
        {SPEED_RAYS.map((deg) => (
          <div
            key={deg}
            style={{
              position: 'absolute',
              width: '140%',
              height: deg % 40 === 0 ? 18 : 8,
              background: `linear-gradient(90deg, ${hero.accent_color} 0%, transparent 32%, transparent 68%, #F8FAFC 100%)`,
              transform: `rotate(${deg}deg)`,
            }}
          />
        ))}
      </div>

      {/* Halftone Ben-Day Dot Texture */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(5, 8, 20, 0.35) 2px, transparent 2px)',
          backgroundSize: '12px 12px',
          pointerEvents: 'none',
        }}
      />

      {/* Comic Border Frame + Impact Camera Wrapper */}
      <div
        style={{
          position: 'relative',
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: shortMode ? '28px 26px' : '26px 36px',
          transform: `scale(${impactScale}) translateX(${microShakeX}px)`,
          opacity: Math.min(1, slam + 0.15),
        }}
      >
        {/* Top Comic Issue Caption Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: shortMode ? 'wrap' : 'nowrap',
          }}
        >
          <div
            style={{
              backgroundColor: '#FDE047',
              color: '#050814',
              border: '4px solid #050814',
              boxShadow: '6px 6px 0px #050814',
              padding: shortMode ? '8px 16px' : '7px 18px',
              transform: 'rotate(-1.5deg)',
              fontFamily: '"Bangers", Impact, sans-serif',
              fontSize: shortMode ? 26 : 24,
              letterSpacing: '0.06em',
              lineHeight: 1.05,
              maxWidth: shortMode ? '100%' : '70%',
            }}
          >
            PANEL #{scene.scene_id} · {missionTitle.toUpperCase()}
          </div>

          {/* Action SFX Burst Stamp */}
          <div
            style={{
              transform: `scale(${sfxPop}) rotate(6deg)`,
              backgroundColor: emotion.tone,
              color: '#050814',
              border: '4px solid #050814',
              boxShadow: '6px 6px 0px #050814',
              padding: shortMode ? '6px 18px' : '6px 20px',
              fontFamily: '"Bangers", Impact, sans-serif',
              fontSize: shortMode ? 32 : 30,
              letterSpacing: '0.07em',
            }}
          >
            {emotion.sfx}
          </div>
        </div>

        {/* Center Split Motion-Comic Panels */}
        <div
          style={{
            display: 'flex',
            flexDirection: shortMode ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: shortMode ? 22 : 28,
            flex: 1,
            minHeight: 0,
            marginTop: shortMode ? 14 : 12,
            marginBottom: shortMode ? 14 : 12,
          }}
        >
          {/* Panel A: Adult Hero Comic Poster */}
          <div
            style={{
              transform: `translateX(${heroSlide}px) rotate(-2deg)`,
              flex: shortMode ? '0 0 auto' : '0.88',
              width: shortMode ? '82%' : 'auto',
              maxWidth: shortMode ? 390 : 340,
              border: '5px solid #050814',
              boxShadow: '10px 10px 0px #050814',
              backgroundColor: '#050814',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <img
              src={hero.avatar_url}
              alt={hero.name}
              style={{
                width: '100%',
                aspectRatio: '1 / 1',
                objectFit: 'cover',
                display: 'block',
              }}
            />
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                backgroundColor: hero.accent_color,
                borderTop: '4px solid #050814',
                padding: '6px 12px',
                fontFamily: '"Bangers", Impact, sans-serif',
                fontSize: shortMode ? 26 : 24,
                color: '#050814',
                letterSpacing: '0.06em',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>{hero.name.toUpperCase()}</span>
              <span style={{ fontSize: 16, fontFamily: '"Nunito", sans-serif', fontWeight: 900 }}>
                {emotion.label}
              </span>
            </div>
          </div>

          {/* Panel B: Headline + Real NASA Action Photo */}
          <div
            style={{
              transform: `translateX(${photoSlide}px) rotate(1.5deg)`,
              flex: shortMode ? '1' : '1.15',
              width: shortMode ? '100%' : 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              minHeight: 0,
            }}
          >
            <div
              style={{
                fontFamily: '"Bangers", Impact, sans-serif',
                fontSize: shortMode ? 48 : 50,
                lineHeight: 0.98,
                color: '#FFFFFF',
                letterSpacing: '0.04em',
                textShadow: '4px 4px 0px #050814, -2px -2px 0px #050814, 2px -2px 0px #050814, -2px 2px 0px #050814',
              }}
            >
              {comicPanelTitle}
            </div>

            <div
              style={{
                position: 'relative',
                flex: 1,
                minHeight: shortMode ? 230 : 210,
                maxHeight: shortMode ? 330 : 265,
                border: '5px solid #050814',
                boxShadow: '10px 10px 0px #050814',
                backgroundColor: '#131B3A',
                overflow: 'hidden',
              }}
            >
              {!imageFailed && nasaImageUrl ? (
                <img
                  src={
                    nasaImageUrl.startsWith('https://images-assets.nasa.gov/')
                      ? `/api/image-proxy?url=${encodeURIComponent(nasaImageUrl)}`
                      : nasaImageUrl
                  }
                  alt={`Space photography for ${scene.visual_keyword}`}
                  onError={onImageError}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `scale(${imageZoom})`,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 20,
                    background: `radial-gradient(circle, ${hero.accent_color}50, #0B1026 75%)`,
                  }}
                >
                  <div style={{ fontSize: 64 }}>{hero.badge_emoji}</div>
                  <div style={{ fontFamily: '"Bangers", sans-serif', fontSize: 30, letterSpacing: '0.05em' }}>
                    {scene.visual_keyword.toUpperCase()}
                  </div>
                </div>
              )}
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  left: 10,
                  backgroundColor: '#050814',
                  color: '#FDE047',
                  padding: '4px 12px',
                  fontSize: 14,
                  fontWeight: 900,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  border: '2px solid #FDE047',
                }}
              >
                ✦ {scene.visual_keyword}
              </div>
              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  right: 10,
                  backgroundColor: '#F8FAFC',
                  color: '#050814',
                  border: '3px solid #050814',
                  padding: '3px 10px',
                  fontSize: 13,
                  fontWeight: 900,
                }}
              >
                NASA ARCHIVE
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Kinetic Karaoke Comic Speech Box */}
        <div
          style={{
            backgroundColor: '#FFFDF4',
            color: '#050814',
            border: '5px solid #050814',
            boxShadow: '8px 8px 0px #050814',
            padding: shortMode ? '16px 20px' : '14px 24px',
            transform: 'rotate(-0.6deg)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontSize: shortMode ? 28 : 26, lineHeight: 1.28, fontWeight: 900 }}>
            {words.map((word, idx) => {
              const isActive = idx === highlightedCount - 1
              const isSpoken = idx < highlightedCount
              return (
                <span
                  key={`${word}-${idx}`}
                  style={{
                    display: 'inline-block',
                    marginRight: 7,
                    padding: isActive ? '0 5px' : '0',
                    backgroundColor: isActive ? hero.accent_color : 'transparent',
                    color: isSpoken ? '#050814' : 'rgba(5, 8, 20, 0.35)',
                    transform: isActive && !calmMode ? 'scale(1.08)' : 'none',
                    border: isActive ? '2px solid #050814' : '2px solid transparent',
                  }}
                >
                  {word}
                </span>
              )
            })}
          </div>
          {/* Bold comic progress meter */}
          <div
            style={{
              height: 10,
              width: '100%',
              backgroundColor: '#E2E8F0',
              border: '2px solid #050814',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: hero.accent_color,
              }}
            />
          </div>
        </div>
      </div>

      {/* Anime/comic-edit opening flash */}
      {flashOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#FFFDF4',
            opacity: flashOpacity,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Outer heavy comic ink frame */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          border: '10px solid #050814',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  )
}

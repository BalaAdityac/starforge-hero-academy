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
}

const EMOTION_META: Record<string, { label: string; emoji: string; tone: string }> = {
  excited: { label: 'Excited!', emoji: '🚀', tone: '#F5B942' },
  thinking: { label: 'Thinking…', emoji: '🤔', tone: '#60A5FA' },
  curious: { label: 'Curious!', emoji: '🔭', tone: '#2DD4BF' },
  proud: { label: 'Proud of you!', emoji: '⭐', tone: '#34D399' },
}

const STARS = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  x: (i * 37) % 98,
  y: (i * 53) % 94,
  size: (i % 3) + 1.8,
  phase: i * 0.7,
}))

export const SpaceScene: React.FC<SpaceSceneProps> = ({
  scene,
  missionTitle,
  nasaImageUrl,
  hero,
  calmMode,
  imageFailed,
  onImageError,
}) => {
  const frame = useCurrentFrame()
  const { fps, durationInFrames } = useVideoConfig()

  const entry = calmMode
    ? interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' })
    : spring({ frame, fps, config: { damping: 14, stiffness: 110 } })

  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)))
  const words = scene.caption_text.split(/\s+/).filter(Boolean)
  const highlightedCount = Math.max(1, Math.ceil(progress * words.length * 1.15))

  const bobY = calmMode ? 0 : Math.sin(frame / 18) * 6
  const imageZoom = calmMode ? 1 : interpolate(frame, [0, durationInFrames], [1, 1.07])
  const ringRotate = calmMode ? 0 : (frame * 0.25) % 360
  const emotion = EMOTION_META[scene.hero_emotion] || EMOTION_META.excited

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 75% 24%, ${hero.accent_color}22 0%, rgba(19,27,58,0.95) 45%, #0B1026 100%)`,
        color: '#F8FAFC',
        fontFamily: '"Nunito", system-ui, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Animated starfield */}
      {STARS.map((star) => {
        const twinkle = calmMode
          ? 0.55
          : 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(frame / 14 + star.phase))
        return (
          <div
            key={star.id}
            style={{
              position: 'absolute',
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: star.size * 1.5,
              height: star.size * 1.5,
              borderRadius: '9999px',
              backgroundColor: star.id % 5 === 0 ? hero.accent_color : '#F8FAFC',
              opacity: twinkle,
            }}
          />
        )
      })}

      {/* Subtle orbital ring */}
      <div
        style={{
          position: 'absolute',
          right: '-110px',
          top: '-100px',
          width: '440px',
          height: '440px',
          borderRadius: '9999px',
          border: `2px dashed ${hero.accent_color}40`,
          transform: `rotate(${ringRotate}deg)`,
          pointerEvents: 'none',
        }}
      />

      {/* Safe content frame */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          height: '100%',
          padding: '34px 44px',
          opacity: entry,
        }}
      >
        {/* Top bar inside video */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 18px',
              borderRadius: 9999,
              backgroundColor: 'rgba(11, 16, 38, 0.72)',
              border: '1px solid rgba(248, 250, 252, 0.18)',
              fontSize: 20,
              fontWeight: 700,
              color: '#C6D2F0',
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 9999,
                backgroundColor: hero.accent_color,
                display: 'inline-block',
              }}
            />
            <span>Scene {scene.scene_id}</span>
            <span style={{ opacity: 0.45 }}>•</span>
            <span style={{ color: '#F8FAFC' }}>{missionTitle}</span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 18px',
              borderRadius: 9999,
              backgroundColor: 'rgba(11, 16, 38, 0.78)',
              border: `1.5px solid ${emotion.tone}`,
              fontSize: 20,
              fontWeight: 800,
              color: '#F8FAFC',
            }}
          >
            <span>{emotion.emoji}</span>
            <span>{emotion.label}</span>
          </div>
        </div>

        {/* Center stage: NASA visual + Hero mentor */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 36,
            marginTop: 12,
            marginBottom: 12,
            flex: 1,
            minHeight: 0,
          }}
        >
          {/* Left: Hero portrait & headline */}
          <div style={{ flex: '1.15', display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div
                style={{
                  transform: `translateY(${bobY}px)`,
                  width: 124,
                  height: 124,
                  borderRadius: 30,
                  overflow: 'hidden',
                  border: `3px solid ${hero.accent_color}`,
                  boxShadow: `0 12px 32px rgba(0,0,0,0.45)`,
                  flexShrink: 0,
                  backgroundColor: '#0B1026',
                }}
              >
                <img
                  src={hero.avatar_url}
                  alt={hero.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: hero.accent_color,
                  }}
                >
                  {hero.name} · {hero.title}
                </div>
                <div
                  style={{
                    fontFamily: '"Fredoka", system-ui, sans-serif',
                    fontSize: 44,
                    lineHeight: 1.08,
                    fontWeight: 700,
                    color: '#F8FAFC',
                    marginTop: 4,
                  }}
                >
                  {scene.headline}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignSelf: 'flex-start',
                alignItems: 'center',
                gap: 8,
                padding: '6px 16px',
                borderRadius: 9999,
                backgroundColor: 'rgba(248, 250, 252, 0.1)',
                fontSize: 18,
                fontWeight: 700,
                color: '#C6D2F0',
              }}
            >
              <span>✦</span>
              <span>{scene.visual_keyword}</span>
            </div>
          </div>

          {/* Right: Real NASA Space Photo card */}
          <div
            style={{
              flex: '0.95',
              height: '100%',
              maxHeight: 285,
              borderRadius: 28,
              overflow: 'hidden',
              border: '2px solid rgba(248, 250, 252, 0.22)',
              backgroundColor: '#131B3A',
              position: 'relative',
              boxShadow: '0 20px 44px rgba(0, 0, 0, 0.5)',
            }}
          >
            {!imageFailed && nasaImageUrl ? (
              <img
                src={nasaImageUrl}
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
                  textAlign: 'center',
                  background: `radial-gradient(circle at 50% 40%, ${hero.accent_color}38, #131B3A 70%)`,
                }}
              >
                <div style={{ fontSize: 64 }}>{hero.badge_emoji}</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                  {scene.visual_keyword}
                </div>
              </div>
            )}
            <div
              style={{
                position: 'absolute',
                bottom: 12,
                right: 12,
                padding: '4px 12px',
                borderRadius: 9999,
                backgroundColor: 'rgba(11, 16, 38, 0.82)',
                fontSize: 14,
                fontWeight: 700,
                color: '#C6D2F0',
              }}
            >
              NASA Space Archive
            </div>
          </div>
        </div>

        {/* Bottom karaoke caption bar */}
        <div
          style={{
            borderRadius: 22,
            backgroundColor: 'rgba(11, 16, 38, 0.86)',
            border: '1.5px solid rgba(248, 250, 252, 0.16)',
            padding: '18px 26px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 27, lineHeight: 1.35, fontWeight: 700 }}>
            {words.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                style={{
                  color: idx < highlightedCount ? '#F8FAFC' : 'rgba(198, 210, 240, 0.48)',
                  backgroundColor:
                    idx === highlightedCount - 1 ? `${hero.accent_color}30` : 'transparent',
                  borderRadius: 6,
                  padding: idx === highlightedCount - 1 ? '0 4px' : '0',
                  marginRight: 7,
                  display: 'inline-block',
                }}
              >
                {word}
              </span>
            ))}
          </div>
          {/* Scene progress bar */}
          <div
            style={{
              height: 6,
              width: '100%',
              borderRadius: 9999,
              backgroundColor: 'rgba(248, 250, 252, 0.15)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: hero.accent_color,
                borderRadius: 9999,
              }}
            />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}

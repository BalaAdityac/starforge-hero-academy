/**
 * Generates crisp halftone comic-book SVG posters and resizes optional
 * user-uploaded avatar photos locally via <canvas> (zero server uploads,
 * tiny footprint for IndexedDB and Lenovo G50-80).
 */

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function buildCustomHeroPoster(
  name: string,
  emoji: string,
  accentColor: string,
  secondaryColor: string
): string {
  const safeName = escapeXml((name || 'HERO').trim().slice(0, 18).toUpperCase())
  const safeEmoji = escapeXml((emoji || '🌟').slice(0, 4))
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#F5B942'
  const safeSecondary = /^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : '#2DD4BF'

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="${safeName} comic poster">
    <defs>
      <radialGradient id="ch-bg" cx="50%" cy="42%" r="72%">
        <stop offset="0%" stop-color="${safeAccent}" stop-opacity="0.95"/>
        <stop offset="56%" stop-color="${safeSecondary}" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#050814"/>
      </radialGradient>
      <pattern id="ch-dots" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="2.1" fill="#050814" fill-opacity="0.24"/>
      </pattern>
    </defs>
    <rect width="400" height="400" fill="url(#ch-bg)"/>
    <rect width="400" height="400" fill="url(#ch-dots)"/>
    <g stroke="#ffffff" stroke-opacity="0.3" stroke-width="6" stroke-linecap="round">
      <line x1="200" y1="185" x2="10" y2="18"/><line x1="200" y1="185" x2="100" y2="-10"/>
      <line x1="200" y1="185" x2="300" y2="-10"/><line x1="200" y1="185" x2="395" y2="20"/>
      <line x1="200" y1="185" x2="-10" y2="185"/><line x1="200" y1="185" x2="410" y2="185"/>
      <line x1="200" y1="185" x2="15" y2="330"/><line x1="200" y1="185" x2="385" y2="330"/>
    </g>
    <path d="M200 58 L236 130 L316 140 L258 196 L272 276 L200 238 L128 276 L142 196 L84 140 L164 130 Z"
          fill="${safeAccent}" stroke="#050814" stroke-width="10" stroke-linejoin="round"/>
    <circle cx="200" cy="182" r="76" fill="#0B1026" stroke="#050814" stroke-width="8"/>
    <text x="200" y="214" text-anchor="middle" font-size="96">${safeEmoji}</text>
    <rect x="26" y="308" width="348" height="58" fill="#FFFDF4" stroke="#050814" stroke-width="7"/>
    <text x="200" y="348" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="30" letter-spacing="1.5" fill="#050814">${safeName}</text>
    <rect x="8" y="8" width="384" height="384" fill="none" stroke="#050814" stroke-width="14"/>
  </svg>`

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export async function resizeAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, or WebP).')
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read image file.'))
    reader.readAsDataURL(file)
  })
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('Invalid image file.'))
    el.src = dataUrl
  })

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable.')

  // Center-crop square cover
  const minSide = Math.min(img.width, img.height)
  const sx = (img.width - minSide) / 2
  const sy = (img.height - minSide) / 2
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
  return canvas.toDataURL('image/jpeg', 0.82)
}

export const CUSTOM_HERO_COLORS = [
  { name: 'Solar Gold', accent: '#F5B942', secondary: '#EF4444' },
  { name: 'Web Coral', accent: '#FB7185', secondary: '#60A5FA' },
  { name: 'Cosmic Teal', accent: '#2DD4BF', secondary: '#F5B942' },
  { name: 'Storm Blue', accent: '#38BDF8', secondary: '#1D4ED8' },
  { name: 'Emerald Doom', accent: '#34D399', secondary: '#065F46' },
  { name: 'Royal Violet', accent: '#C084FC', secondary: '#6D28D9' },
  { name: 'Gamma Lime', accent: '#4ADE80', secondary: '#84CC16' },
  { name: 'Nova Orange', accent: '#FB923C', secondary: '#EA580C' },
]

export const CUSTOM_HERO_EMOJIS = [
  '🚀', '🐱', '🤖', '🦕', '🧙', '🐉', '🦄', '⚡', '🌟', '🔬', '🎨', '🏏',
]

export const CUSTOM_HERO_VOICES = [
  { key: 'iron-man', label: 'Iron Man — Confident Inventor' },
  { key: 'thor', label: 'Thor — Booming Asgardian' },
  { key: 'captain-america', label: 'Captain America — Steady Leader' },
  { key: 'doctor-doom', label: 'Doctor Doom — Regal Sovereign' },
  { key: 'spider-man', label: 'Spider-Man — Lively Young Hero' },
  { key: 'captain-marvel', label: 'Captain Marvel — Cosmic Pilot' },
  { key: 'black-panther', label: 'Black Panther — Calm Innovator' },
  { key: 'hulk', label: 'Hulk — Gentle Giant Scientist' },
]

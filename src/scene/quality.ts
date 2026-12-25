export type QualityTier = 'lite' | 'phone' | 'tablet' | 'desktop'

export type QualityProfile = {
  tier: QualityTier
  dprMax: number
  multisampling: number
  bloomLevels: number
  bloomIntensity: number
  bloomThreshold: number
  particles: number
  ribbons: number
  ground: number
  falling: number
  stars: number
  ornaments: number
  particleSize: number
}

const PROFILES: Record<QualityTier, QualityProfile> = {
  lite: {
    tier: 'lite',
    dprMax: 1,
    multisampling: 0,
    bloomLevels: 4,
    bloomIntensity: 0.25,
    bloomThreshold: 0.59,
    particles: 10000,
    ribbons: 900,
    ground: 4000,
    falling: 480,
    stars: 900,
    ornaments: 12,
    particleSize: 0.033,
  },
  phone: {
    tier: 'phone',
    dprMax: 2,
    multisampling: 2,
    bloomLevels: 4,
    bloomIntensity: 0.25,
    bloomThreshold: 0.60,
    particles: 16000,
    ribbons: 1000,
    ground: 4000,
    falling: 420,
    stars: 800,
    ornaments: 10,
    particleSize: 0.033,
  },
  tablet: {
    tier: 'tablet',
    dprMax: 2,
    multisampling: 2,
    bloomLevels: 5,
    bloomIntensity: 0.28,
    bloomThreshold: 0.59,
    particles: 24000,
    ribbons: 1500,
    ground: 6500,
    falling: 480,
    stars: 1400,
    ornaments: 18,
    particleSize: 0.027,
  },
  desktop: {
    tier: 'desktop',
    dprMax: 2,
    multisampling: 2,
    bloomLevels: 6,
    bloomIntensity: 0.30,
    bloomThreshold: 0.57,
    particles: 36000,
    ribbons: 2400,
    ground: 9500,
    falling: 700,
    stars: 2000,
    ornaments: 24,
    particleSize: 0.023,
  },
}

function rendererName() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl')
    if (!gl) return ''
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    const lose = gl.getExtension('WEBGL_lose_context')
    lose?.loseContext()
    return name
  } catch {
    return ''
  }
}

function detectTier(): QualityTier {
  if (typeof window === 'undefined') return 'desktop'
  if (/swiftshader|llvmpipe|softpipe|software/i.test(rendererName())) return 'lite'
  const shortSide = Math.min(window.innerWidth, window.innerHeight)
  const touch = navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches
  if (shortSide <= 540) return 'phone'
  if (touch && shortSide <= 900) return 'tablet'
  return 'desktop'
}

let profile: QualityProfile | null = null

export function getQuality() {
  if (!profile) profile = PROFILES[detectTier()]
  return profile
}

/** Keep a high-DPI phone crisp without letting large windows allocate an
 * unbounded post-processing buffer. Resolution stays at least CSS pixels. */
export function getRenderDprLimit(quality: QualityProfile, width: number, height: number) {
  const budgets = { lite: 1_500_000, phone: 2_400_000, tablet: 3_600_000, desktop: 5_000_000 }
  return Math.max(1, Math.min(quality.dprMax, Math.sqrt(budgets[quality.tier] / Math.max(1, width * height))))
}

/** Half-float effect targets are not multisampleable on every mobile GPU. */
export function supportedMultisampling(gl: WebGLRenderingContext | WebGL2RenderingContext, requested: number) {
  if (!requested || !('getInternalformatParameter' in gl)) return 0
  try {
    const samples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array
    if (!samples?.length) return 0
    return Math.min(requested, gl.getParameter(gl.MAX_SAMPLES), Math.max(...samples))
  } catch {
    return 0
  }
}

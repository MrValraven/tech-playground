import { Color, MathUtils, Vector3 } from 'three'

export const FIRST_HOUR = 6
export const LAST_HOUR = 23

const MOON_RISES = 20.6
const SUN_SETS = 20.4

interface SkyMoment {
  hour: number
  backdrop: string
  sun: string
  sunStrength: number
  skyFill: string
  groundFill: string
  fillStrength: number
  zenith: string
  horizon: string
  reflectionStrength: number
}

const moments: SkyMoment[] = [
  {
    hour: 6,
    backdrop: '#dfc7c6',
    sun: '#ffa27c',
    sunStrength: 3.6,
    skyFill: '#a9a9d2',
    groundFill: '#7d6a66',
    fillStrength: 1.5,
    zenith: '#7f93c4',
    horizon: '#ffc2a4',
    reflectionStrength: 0.42,
  },
  {
    hour: 8.5,
    backdrop: '#dbe3e2',
    sun: '#ffdcae',
    sunStrength: 3.1,
    skyFill: '#afc6e4',
    groundFill: '#9a8a76',
    fillStrength: 0.95,
    zenith: '#6f9fd6',
    horizon: '#f2ead8',
    reflectionStrength: 0.45,
  },
  {
    hour: 12.5,
    backdrop: '#cbe1ea',
    sun: '#fff1da',
    sunStrength: 3.9,
    skyFill: '#a8cbf0',
    groundFill: '#ab9b82',
    fillStrength: 0.95,
    zenith: '#4f8ed8',
    horizon: '#dcebf3',
    reflectionStrength: 0.48,
  },
  {
    hour: 16.5,
    backdrop: '#dcd8d8',
    sun: '#ffdfa8',
    sunStrength: 4,
    skyFill: '#b3c3dc',
    groundFill: '#a88f70',
    fillStrength: 0.9,
    zenith: '#6b96cb',
    horizon: '#fbe6bf',
    reflectionStrength: 0.45,
  },
  {
    hour: 18.75,
    backdrop: '#e3c5b8',
    sun: '#ffbc78',
    sunStrength: 6.4,
    skyFill: '#9a9fd6',
    groundFill: '#8d5f4c',
    fillStrength: 0.75,
    zenith: '#7288bd',
    horizon: '#ffc988',
    reflectionStrength: 0.3,
  },
  {
    hour: 19.75,
    backdrop: '#e5a99c',
    sun: '#ff7a42',
    sunStrength: 4.4,
    skyFill: '#8a86c4',
    groundFill: '#84564c',
    fillStrength: 0.62,
    zenith: '#5c64a2',
    horizon: '#ff9f74',
    reflectionStrength: 0.4,
  },
  {
    hour: 20.25,
    backdrop: '#dda39c',
    sun: '#ff6038',
    sunStrength: 0.5,
    skyFill: '#7f7bb4',
    groundFill: '#5f4552',
    fillStrength: 0.85,
    zenith: '#454f8e',
    horizon: '#f08c84',
    reflectionStrength: 0.36,
  },
  {
    hour: 20.5,
    backdrop: '#423559',
    sun: '#ff5a38',
    sunStrength: 0,
    skyFill: '#6a6bab',
    groundFill: '#473a4e',
    fillStrength: 0.8,
    zenith: '#353f78',
    horizon: '#c0708a',
    reflectionStrength: 0.32,
  },
  {
    hour: 21.5,
    backdrop: '#1d2444',
    sun: '#9db4ee',
    sunStrength: 0.75,
    skyFill: '#4a5ea6',
    groundFill: '#2a2a44',
    fillStrength: 0.62,
    zenith: '#1a2450',
    horizon: '#4b4c80',
    reflectionStrength: 0.26,
  },
  {
    hour: 23,
    backdrop: '#131b33',
    sun: '#9db4ee',
    sunStrength: 0.85,
    skyFill: '#3e54a0',
    groundFill: '#20223a',
    fillStrength: 0.55,
    zenith: '#111a3c',
    horizon: '#2f3a6b',
    reflectionStrength: 0.22,
  },
]

const colorOf = (value: string) => new Color(value)
const colorMoments = moments.map(({ backdrop, sun, skyFill, groundFill, zenith, horizon }) => ({
  backdrop: colorOf(backdrop),
  sun: colorOf(sun),
  skyFill: colorOf(skyFill),
  groundFill: colorOf(groundFill),
  zenith: colorOf(zenith),
  horizon: colorOf(horizon),
}))

export interface SkyState {
  sun: Color
  skyFill: Color
  groundFill: Color
  zenith: Color
  horizon: Color
  sunStrength: number
  fillStrength: number
  reflectionStrength: number
  nightShare: number
  sunDirection: Vector3
}

export function createSkyState(): SkyState {
  return {
    sun: new Color(),
    skyFill: new Color(),
    groundFill: new Color(),
    zenith: new Color(),
    horizon: new Color(),
    sunStrength: 0,
    fillStrength: 0,
    reflectionStrength: 0,
    nightShare: 0,
    sunDirection: new Vector3(0, 1, 0),
  }
}

function findMoment(hour: number) {
  let later = 1
  while (later < moments.length - 1 && moments[later].hour < hour) later++
  const earlier = later - 1
  const share = MathUtils.clamp(
    (hour - moments[earlier].hour) / (moments[later].hour - moments[earlier].hour),
    0,
    1
  )
  return { earlier, later, share }
}

function aimSun(hour: number, direction: Vector3) {
  if (hour > MOON_RISES - 0.1) {
    direction.set(-0.42, 0.78, 0.52).normalize()
    return
  }
  const arc = MathUtils.clamp((hour - FIRST_HOUR + 0.5) / (SUN_SETS + 0.35 - FIRST_HOUR + 0.5), 0, 1) * Math.PI
  direction.set(Math.cos(arc) * 0.92, Math.sin(arc) ** 1.5 * 0.92, 0.38 + Math.sin(arc) * 0.3).normalize()
}

export function readSky(hour: number, target: SkyState) {
  const { earlier, later, share } = findMoment(hour)
  const from = colorMoments[earlier]
  const to = colorMoments[later]
  target.sun.lerpColors(from.sun, to.sun, share)
  target.skyFill.lerpColors(from.skyFill, to.skyFill, share)
  target.groundFill.lerpColors(from.groundFill, to.groundFill, share)
  target.zenith.lerpColors(from.zenith, to.zenith, share)
  target.horizon.lerpColors(from.horizon, to.horizon, share)
  target.sunStrength = MathUtils.lerp(moments[earlier].sunStrength, moments[later].sunStrength, share)
  target.fillStrength = MathUtils.lerp(moments[earlier].fillStrength, moments[later].fillStrength, share)
  target.reflectionStrength = MathUtils.lerp(
    moments[earlier].reflectionStrength,
    moments[later].reflectionStrength,
    share
  )
  target.nightShare = MathUtils.smoothstep(hour, 19.5, 20.9)
  aimSun(hour, target.sunDirection)
}

const RAIN_GREY_DAY = new Color('#c3cbd0')
const RAIN_GREY_NIGHT = new Color('#1c2433')

export function stagePalette(hour: number, isRaining: boolean) {
  const { earlier, later, share } = findMoment(hour)
  const backdrop = new Color().lerpColors(colorMoments[earlier].backdrop, colorMoments[later].backdrop, share)
  const isDark = hour > 20.25
  if (isRaining) backdrop.lerp(isDark ? RAIN_GREY_NIGHT : RAIN_GREY_DAY, 0.55)
  return {
    background: `#${backdrop.getHexString()}`,
    ink: isDark ? '#f6ecdc' : '#24120f',
    accent: isDark ? '#ffbf69' : '#9a3412',
  }
}

export function formatHour(hour: number) {
  const wholeHour = Math.floor(hour)
  const minutes = Math.round((hour - wholeHour) * 60)
  return `${String(wholeHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

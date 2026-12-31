'use client'
import { useState, useEffect, useMemo } from 'react'

const ICONS = {
  0: '☀️', 1: '🌤', 2: '⛅', 3: '☁️',
  45: '🌫', 48: '🌫',
  51: '🌦', 53: '🌦', 55: '🌦',
  61: '🌧', 63: '🌧', 65: '🌧',
  71: '🌨', 73: '🌨', 75: '🌨',
  77: '🌨',
  80: '🌦', 81: '🌧', 82: '⛈',
  85: '🌨', 86: '🌨',
  95: '⛈', 96: '⛈', 99: '⛈',
}

// 예보 코드는 0~2°C 근처에서 눈을 「비·이슬비」로 주는 일이 잦다(2026-12-31 실측: 신도림 0.6°C · 눈이 오는데 code 53).
// 비 종류 코드인데 기온이 SNOW_BELOW 이하면 눈 코드로 바꿔 준다 — 홈 배경·냥밭·날씨 아이콘이 모두 이 값을 쓴다.
export const SNOW_BELOW = 1.5
export function snowAware(code, temp) {
  if (typeof temp !== 'number' || temp > SNOW_BELOW) return code
  if (code >= 51 && code <= 57) return 71          // 이슬비 → 약한 눈
  if (code === 61 || code === 66 || code === 80) return 71
  if (code === 63 || code === 81) return 73
  if (code === 65 || code === 67 || code === 82) return 75
  return code
}

export function useTodayWeather() {
  const [weather, setWeather] = useState(null)
  useEffect(() => {
    // 서울 신도림(2호선 스튜디오 위치) 좌표
    fetch('https://api.open-meteo.com/v1/forecast?latitude=37.5088&longitude=126.8912&current=temperature_2m,weather_code&timezone=Asia/Seoul')
      .then(r => r.json())
      .then(d => setWeather(d.current))
      .catch(() => {})
  }, [])
  // 그릴 때마다 새 객체를 주면 [weather] 를 쓰는 효과가 끝없이 다시 돈다(비 오는 날 3D 냥밭이 멈췄다)
  return useMemo(() => {
    if (!weather) return null
    const code = snowAware(weather.weather_code, weather.temperature_2m)
    return { icon: ICONS[code] || '🌤', temp: Math.round(weather.temperature_2m), code }
  }, [weather])
}

// 오늘 날씨 — 하단 내비와 같은 라인아트 톤(아웃라인 SVG). open-meteo weather_code 기준.
export function weatherGlyph(code) {
  if (code === 0 || code === 1) return (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
    </>
  )
  if (code >= 95) return (
    <>
      <path d="M6.5 16.5h10a3.8 3.8 0 0 0 .4-7.6 5.2 5.2 0 0 0-10-1A3.6 3.6 0 0 0 6.5 16.5z" />
      <path d="M12.5 14l-2.2 3.6h2.8L11 22" />
    </>
  )
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return (
    <>
      <path d="M6.5 15h10a3.8 3.8 0 0 0 .4-7.6 5.2 5.2 0 0 0-10-1A3.6 3.6 0 0 0 6.5 15z" />
      <path d="M9 18.5h.01M12 20h.01M15 18.5h.01" />
    </>
  )
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return (
    <>
      <path d="M6.5 15h10a3.8 3.8 0 0 0 .4-7.6 5.2 5.2 0 0 0-10-1A3.6 3.6 0 0 0 6.5 15z" />
      <path d="M9 18l-1 2.2M12.2 18l-1 2.2M15.4 18l-1 2.2" />
    </>
  )
  return <path d="M7 17.5h9.5a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6-1A3.9 3.9 0 0 0 7 17.5z" />
}

export function WeatherGlyph({ code, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      {weatherGlyph(code)}
    </svg>
  )
}
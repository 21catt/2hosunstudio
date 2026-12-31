// 눈/비 가르기 검사 — node scripts/check-weather.mjs
import { readFileSync } from 'node:fs'
const src = readFileSync(new URL('../components/WeatherBar.js', import.meta.url), 'utf8')
const m = src.match(/export const SNOW_BELOW[\s\S]*?\n}\n/)
const mod = await import('data:text/javascript;base64,' + Buffer.from(m[0]).toString('base64'))
const { snowAware } = mod
let ok = 0, n = 0
const t = (name, got, want) => { n++; if (got === want) ok++; else console.log('실패', name, got, want) }
t('0.6°C 이슬비 = 눈', snowAware(53, 0.6), 71)
t('1.5°C 비 = 눈', snowAware(63, 1.5), 73)
t('1.6°C 비 = 비', snowAware(63, 1.6), 63)
t('영하 소나기 = 눈', snowAware(82, -3), 75)
t('따뜻한 날 비 = 비', snowAware(61, 12), 61)
t('추운 맑은 날 = 그대로', snowAware(0, -5), 0)
t('추운 흐린 날 = 그대로', snowAware(3, -5), 3)
t('눈 코드 = 그대로', snowAware(73, 5), 73)
t('천둥 = 그대로', snowAware(95, 0), 95)
t('기온 모름 = 그대로', snowAware(53, undefined), 53)
console.log(`${ok}/${n} 통과`); process.exit(ok === n ? 0 : 1)

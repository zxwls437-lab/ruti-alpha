import { useColorScheme } from 'react-native';

// RUTI 1.0 디자인 규칙 (docs/BRAND.md)
// 블랙·화이트 + 포인트 색 하나(아이스 블루). 포인트 색은 '누르는 곳'에만, 그 위 글씨는 짙은 남색.
// 빨강(danger)은 '피하세요' 판정 전용. 글자 크기·간격은 아래 숫자만 쓴다.
const light = {
  bg: '#FFFFFF',
  card: '#F5F5F5',
  fill: '#EDEDED',
  line: 'rgba(0,0,0,0.08)',
  text: '#0A0A0A',
  sub: '#5C5C5C',
  muted: '#8A8A8A',
  accent: '#8ED6FF',
  onAccent: '#04141F',
  strong: '#0A0A0A', // 검은 버튼
  onStrong: '#FFFFFF',
  good: '#0A0A0A',
  check: '#5C5C5C',
  danger: '#C8341F',
};
const dark: typeof light = {
  bg: '#000000',
  card: '#121212',
  fill: '#1E1E1E',
  line: 'rgba(255,255,255,0.10)',
  text: '#F5F5F5',
  sub: '#B5B5B5',
  muted: '#8C8C8C',
  accent: '#8ED6FF',
  onAccent: '#04141F',
  strong: '#F5F5F5',
  onStrong: '#000000',
  good: '#F5F5F5',
  check: '#B5B5B5',
  danger: '#FF7A66',
};
export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 10, m: 14, l: 20, pill: 999 } as const;
export const type = {
  hero: { fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  head: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 23 },
  bodyB: { fontSize: 16, fontWeight: '600', lineHeight: 23 },
  small: { fontSize: 13.5, fontWeight: '500', lineHeight: 19 },
} as const;

import Constants from 'expo-constants';
import { Platform } from 'react-native';

// RUTI 서버 주소. 배포 후 app.json의 extra.serverUrl을 실제 주소로 바꾸거나,
// 빌드할 때 EXPO_PUBLIC_RUTI_URL 환경 변수로 넣는다 (예: 개발 중 PC 주소 http://192.168.0.10:8000).
const fromEnv = process.env.EXPO_PUBLIC_RUTI_URL;
const fromConfig = (Constants.expoConfig?.extra as { serverUrl?: string } | undefined)?.serverUrl;

// 웹 미리보기(/app)는 서버와 같은 주소에서 열리므로 그 주소를 그대로 쓴다.
const sameOrigin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '';
export const SERVER_URL = (sameOrigin || fromEnv || fromConfig || 'https://ruti.onrender.com').replace(/\/+$/, '');
export const SERVER_ORIGIN = new URL(SERVER_URL).origin;

// 네이티브 탭과 서버 화면 주소의 짝. 다른 탭 주소로 가는 링크는 탭 전환으로 바꾼다.
export const TABS = {
  index: '/home',
  scan: '/scan',
  routine: '/routine',
  community: '/community',
  chat: '/chat',
} as const;
// 내 정보(/mypage)는 탭이 아니라 각 화면 오른쪽 위 프로필 버튼으로 들어간다 (같은 탭 안에서 열림)
export type TabName = keyof typeof TABS;

export const COLORS = {
  light: { bg: '#FBF8F3', card: '#FFFFFF', text: '#3A3330', muted: '#736A64', brand: '#4F7D6E', line: '#EEE7DD' },
  dark: { bg: '#1B1816', card: '#25211E', text: '#EFE8E1', muted: '#B3A79E', brand: '#8DBBA9', line: '#3A3430' },
};

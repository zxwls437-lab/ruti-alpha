import { Redirect } from 'expo-router';

import { useAuth } from '@/lib/auth';

// 앱을 열면 상태에 맞는 첫 화면으로 보낸다.
export default function Start() {
  const { status, hasSkin } = useAuth();
  if (status === 'out') return <Redirect href="/welcome" />;
  if (hasSkin === false) return <Redirect href="/onboarding" />;
  return <Redirect href="/today" />;
}

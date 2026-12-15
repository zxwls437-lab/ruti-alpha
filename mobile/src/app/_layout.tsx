import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/lib/auth';
import { useColors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

// 화면 지도
//  로그인 전: welcome → signup / login
//  로그인 후, 피부 정보 없음: onboarding (질문 4개)
//  로그인 후: (tabs) 오늘 · 찍기 · 내 정보, 그 위로 뜨는 화면들(skin, result …)
function Root() {
  const { status, hasSkin } = useAuth();
  const c = useColors();
  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => {});
  }, [status]);
  if (status === 'loading') return null;
  const ready = status === 'in' && hasSkin !== false;
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
          headerTintColor: c.text,
          headerStyle: { backgroundColor: c.bg },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={status === 'out'}>
          <Stack.Screen name="signup" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="login" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'in' && hasSkin === false}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="skin" options={{ presentation: 'modal' }} />
          <Stack.Screen name="result/[id]" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="type" options={{ headerShown: true, title: '' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}

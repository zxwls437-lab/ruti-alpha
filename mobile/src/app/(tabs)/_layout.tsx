import { Tabs as JsTabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { ColorValue, Platform, Text } from 'react-native';

import { useColors } from '@/lib/theme';

// 진짜 iOS/안드로이드 하단 탭 3개: 오늘 · 찍기 · 내 정보
export default function TabsLayout() {
  const c = useColors();
  // 웹 미리보기(/app)에서는 휴대폰처럼 아래쪽 탭 (네이티브 탭은 웹에서 위에 떠서 글자를 가림)
  if (Platform.OS === 'web') {
    const icon = (ch: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{ch}</Text>;
    return (
      <JsTabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.text, tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line } }}>
        <JsTabs.Screen name="today" options={{ title: '오늘', tabBarIcon: icon('☀︎') }} />
        <JsTabs.Screen name="scan" options={{ title: '찍기', tabBarIcon: icon('◎') }} />
        <JsTabs.Screen name="me" options={{ title: '내 정보', tabBarIcon: icon('●') }} />
      </JsTabs>
    );
  }
  return (
    <NativeTabs
      backgroundColor={c.bg}
      iconColor={{ default: c.muted, selected: c.text }}
      labelStyle={{ default: { color: c.muted }, selected: { color: c.text } }}>
      <NativeTabs.Trigger name="today">
        <NativeTabs.Trigger.Label>오늘</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }}
          src={require('@/assets/images/tabIcons/home.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="scan">
        <NativeTabs.Trigger.Label>찍기</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="camera.viewfinder" src={require('@/assets/images/tabIcons/scan.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Label>내 정보</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          src={require('@/assets/images/tabIcons/routine.png')} renderingMode="template" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

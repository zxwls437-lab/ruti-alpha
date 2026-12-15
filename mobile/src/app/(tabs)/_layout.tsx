import { NativeTabs } from 'expo-router/native-tabs';

import { useColors } from '@/lib/theme';

// 진짜 iOS/안드로이드 하단 탭 3개: 오늘 · 찍기 · 내 정보
export default function Tabs() {
  const c = useColors();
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

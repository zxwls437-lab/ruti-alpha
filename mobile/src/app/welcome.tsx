import { router } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { Drop } from '@/components/drop';
import { space, useColors } from '@/lib/theme';

// 첫 화면: 무엇을 해 주는 앱인지 한 문장, 버튼 두 개.
export default function Welcome() {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, paddingHorizontal: space.xl }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.l }}>
        <Drop size={56} />
        <T v="hero" accessibilityRole="header">{'찍기만 하면,\n내 피부에 맞는지.'}</T>
        <T color="sub">
          화장품 뒷면 성분표를 찍으면, 내 피부 정보 기준으로 맞는지 바로 알려 드려요.
        </T>
      </View>
      <View style={{ gap: space.m, paddingBottom: space.l }}>
        <Button title="시작하기" onPress={() => router.push('/signup')} />
        <Button title="이미 계정이 있어요" kind="ghost" onPress={() => router.push('/login')} />
        <T v="small" color="muted" style={{ textAlign: 'center' }}>
          의료 진단이 아니에요. 사진은 분석 후 바로 지워요.
        </T>
      </View>
    </SafeAreaView>
  );
}

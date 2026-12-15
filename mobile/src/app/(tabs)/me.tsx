import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, Row, T } from '@/components/ui';
import { SERVER_URL } from '@/config';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { shortLabel } from '@/lib/skin';
import { space, useColors } from '@/lib/theme';

export default function Me() {
  const c = useColors();
  const { user, logout } = useAuth();
  const [skin, setSkin] = useState<string[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      api<{ memories: { content: string }[] }>('/memory')
        .then(({ memories }) => setSkin(memories.map((m) => shortLabel(m.content))))
        .catch(() => setSkin([]));
    }, []),
  );

  const open = (path: string) => WebBrowser.openBrowserAsync(SERVER_URL + path);

  // 앱스토어 규정: 앱 안에서 계정을 지울 수 있어야 한다. 비밀번호로 한 번 더 확인.
  const deleteAccount = () => {
    const run = async (password?: string) => {
      if (!password) return;
      try {
        await api('/me', { method: 'DELETE', body: { password } });
        await logout();
      } catch (e: any) {
        Alert.alert('탈퇴하지 못했어요', e.message);
      }
    };
    if (Platform.OS === 'ios') {
      Alert.prompt('계정 삭제', '피부 정보, 분석 기록, 화장대가 모두 지워지고 되돌릴 수 없어요. 비밀번호를 입력해 주세요.',
        [{ text: '취소', style: 'cancel' }, { text: '삭제', style: 'destructive', onPress: run }], 'secure-text');
    } else {
      open('/account-deletion');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xl, paddingBottom: 48 }}>
        <View style={{ gap: space.xs }}>
          <T v="title" accessibilityRole="header">{user?.name ?? ''}님</T>
          <T color="sub">@{user?.username} · {user?.nickname}</T>
        </View>

        <Card>
          <T v="head">내 피부 정보</T>
          <T color="sub">
            {skin === null ? '불러오는 중…' : skin.length ? skin.join(' · ') : '아직 없어요. 알려 주면 판정이 정확해져요.'}
          </T>
          <Row label={skin?.length ? '고치기' : '알려 주기'} onPress={() => router.push('/skin')} />
        </Card>

        <Card>
          <Row label="이용약관" onPress={() => open('/terms')} />
          <Row label="개인정보 처리방침" onPress={() => open('/privacy')} />
        </Card>

        <Card>
          <Row label="로그아웃" onPress={() =>
            Alert.alert('로그아웃할까요?', '', [{ text: '취소', style: 'cancel' }, { text: '로그아웃', onPress: logout }])} />
          <Row label="계정 삭제" danger onPress={deleteAccount} />
        </Card>

        <T v="small" color="muted">
          RUTI는 의료기기가 아니며 질병을 진단하거나 치료하지 않아요. 피부에 이상이 있으면 전문의와 상담하세요.
        </T>
      </ScrollView>
    </SafeAreaView>
  );
}

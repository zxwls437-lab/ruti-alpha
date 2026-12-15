import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView } from 'react-native';

import { Button, Field, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { space, useColors } from '@/lib/theme';

export default function Login() {
  const c = useColors();
  const { login } = useAuth();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setErr('');
    setBusy(true);
    try {
      await login(id, pw);
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };

  // 비밀번호 찾기: 고객센터에 아이디·가입 이름을 보내면 관리자가 임시 비밀번호를 준다 (웹과 같음)
  const forgot = async () => {
    let email = '';
    try {
      email = (await api<{ contact_email?: string }>('/app-info')).contact_email || '';
    } catch {}
    const msg = '아이디와 가입할 때 쓴 이름을 고객센터로 보내 주세요. 본인 확인 후 임시 비밀번호를 알려 드려요.';
    Alert.alert('비밀번호를 잊으셨나요?', email ? `${msg}\n\n${email}` : msg, [
      { text: '닫기', style: 'cancel' },
      ...(email
        ? [{ text: '메일 보내기', onPress: () => Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('[RUTI] 비밀번호 찾기')}&body=${encodeURIComponent('아이디:\n가입 이름:\n')}`) }]
        : []),
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.l }} keyboardShouldPersistTaps="handled">
        <T v="title" accessibilityRole="header">다시 만나서 반가워요</T>
        <Field label="아이디" value={id} onChangeText={setId} autoCapitalize="none" autoCorrect={false}
          textContentType="username" autoComplete="username" returnKeyType="next" />
        <Field label="비밀번호" value={pw} onChangeText={setPw} secureTextEntry textContentType="password"
          autoComplete="current-password" returnKeyType="go" onSubmitEditing={go} error={err} />
        <Button title="로그인" onPress={go} loading={busy} disabled={!id || !pw} />
        <Button title="비밀번호를 잊었어요" kind="ghost"
          onPress={forgot} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

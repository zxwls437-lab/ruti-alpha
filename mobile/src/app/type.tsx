import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

import { Button, Field, T } from '@/components/ui';
import { scanText } from '@/lib/scan';
import { space, useColors } from '@/lib/theme';

// 글자로 분석: 쇼핑몰 상세페이지의 전성분을 복사해 붙여넣을 때
export default function TypeIn() {
  const c = useColors();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await scanText(text, name);
      router.replace({ pathname: '/result/[id]', params: { id: String(r.id) } });
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.l }} keyboardShouldPersistTaps="handled">
        <T v="title" accessibilityRole="header">전성분 붙여넣기</T>
        <T color="sub">쉼표(,)로 구분된 전성분을 그대로 붙여넣어요.</T>
        <Field label="제품 이름 (선택)" value={name} onChangeText={setName} maxLength={200} />
        <Field label="전성분" value={text} onChangeText={setText} multiline placeholder="정제수, 글리세린, 나이아신아마이드, …"
          style={{ minHeight: 160, textAlignVertical: 'top', paddingTop: 14 }} error={err} />
        <Button title="분석하기" onPress={go} loading={busy} disabled={text.trim().length < 3} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

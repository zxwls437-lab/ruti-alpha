import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { Button, Field, T } from '@/components/ui';
import { SERVER_URL } from '@/config';
import { useAuth } from '@/lib/auth';
import { radius, space, type, useColors } from '@/lib/theme';

const ID_RE = /^[A-Za-z0-9_]{3,30}$/;

// 필수 동의 4개 + 선택 1개. 약관은 서버의 실제 문서를 연다.
const ITEMS = [
  { k: 'age14', label: '만 14세 이상이에요', req: true },
  { k: 'terms', label: '이용약관', req: true, url: '/terms' },
  { k: 'privacy', label: '개인정보 수집·이용', req: true, url: '/privacy' },
  { k: 'sensitive', label: '피부 상태 등 민감정보 처리', req: true, url: '/privacy' },
  { k: 'marketing', label: '새 기능·혜택 알림', req: false },
] as const;

function Check({ on, label, sub, onPress, onOpen, bold }: { on: boolean; label: string; sub?: string; onPress: () => void; onOpen?: () => void; bold?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: on ? c.accent : c.fill, alignItems: 'center', justifyContent: 'center' }}>
          {on ? <Text style={{ color: c.onAccent, fontWeight: '800', fontSize: 14 }}>✓</Text> : null}
        </View>
        <Text style={[bold ? type.bodyB : type.body, { color: c.text, flexShrink: 1 }]}>
          {label}{sub ? <Text style={{ color: c.muted }}> {sub}</Text> : null}
        </Text>
      </Pressable>
      {onOpen ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`${label} 보기`} onPress={onOpen} hitSlop={10} style={{ paddingLeft: space.m }}>
          <Text style={[type.small, { color: c.sub, textDecorationLine: 'underline' }]}>보기</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function Signup() {
  const c = useColors();
  const { signup } = useAuth();
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [agree, setAgree] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const idErr = id && !ID_RE.test(id) ? '영문·숫자·밑줄(_) 3~30자로 만들어 주세요.' : '';
  const pwErr = pw && pw.length < 8 ? '8자 이상으로 만들어 주세요.' : '';
  const reqOk = ITEMS.filter((x) => x.req).every((x) => agree[x.k]);
  const all = ITEMS.every((x) => agree[x.k]);
  const ok = name.trim() && ID_RE.test(id) && pw.length >= 8 && reqOk;

  const go = async () => {
    setErr('');
    setBusy(true);
    try {
      await signup({ username: id, password: pw, name, marketing: !!agree.marketing });
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.l, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T v="title" accessibilityRole="header">계정 만들기</T>
        <Field label="이름 (RUTI가 부를 이름)" value={name} onChangeText={setName} textContentType="givenName" autoComplete="name" maxLength={30} />
        <Field label="아이디" value={id} onChangeText={setId} autoCapitalize="none" autoCorrect={false}
          textContentType="username" autoComplete="username-new" error={idErr} />
        <Field label="비밀번호 (8자 이상)" value={pw} onChangeText={setPw} secureTextEntry textContentType="newPassword"
          autoComplete="new-password" error={pwErr} />

        <View style={{ backgroundColor: c.card, borderRadius: radius.l, paddingHorizontal: space.l, paddingVertical: space.s }}>
          <Check bold on={all} label="모두 동의해요" onPress={() => setAgree(Object.fromEntries(ITEMS.map((x) => [x.k, !all])))} />
          <View style={{ height: 1, backgroundColor: c.line, marginVertical: space.xs }} />
          {ITEMS.map((x) => (
            <Check key={x.k} on={!!agree[x.k]} label={x.label} sub={x.req ? '(필수)' : '(선택)'}
              onPress={() => setAgree((a) => ({ ...a, [x.k]: !a[x.k] }))}
              onOpen={'url' in x ? () => WebBrowser.openBrowserAsync(SERVER_URL + x.url) : undefined} />
          ))}
        </View>
        <T v="small" color="muted">
          피부 정보는 맞춤 판정에만 쓰고, 언제든 내 정보에서 지우거나 탈퇴할 수 있어요.
        </T>
        {err ? <T v="small" color="danger">{err}</T> : null}
        <Button title="가입하고 시작하기" onPress={go} loading={busy} disabled={!ok} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

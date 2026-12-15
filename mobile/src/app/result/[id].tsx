import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { Button, Card, Chip, T } from '@/components/ui';
import { api } from '@/lib/api';
import { FLAG_LABEL, Item, ScanResult } from '@/lib/scan';
import { radius, space, type, useColors } from '@/lib/theme';

const REASONS: [string, string][] = [
  ['misread', '성분을 잘못 읽었어요'],
  ['missing', '빠진 성분이 있어요'],
  ['wrong_product', '다른 제품으로 알아봤어요'],
  ['verdict', '판정이 이상해요'],
];

// 결과: 맨 위 한 줄 판정 → 이유 3개 이내 → 주의 성분 → 전체 성분(접힘) → 맞나요? → 화장대에 담기
export default function Result() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [r, setR] = useState<ScanResult | null>(null);
  const [err, setErr] = useState('');
  const [all, setAll] = useState(false);
  const [fb, setFb] = useState<'' | 'ok' | 'bad' | 'sent'>('');
  const [why, setWhy] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<ScanResult>(`/scan/${id}`)
      .then((x) => {
        setR(x);
        if (x.feedback) setFb('sent');
      })
      .catch((e) => setErr(e.message));
  }, [id]);

  if (err) return <View style={{ flex: 1, padding: space.xl, backgroundColor: c.bg }}><T color="danger">{err}</T></View>;
  if (!r) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}><ActivityIndicator /></View>;

  const lv = r.verdict.level;
  const tone = lv === 'avoid' ? c.danger : lv === 'check' ? c.check : c.good;
  const mark = lv === 'avoid' ? '!' : lv === 'check' ? '?' : '✓';
  const flagged = r.items.filter((i) => i.flags.some((f) => f !== 'check_spelling'));

  const sendFeedback = async (ok: boolean) => {
    try {
      await api(`/scan/${r.id}/feedback`, { body: { ok, reasons: ok ? [] : [...why] } });
      setFb('sent');
    } catch {}
  };

  const addVanity = async () => {
    setBusy(true);
    try {
      await api('/vanity', { body: { scan_id: r.id } });
      setSaved(true);
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: r.product_name || '분석 결과' }} />
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.xl, gap: space.xl, paddingBottom: 64 }}>
        <View style={{ gap: space.m }} accessible accessibilityLabel={`판정: ${r.verdict.title}`}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: tone, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: c.bg, fontSize: 26, fontWeight: '800' }}>{mark}</Text>
          </View>
          <T v="hero" style={{ color: tone }}>{r.verdict.title}</T>
          {r.verdict.reasons.map((x) => <T key={x} color="sub">• {x}</T>)}
          {r.verdict.needs_skin_info ? (
            <Button title="내 피부 정보 알려 주기" kind="ghost" onPress={() => router.push('/skin')} />
          ) : null}
          {r.from_database?.source_url ? (
            <T v="small" color="muted">브랜드 공식 홈페이지의 전성분으로 판정했어요.</T>
          ) : null}
        </View>

        {flagged.length ? (
          <View style={{ gap: space.s }}>
            <T v="head">살펴볼 성분 {flagged.length}개</T>
            {flagged.map((i) => <IngredientRow key={i.order} i={i} />)}
          </View>
        ) : null}

        <View style={{ gap: space.s }}>
          <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="head">전체 성분 {r.summary.total}개 {all ? '접기' : '보기'} {all ? '▴' : '▾'}</T>
          </Pressable>
          {r.summary.unknown ? <T v="small" color="muted">사전에서 확인하지 못한 성분 {r.summary.unknown}개는 판정에서 '확인 필요'로 남겨요.</T> : null}
          {all ? r.items.map((i) => <IngredientRow key={i.order} i={i} />) : null}
        </View>

        <Card>
          {fb === 'sent' ? (
            <T color="sub">알려 주셔서 고마워요. 정확도를 높이는 데 써요.</T>
          ) : fb === 'bad' ? (
            <View style={{ gap: space.s }}>
              <T v="bodyB">어디가 틀렸나요?</T>
              {REASONS.map(([k, label]) => (
                <Chip key={k} label={label} on={why.has(k)} onPress={() =>
                  setWhy((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; })} />
              ))}
              <Button title="보내기" disabled={!why.size} onPress={() => sendFeedback(false)} />
            </View>
          ) : (
            <View style={{ gap: space.m }}>
              <T v="bodyB">이 결과가 맞나요?</T>
              <View style={{ flexDirection: 'row', gap: space.m }}>
                <Button title="맞아요" kind="strong" style={{ flex: 1 }} onPress={() => sendFeedback(true)} />
                <Button title="틀렸어요" kind="ghost" style={{ flex: 1 }} onPress={() => setFb('bad')} />
              </View>
            </View>
          )}
        </Card>

        <Button title={saved ? '내 화장대에 담았어요 ✓' : '내 화장대에 담기'} onPress={addVanity} loading={busy} disabled={saved} />
        <T v="small" color="muted">
          의료 진단이 아니에요. 사용 중 이상이 있으면 사용을 멈추고 전문의와 상담하세요.
        </T>
      </ScrollView>
    </>
  );
}

function IngredientRow({ i }: { i: Item }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const warn = i.flags.includes('memory_conflict') || i.flags.includes('kr_ban');
  const name = i.ingredient?.name_ko || i.input;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
      style={{ backgroundColor: c.card, borderRadius: radius.m, padding: space.l, gap: space.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.m }}>
        <Text style={[type.bodyB, { color: warn ? c.danger : c.text, flex: 1 }]}>{name}</Text>
        {!i.ingredient ? <Text style={[type.small, { color: c.muted }]}>확인 못 함</Text> : null}
      </View>
      {i.flags.filter((f) => FLAG_LABEL[f]).map((f) => (
        <Text key={f} style={[type.small, { color: f === 'memory_conflict' || f === 'kr_ban' ? c.danger : c.sub }]}>{FLAG_LABEL[f]}</Text>
      ))}
      {open && i.ingredient?.description ? <Text style={[type.small, { color: c.sub }]}>{i.ingredient.description}</Text> : null}
    </Pressable>
  );
}

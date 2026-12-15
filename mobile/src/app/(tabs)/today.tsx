import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { radius, space, type, useColors } from '@/lib/theme';

type Step = { id: number; product_name: string; step_label: string; done: boolean; conflict: string; no_ingredients: boolean };
type Today = { routine: { am: Step[]; pm: Step[] }; warnings: { message?: string }[] };
type Recent = { id: number; product_name: string; created_at: string; level: string };

const LEVEL: Record<string, string> = { good: '맞아요', check: '확인 필요', avoid: '피하세요' };

// 오늘: 지금 시간대(아침/저녁) 루틴 체크 + 최근 분석. 처음 쓰는 사람에게는 '찍어 보기'만.
export default function TodayTab() {
  const c = useColors();
  const { user } = useAuth();
  const [data, setData] = useState<Today | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [slot, setSlot] = useState<'am' | 'pm'>(new Date().getHours() < 15 ? 'am' : 'pm');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, h] = await Promise.all([api<Today>('/routine/today'), api<{ scans: Recent[] }>('/scan/history?limit=5')]);
      setData(t);
      setRecent(h.scans);
      setErr('');
    } catch (e: any) {
      setErr(e.message);
    }
    setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  // 누르면 바로 바뀌고(낙관적), 서버 답으로 다시 맞춘다
  const toggle = async (s: Step) => {
    setData((d) => d && { ...d, routine: { ...d.routine, [slot]: d.routine[slot].map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) } });
    try {
      setData(await api<Today>('/routine/check', { body: { item_id: s.id, slot, done: !s.done } }));
    } catch (e: any) {
      setErr(e.message);
      load();
    }
  };

  const steps = data?.routine[slot] ?? [];
  const done = steps.filter((s) => s.done).length;
  const empty = data && !data.routine.am.length && !data.routine.pm.length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xl, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
        <View style={{ gap: space.xs }}>
          <T color="sub">{new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })}</T>
          <T v="title" accessibilityRole="header">{user?.name}님, 오늘 피부는요?</T>
        </View>
        {err ? <T v="small" color="danger">{err}</T> : null}

        {empty ? (
          <Card style={{ gap: space.m, padding: space.xl }}>
            <T v="head">첫 제품을 찍어 볼까요?</T>
            <T color="sub">쓰고 있는 화장품 뒷면을 찍으면 내 피부에 맞는지 알려 드리고, 화장대에 담으면 아침·저녁 루틴이 자동으로 만들어져요.</T>
            <Button title="성분표 찍기" onPress={() => router.navigate('/scan')} />
          </Card>
        ) : data ? (
          <View style={{ gap: space.m }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T v="head">{slot === 'am' ? '아침' : '저녁'} 루틴 · {done}/{steps.length}</T>
              <View style={{ flexDirection: 'row', backgroundColor: c.card, borderRadius: radius.pill, padding: 3 }} accessibilityRole="tablist">
                {(['am', 'pm'] as const).map((s) => (
                  <Pressable key={s} accessibilityRole="tab" accessibilityState={{ selected: slot === s }} onPress={() => setSlot(s)}
                    style={{ paddingHorizontal: space.l, minHeight: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: slot === s ? c.strong : 'transparent' }}>
                    <Text style={[type.small, { color: slot === s ? c.onStrong : c.sub, fontWeight: '700' }]}>{s === 'am' ? '아침' : '저녁'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {steps.map((s, k) => (
              <Pressable key={s.id} accessibilityRole="checkbox" accessibilityState={{ checked: s.done }} onPress={() => toggle(s)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: c.card, borderRadius: radius.m, padding: space.l, opacity: pressed ? 0.85 : 1 })}>
                <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? c.accent : c.fill }}>
                  <Text style={{ color: s.done ? c.onAccent : c.muted, fontWeight: '800' }}>{s.done ? '✓' : k + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[type.small, { color: c.sub }]}>{s.step_label}</Text>
                  <Text style={[type.bodyB, { color: c.text, textDecorationLine: s.done ? 'line-through' : 'none', opacity: s.done ? 0.5 : 1 }]} numberOfLines={1}>{s.product_name}</Text>
                  {s.conflict ? <Text style={[type.small, { color: c.danger }]}>{s.conflict}</Text> : null}
                </View>
              </Pressable>
            ))}
            {!steps.length ? <T color="sub">{slot === 'am' ? '아침' : '저녁'}에 쓰는 제품이 아직 없어요.</T> : null}
          </View>
        ) : null}

        {recent.length ? (
          <View style={{ gap: space.s }}>
            <T v="head">최근 분석</T>
            {recent.map((r) => (
              <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/result/[id]', params: { id: String(r.id) } })}
                style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, opacity: pressed ? 0.6 : 1 })}>
                <Text style={[type.body, { color: c.text, flex: 1 }]} numberOfLines={1}>{r.product_name || '이름 없는 제품'}</Text>
                <Text style={[type.small, { color: r.level === 'avoid' ? c.danger : c.sub, fontWeight: '700' }]}>{LEVEL[r.level] ?? ''}  ›</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

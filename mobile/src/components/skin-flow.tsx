import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Chip, T } from '@/components/ui';
import { api } from '@/lib/api';
import { ALL_OPTIONS, SKIN_GROUPS, SkinGroup } from '@/lib/skin';
import { radius, space, useColors } from '@/lib/theme';

type Memory = { id: number; content: string };

// 피부 정보: 한 화면에 질문 하나. 마지막에 한 번에 저장. 처음 가입(onboarding)과 내 정보에서 고치기(skin)가 같이 쓴다.
export function SkinFlow({ onDone, onClose }: { onDone: () => void; onClose?: () => void }) {
  const c = useColors();
  const [mems, setMems] = useState<Memory[] | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [at, setAt] = useState(0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ memories: Memory[] }>('/memory')
      .then(({ memories }) => {
        setMems(memories);
        const preset = new Set(ALL_OPTIONS.map((o) => o.full));
        setChosen(new Set(memories.filter((m) => preset.has(m.content)).map((m) => m.content)));
      })
      .catch((e) => {
        setMems([]);
        setErr(e.message);
      });
  }, []);

  const g: SkinGroup = SKIN_GROUPS[at];
  const last = at === SKIN_GROUPS.length - 1;

  const toggle = (full: string, together?: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(full)) next.delete(full);
      else {
        // 피부 타입은 하나만 (민감성은 함께 고를 수 있음)
        if (g.single && !together) g.options.forEach((o) => !o.together && next.delete(o.full));
        next.add(full);
      }
      return next;
    });

  const save = async () => {
    if (!mems) return;
    setBusy(true);
    setErr('');
    try {
      const preset = new Set(ALL_OPTIONS.map((o) => o.full));
      for (const m of mems) if (preset.has(m.content) && !chosen.has(m.content)) await api(`/memory/${m.id}`, { method: 'DELETE' });
      const have = new Set(mems.map((m) => m.content));
      for (const t of chosen) if (!have.has(t)) await api('/memory', { body: { content: t } });
      onDone();
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };

  if (!mems) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator />
      </View>
    );
  }

  const pickedHere = g.options.some((o) => chosen.has(o.full));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.l, gap: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="small" color="sub">내 피부 정보 · {at + 1} / {SKIN_GROUPS.length}</T>
          {onClose ? <Button title="닫기" kind="ghost" onPress={onClose} style={{ minHeight: 36, paddingHorizontal: space.m }} /> : null}
        </View>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.fill }} accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: SKIN_GROUPS.length, now: at + 1 }}>
          <View style={{ height: 4, borderRadius: 2, width: `${((at + 1) / SKIN_GROUPS.length) * 100}%`, backgroundColor: c.accent }} />
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.m }}>
        <T v="title" accessibilityRole="header">{g.title}</T>
        {g.hint ? <T color="sub">{g.hint}</T> : null}
        <View style={{ gap: space.s, marginTop: space.s }}>
          {g.options.map((o) => (
            <Chip key={o.full} label={o.short} sub={o.plain} on={chosen.has(o.full)} onPress={() => toggle(o.full, o.together)} />
          ))}
        </View>
        {err ? <T v="small" color="danger">{err}</T> : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.m, paddingHorizontal: space.xl, paddingBottom: space.l }}>
        {at > 0 ? <Button title="이전" kind="ghost" onPress={() => setAt(at - 1)} style={{ flex: 1 }} /> : null}
        <Button
          title={last ? '저장하기' : pickedHere || g.single ? '다음' : '없어요, 다음'}
          onPress={() => (last ? save() : setAt(at + 1))}
          loading={busy}
          style={{ flex: 2, borderRadius: radius.m }}
        />
      </View>
    </SafeAreaView>
  );
}

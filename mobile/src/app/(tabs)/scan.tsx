import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { scanImage, ScanReply } from '@/lib/scan';
import { radius, space, type, useColors } from '@/lib/theme';

const STEPS = ['사진을 보내는 중', '성분표 글자를 읽는 중', '내 피부 정보와 맞춰 보는 중'];

// 찍기: 화면에 들어오면 바로 카메라. 뒷면 전성분이 틀 안에 꽉 차게 찍으면 끝.
export default function Scan() {
  const c = useColors();
  const cam = useRef<CameraView>(null);
  const [perm, requestPerm] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null); // 미리보기 uri
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  // 분석 중 안내 문구를 시간에 맞춰 넘긴다 (실제 진행률이 아니라 '멈춘 게 아니다'를 알리는 용도)
  useEffect(() => {
    if (!busy) return;
    setStep(0);
    const t1 = setTimeout(() => setStep(1), 2500);
    const t2 = setTimeout(() => setStep(2), 14000);
    return () => [t1, t2].forEach(clearTimeout);
  }, [busy]);

  const handle = async (data: string, extra: { product_name?: string; selected?: number } = {}): Promise<void> => {
    setBusy(true);
    try {
      const r: ScanReply = await scanImage(data, extra);
      if ('mode' in r && r.mode === 'multiple_products') {
        setBusy(false);
        return new Promise((done) =>
          Alert.alert('어떤 제품을 볼까요?', '사진에 제품이 여러 개 보여요.', [
            ...r.products.slice(0, 3).map((p, i) => ({
              text: [p.brand, p.product_name].filter(Boolean).join(' ') || `제품 ${i + 1}`,
              onPress: () => handle(data, { ...extra, selected: i }).then(done),
            })),
            { text: '취소', style: 'cancel' as const, onPress: () => (setPhoto(null), done()) },
          ]),
        );
      }
      if ('mode' in r && r.mode === 'front_not_found') {
        setBusy(false);
        setPhoto(null);
        Alert.alert(
          r.title ? `'${r.title}'` : '제품을 찾지 못했어요',
          'RUTI가 아직 이 제품의 전성분을 몰라요. 뒷면의 전성분 부분을 찍어 주세요.',
        );
        return;
      }
      const res = r as Extract<ScanReply, { id: number }>;
      setBusy(false);
      setPhoto(null);
      router.push({ pathname: '/result/[id]', params: { id: String(res.id) } });
    } catch (e: any) {
      setBusy(false);
      setPhoto(null);
      Alert.alert('다시 찍어 주세요', e.message);
    }
  };

  const shoot = async () => {
    try {
      const p = await cam.current?.takePictureAsync({ quality: 0.6, base64: true, skipProcessing: false });
      if (!p?.base64) return;
      setPhoto(p.uri);
      handle(`data:image/jpeg;base64,${p.base64}`);
    } catch {
      Alert.alert('사진을 찍지 못했어요', '다시 한 번 눌러 주세요.');
    }
  };

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
    const a = r.assets?.[0];
    if (r.canceled || !a?.base64) return;
    setPhoto(a.uri);
    handle(`data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`);
  };

  // 분석 중: 찍은 사진 위에 단계 안내
  if (busy || photo) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {photo ? <Image source={{ uri: photo }} style={[StyleSheet.absoluteFill, { opacity: 0.35 }]} resizeMode="cover" /> : null}
        <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.l, padding: space.xl }}>
          <ActivityIndicator color="#fff" size="large" />
          <Text style={[type.head, { color: '#fff' }]} accessibilityLiveRegion="polite">{STEPS[step]}</Text>
          <Text style={[type.small, { color: '#BDBDBD', textAlign: 'center' }]}>보통 10~30초 걸려요. 사진은 분석이 끝나면 지워요.</Text>
        </SafeAreaView>
      </View>
    );
  }

  // 카메라 권한이 없을 때: 왜 필요한지 + 앨범으로도 가능
  if (!perm?.granted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, padding: space.xl, justifyContent: 'center', gap: space.l }}>
        <T v="title" accessibilityRole="header">성분표를 찍으려면{'\n'}카메라가 필요해요</T>
        <T color="sub">사진은 성분 글자를 읽는 데만 쓰고, 분석이 끝나면 바로 지워요.</T>
        {perm && !perm.canAskAgain ? (
          <Button title="설정에서 카메라 켜기" onPress={() => Linking.openSettings()} />
        ) : (
          <Button title="카메라 허용하기" onPress={requestPerm} />
        )}
        <Button title="앨범에서 고르기" kind="ghost" onPress={pick} />
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {focused ? <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" /> : null}
      <SafeAreaView style={{ flex: 1, justifyContent: 'space-between' }} edges={['top', 'bottom']}>
        <View style={{ padding: space.xl, gap: space.xs }}>
          <Text style={[type.title, { color: '#fff' }]} accessibilityRole="header">뒷면 성분표 찍기</Text>
          <Text style={[type.small, { color: '#E0E0E0' }]}>'전성분' 글자가 틀 안에 꽉 차게, 흔들리지 않게</Text>
        </View>
        <View pointerEvents="none" style={{ alignSelf: 'center', width: '84%', aspectRatio: 1.1, borderRadius: radius.l, borderWidth: 2, borderColor: c.accent }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xxl, paddingBottom: space.l }}>
          <Pressable accessibilityRole="button" accessibilityLabel="앨범에서 고르기" onPress={pick} hitSlop={12}
            style={{ width: 64, alignItems: 'center' }}>
            <Text style={[type.small, { color: '#fff' }]}>앨범</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="찍기" onPress={shoot}
            style={({ pressed }) => ({ width: 78, height: 78, borderRadius: 39, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: c.accent }} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="글자로 입력하기" onPress={() => router.push('/type')} hitSlop={12}
            style={{ width: 64, alignItems: 'center' }}>
            <Text style={[type.small, { color: '#fff' }]}>글자로</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

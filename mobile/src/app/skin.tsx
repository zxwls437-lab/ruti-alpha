import { router } from 'expo-router';

import { SkinFlow } from '@/components/skin-flow';

// 내 정보 → 피부 정보 고치기 (아래에서 올라오는 화면)
export default function SkinEdit() {
  return <SkinFlow onDone={() => router.back()} onClose={() => router.back()} />;
}

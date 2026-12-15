import { SkinFlow } from '@/components/skin-flow';
import { useAuth } from '@/lib/auth';

// 가입 직후 한 번: 피부 정보 4문항. 저장하면 바로 앱 첫 화면으로.
export default function Onboarding() {
  const { setHasSkin } = useAuth();
  return <SkinFlow onDone={() => setHasSkin(true)} />;
}

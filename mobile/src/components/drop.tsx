import { View } from 'react-native';

import { useColors } from '@/lib/theme';

// RUTI 표식: 원 + 45° 꼭지 물방울. 라이브러리 없이 둥근 사각형을 돌려서 만든다.
export function Drop({ size = 40 }: { size?: number }) {
  const c = useColors();
  return (
    <View
      accessibilityLabel="RUTI"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderTopLeftRadius: 0,
        backgroundColor: c.accent,
        transform: [{ rotate: '45deg' }],
        marginTop: size * 0.2,
      }}
    />
  );
}

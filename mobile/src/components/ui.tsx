import * as Haptics from 'expo-haptics';
import { ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';

import { radius, space, type, useColors } from '@/lib/theme';

// RUTI 1.0 공통 부품. 화면은 이 부품만 조립한다 (색·크기·간격을 화면마다 새로 정하지 않기).

export function T({ v = 'body', color, style, children, ...rest }: {
  v?: keyof typeof type;
  color?: 'text' | 'sub' | 'muted' | 'danger';
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  accessibilityRole?: 'header';
}) {
  const c = useColors();
  return (
    <Text {...rest} style={[type[v], { color: c[color ?? 'text'] }, style]} maxFontSizeMultiplier={1.6}>
      {children}
    </Text>
  );
}

const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

export function Button({ title, onPress, kind = 'accent', loading, disabled, style }: {
  title: string;
  onPress: () => void;
  kind?: 'accent' | 'strong' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = kind === 'accent' ? c.accent : kind === 'strong' ? c.strong : 'transparent';
  const fg = kind === 'accent' ? c.onAccent : kind === 'strong' ? c.onStrong : c.text;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: 54,
          borderRadius: radius.m,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: space.xl,
          opacity: off ? 0.45 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          borderWidth: kind === 'ghost' ? 1 : 0,
          borderColor: c.line,
        },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[type.bodyB, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string }) {
  const c = useColors();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: space.s }}>
      <T v="small" color="sub">{label}</T>
      <TextInput
        placeholderTextColor={c.muted}
        accessibilityLabel={label}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        {...props}
        style={[
          type.body,
          {
            minHeight: 54,
            borderRadius: radius.m,
            backgroundColor: c.card,
            color: c.text,
            paddingHorizontal: space.l,
            borderWidth: 1.5,
            borderColor: error ? c.danger : focus ? c.accent : 'transparent',
          },
          style,
        ]}
      />
      {error ? <T v="small" color="danger">{error}</T> : null}
    </View>
  );
}

export function Chip({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 48,
        borderRadius: radius.m,
        paddingHorizontal: space.l,
        paddingVertical: space.m,
        backgroundColor: on ? c.strong : c.card,
        opacity: pressed ? 0.85 : 1,
        justifyContent: 'center',
      })}>
      <Text style={[type.bodyB, { color: on ? c.onStrong : c.text }]}>{label}</Text>
      {sub ? <Text style={[type.small, { color: on ? c.onStrong : c.sub, opacity: on ? 0.8 : 1 }]}>{sub}</Text> : null}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.card, borderRadius: radius.l, padding: space.l, gap: space.s }, style]}>{children}</View>;
}

export function Row({ label, value, onPress, danger }: { label: string; value?: string; onPress?: () => void; danger?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.m,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Text style={[type.body, { color: danger ? c.danger : c.text, flexShrink: 0 }]}>{label}</Text>
      <Text style={[type.body, { color: c.sub, flex: 1, textAlign: 'right' }]} numberOfLines={1}>
        {value ?? ''}{onPress ? '  ›' : ''}
      </Text>
    </Pressable>
  );
}

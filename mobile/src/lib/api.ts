import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { SERVER_URL } from '@/config';

// 로그인 토큰은 폰의 보안 저장소(키체인)에만 둔다. 웹 미리보기에서만 localStorage.
const KEY = 'ruti_token';
let token: string | null = null;

export async function loadToken() {
  try {
    token = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) ?? null : await SecureStore.getItemAsync(KEY);
  } catch {
    token = null;
  }
  return token;
}

export async function saveToken(value: string | null) {
  token = value;
  try {
    if (Platform.OS === 'web') {
      if (value) globalThis.localStorage?.setItem(KEY, value);
      else globalThis.localStorage?.removeItem(KEY);
    } else if (value) await SecureStore.setItemAsync(KEY, value);
    else await SecureStore.deleteItemAsync(KEY);
  } catch {}
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

type Opts = { method?: string; body?: unknown; timeoutMs?: number };

// 서버가 잠들어 있으면 첫 요청이 늦다: 기본 60초까지 기다린다.
export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 60000);
  let res: Response;
  try {
    res = await fetch(SERVER_URL + path, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        Accept: 'application/json',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError('인터넷 연결을 확인해 주세요. 잠시 후 다시 시도해요.', 0);
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) await saveToken(null);
    const d = (data as any)?.detail;
    const msg = typeof d === 'string' ? d : Array.isArray(d) ? d[0]?.msg?.replace(/^Value error, /, '') : null;
    throw new ApiError(msg || '잠시 문제가 생겼어요. 다시 시도해 주세요.', res.status);
  }
  return data as T;
}

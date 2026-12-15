import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { api, loadToken, saveToken } from '@/lib/api';

export type User = { username: string; name: string; nickname: string; is_admin: boolean; needs_consent: string[] };
type Status = 'loading' | 'out' | 'in';
type Auth = {
  status: Status;
  user: User | null;
  hasSkin: boolean | null; // 피부 정보를 한 번이라도 저장했는지 (null = 모름)
  login: (username: string, password: string) => Promise<void>;
  signup: (p: { username: string; password: string; name: string; marketing: boolean }) => Promise<void>;
  logout: () => Promise<void>;
  setHasSkin: (v: boolean) => void;
};

const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [hasSkin, setHasSkin] = useState<boolean | null>(null);

  const enter = useCallback(async (u: User) => {
    setUser(u);
    try {
      const { memories } = await api<{ memories: unknown[] }>('/memory');
      setHasSkin(memories.length > 0);
    } catch {
      setHasSkin(true); // 확인 못 하면 묻지 않는다 (나중에 내 정보에서 고칠 수 있음)
    }
    setStatus('in');
  }, []);

  useEffect(() => {
    (async () => {
      if (!(await loadToken())) return setStatus('out');
      try {
        await enter(await api<User>('/auth/me'));
      } catch {
        setStatus('out');
      }
    })();
  }, [enter]);

  const login = async (username: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { body: { username: username.trim().toLowerCase(), password } });
    await saveToken(r.token);
    await enter(r.user);
  };

  const signup: Auth['signup'] = async ({ username, password, name, marketing }) => {
    await api('/auth/signup', {
      body: {
        username: username.trim().toLowerCase(),
        password,
        name: name.trim(),
        consents: { age14: true, terms: true, privacy: true, sensitive: true, marketing },
      },
    });
    await login(username, password);
  };

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {}
    await saveToken(null);
    setUser(null);
    setHasSkin(null);
    setStatus('out');
  };

  return <Ctx.Provider value={{ status, user, hasSkin, login, signup, logout, setHasSkin }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('AuthProvider 밖에서 useAuth를 썼어요');
  return v;
}

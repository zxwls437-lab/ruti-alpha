import { api } from '@/lib/api';

export type Level = 'good' | 'check' | 'avoid';
export type Item = {
  order: number;
  input: string;
  match: string;
  ingredient: { id: number; name_ko: string; name_en: string; description: string; restriction: string } | null;
  flags: string[];
};
export type ScanResult = {
  id: number;
  product_name: string;
  created_at: string;
  feedback: string;
  mode?: 'back' | 'front_found' | 'text';
  readability?: string;
  items: Item[];
  summary: { total: number; matched: number; kr_ban: number; kr_limit: number; foreign_regulated: number; memory_conflict: number; unknown: number };
  verdict: { level: Level; title: string; reasons: string[]; needs_skin_info: boolean };
  from_database?: { brand: string; name: string; source_url: string };
};
export type ScanReply =
  | ScanResult
  | { mode: 'multiple_products'; products: { brand: string; product_name: string }[] }
  | { mode: 'front_not_found'; brand: string; product_name: string; title: string; searched: boolean };

// 사진 분석은 AI가 글자를 읽느라 10~40초 걸린다. 넉넉히 기다린다.
export const scanImage = (image: string, opts: { product_name?: string; selected?: number } = {}) =>
  api<ScanReply>('/scan/image', { body: { image, product_name: opts.product_name ?? '', selected: opts.selected }, timeoutMs: 120000 });

export const scanText = (text: string, product_name = '') => api<ScanResult>('/scan/text', { body: { text, product_name } });

// 주의 표시: 내 피부 정보와 충돌 > 국내 사용금지 > 농도 기준 > 해외 규제
export const FLAG_LABEL: Record<string, string> = {
  memory_conflict: '내 피부 정보와 안 맞아요',
  kr_ban: '국내 사용금지 성분과 이름이 같아요',
  kr_limit: '사용 농도 기준이 있어요 (판매 제품은 기준 안)',
  foreign_regulated: '해외 일부에서 규제해요 (정보)',
  check_spelling: '비슷한 이름으로 찾았어요',
};

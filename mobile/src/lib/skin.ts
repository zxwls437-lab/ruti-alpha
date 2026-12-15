// 피부 정보 선택지. 서버에는 full 문장이 '기억'(memory)으로 저장된다 — 웹(common.js RUTI.skin.GROUPS)과 같은 문장이어야 판정이 같다.
export type SkinOption = { short: string; full: string; plain: string; together?: boolean };
export type SkinGroup = { title: string; hint?: string; single?: boolean; options: SkinOption[] };

const o = (short: string, full: string, plain: string, together = false): SkinOption => ({ short, full, plain, together });

export const SKIN_GROUPS: SkinGroup[] = [
  {
    title: '내 피부는 어떤 편이에요?',
    hint: '하나만 골라요. 민감성은 같이 고를 수 있어요.',
    single: true,
    options: [
      o('건성', '건성 피부', '얼굴이 당기고 건조해요'),
      o('지성', '지성 피부', '얼굴 전체가 번들거려요'),
      o('복합성', '복합성 피부', '이마·코만 번들, 볼은 건조해요'),
      o('중성', '중성 피부', '딱히 불편한 데가 없어요'),
      o('민감성', '민감성 피부', '화장품을 바꾸면 따갑거나 빨개져요', true),
    ],
  },
  {
    title: '써 보고 따갑거나 안 맞았던 게 있나요?',
    hint: '있으면 골라 주세요. 분석할 때 미리 알려 드려요.',
    options: [
      o('향료', '향료에 민감해요', '향이 진한 제품'),
      o('알코올', '알코올에 민감해요', '바르면 화한 토너·스킨'),
      o('각질 제거 (AHA·BHA)', '각질 제거 성분(AHA·BHA)에 민감해요', '각질 제거 패드·필링'),
      o('레티놀', '레티놀에 민감해요', '주름 개선 크림 (레티놀)'),
      o('에센셜 오일', '에센셜 오일에 민감해요', '라벤더·티트리 같은 향기 오일'),
      o('파라벤', '파라벤에 민감해요', '방부제(파라벤)'),
    ],
  },
  {
    title: '요즘 가장 신경 쓰이는 건 뭐예요?',
    hint: '여러 개 골라도 돼요.',
    options: [
      o('건조함', '건조함이 고민이에요', '얼굴이 자주 당겨요'),
      o('속건조', '속건조가 고민이에요', '겉은 번들, 속은 당겨요'),
      o('피지·번들거림', '피지·번들거림이 고민이에요', '기름이 많이 올라와요'),
      o('트러블', '트러블이 잘 나요', '뾰루지가 잘 나요'),
      o('여드름 자국', '여드름 자국이 고민이에요', '여드름 자국이 남아요'),
      o('블랙헤드', '블랙헤드가 고민이에요', '코에 까만 점이 있어요'),
      o('모공', '모공이 고민이에요', '모공이 넓어 보여요'),
      o('각질', '각질이 고민이에요', '하얗게 각질이 일어나요'),
      o('붉어짐', '붉어짐이 고민이에요', '얼굴이 쉽게 빨개져요'),
      o('주름', '주름이 고민이에요', '주름이 신경 쓰여요'),
      o('탄력', '탄력이 고민이에요', '피부가 처져 보여요'),
      o('잡티·톤', '잡티·톤이 고민이에요', '기미·잡티가 있어요'),
      o('칙칙함', '칙칙함이 고민이에요', '얼굴이 칙칙해 보여요'),
      o('다크서클', '다크서클이 고민이에요', '눈 밑이 어두워요'),
    ],
  },
  {
    title: '해당되면 골라 주세요',
    hint: '없으면 그냥 넘어가요.',
    options: [o('임신·수유 중', '임신·수유 중이에요', '임신 중이거나 모유 수유 중이에요')],
  },
];

export const ALL_OPTIONS = SKIN_GROUPS.flatMap((g) => g.options);
export const shortLabel = (full: string) => ALL_OPTIONS.find((x) => x.full === full)?.short ?? full;

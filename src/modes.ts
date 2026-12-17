// 게임 모드 3가지예요. 모드마다 시작 길이, 동물 단계 기준, 사람 평균이 달라요.
export type ModeId = 'number' | 'color' | 'position';

export interface Mode {
  id: ModeId;
  name: string; // 모드 이름
  icon: string;
  desc: string; // 처음 화면 설명
  unit: string; // 자리·개·칸
  noun: string; // 결과 문장에 쓰는 말 (숫자·색깔·위치)
  start: number;
  max: number;
  symbols: number; // 쓰는 기호 개수
  // 동물 8단계 각각의 최소 길이예요. ANIMALS 순서와 같아요.
  thresholds: number[];
  humanAverage?: number; // 연구로 알려진 사람 평균. 없으면 비교 막대를 숨겨요.
  humanLabel?: string;
  humanSource?: string;
  storageKey: string;
}

export const MODES: Mode[] = [
  {
    id: 'number',
    name: '숫자 기억',
    icon: '🔢',
    desc: '잠깐 보인 숫자를 그대로 입력해요',
    unit: '자리',
    noun: '숫자',
    start: 3,
    max: 15,
    symbols: 10,
    thresholds: [0, 4, 5, 6, 7, 8, 9, 10],
    humanAverage: 7,
    humanLabel: '약 7자리',
    humanSource: '밀러(1956)의 연구에서 사람은 숫자를 7개 안팎 기억한다고 알려져 있어요.',
    storageKey: 'memory-animal:best', // 첫 버전과 같은 키라서 예전 기록이 그대로 남아요
  },
  {
    id: 'color',
    name: '색깔 순서',
    icon: '🎨',
    desc: '색깔이 켜진 순서대로 눌러요',
    unit: '개',
    noun: '색깔',
    start: 2,
    max: 12,
    symbols: 4,
    thresholds: [0, 3, 4, 5, 6, 7, 8, 9],
    storageKey: 'memory-animal:best:color',
  },
  {
    id: 'position',
    name: '위치 기억',
    icon: '🟦',
    desc: '칸이 켜진 순서대로 눌러요',
    unit: '칸',
    noun: '위치',
    start: 2,
    max: 9, // 9칸을 한 번씩만 쓰니까 9칸이 끝이에요
    symbols: 9,
    thresholds: [0, 3, 4, 5, 6, 7, 8, 9],
    humanAverage: 5,
    humanLabel: '약 5~6칸',
    humanSource: '위치 순서를 기억하는 코르시 검사에서 사람 평균은 5~6칸 정도로 알려져 있어요.',
    storageKey: 'memory-animal:best:position',
  },
];

// 화면에 보여줄 모드예요. 지금은 숫자 모드만 출시하고, 색깔·위치 모드는 코드만 남겨 뒀어요.
// 다시 켜려면 여기에 'color', 'position'을 넣으면 돼요.
export const ENABLED_MODE_IDS: ModeId[] = ['number'];

export function getMode(id: ModeId): Mode {
  return MODES.find((mode) => mode.id === id) ?? MODES[0];
}

export interface ColorInfo {
  name: string;
  hex: string;
  ink: string; // 글자 색. 바탕과 대비가 4.5:1 이상이에요
  mark: string; // 색을 구분하기 어려운 분도 알아볼 수 있게 모양도 함께 보여줘요
}

export const COLORS: ColorInfo[] = [
  { name: '빨강', hex: '#d22030', ink: '#ffffff', mark: '●' },
  { name: '파랑', hex: '#1b64da', ink: '#ffffff', mark: '▲' },
  { name: '노랑', hex: '#ffc31e', ink: '#191f28', mark: '■' },
  { name: '초록', hex: '#02804f', ink: '#ffffff', mark: '◆' },
];

// 기호 하나를 사람이 읽는 말로 바꿔요. (화면 읽기 프로그램과 오답 비교에 써요)
export function symbolLabel(mode: Mode, symbol: string): string {
  if (mode.id === 'color') return COLORS[Number(symbol)]?.name ?? symbol;
  if (mode.id === 'position') return `${Number(symbol) + 1}번 칸`;
  return symbol;
}

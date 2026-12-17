// 기억한 길이로 동물을 매칭해요.
// 사람 평균만 연구로 알려진 기준이고, 동물 매칭은 재미를 위한 비유예요.
// 동물의 실제 기억 능력을 잰 값이 아니에요.
import type { Mode } from './modes';

export interface Animal {
  id: string;
  emoji: string;
  name: string;
  title: string;
  fact: string;
  color: string; // 결과 화면 배경 색
}

export const ANIMALS: Animal[] = [
  {
    id: 'goldfish',
    emoji: '🐟',
    name: '금붕어',
    color: '#fff1e6',
    title: '3초 기억력이라는 소문의 주인공',
    fact: '사실 금붕어는 먹이 주는 시간을 몇 달씩 기억한대요. 한 번 더 도전해 봐요!',
  },
  {
    id: 'squirrel',
    emoji: '🐿️',
    name: '다람쥐',
    color: '#fbf0e4',
    title: '도토리 숨긴 곳은 기억하는 다람쥐',
    fact: '다람쥐는 겨울을 위해 숨긴 먹이 위치를 기억해서 다시 찾아내요.',
  },
  {
    id: 'pigeon',
    emoji: '🕊️',
    name: '비둘기',
    color: '#eef1f6',
    title: '길은 절대 안 잃는 비둘기',
    fact: '비둘기는 멀리서도 집으로 돌아오는 길을 기억하는 걸로 유명해요.',
  },
  {
    id: 'dog',
    emoji: '🐶',
    name: '강아지',
    color: '#fdf3dc',
    title: '주인 목소리는 다 아는 강아지',
    fact: '강아지는 가족의 얼굴과 목소리, 산책 시간까지 기억해요.',
  },
  {
    id: 'dolphin',
    emoji: '🐬',
    name: '돌고래',
    color: '#e6f4fd',
    title: '친구 신호를 오래 기억하는 돌고래',
    fact: '돌고래는 헤어진 친구의 휘파람 신호를 20년이 지나도 알아본대요.',
  },
  {
    id: 'elephant',
    emoji: '🐘',
    name: '코끼리',
    color: '#eef0f3',
    title: '한 번 본 건 잊지 않는 코끼리',
    fact: '코끼리는 물웅덩이 위치와 무리 친구들을 아주 오래 기억해요.',
  },
  {
    id: 'crow',
    emoji: '🐦‍⬛',
    name: '까마귀',
    color: '#ece9f5',
    title: '사람 얼굴까지 기억하는 까마귀',
    fact: '까마귀는 자기를 괴롭힌 사람 얼굴을 몇 년 동안 기억한대요.',
  },
  {
    id: 'chimp',
    emoji: '🐵',
    name: '침팬지 아유무',
    color: '#f6eee6',
    title: '기억력 챔피언 침팬지급',
    fact: '일본 교토대 침팬지 아유무는 화면에 잠깐 뜬 숫자 위치를 사람보다 잘 기억했어요.',
  },
];

export function animalIndex(score: number, mode: Mode): number {
  let index = 0;
  mode.thresholds.forEach((min, i) => {
    if (score >= min) index = i;
  });
  return index;
}

export function findAnimal(score: number, mode: Mode): Animal {
  return ANIMALS[animalIndex(score, mode)];
}

// 다음 목표 동물과 필요한 길이예요. 이미 마지막 동물이면 null이에요.
export function nextAnimal(score: number, mode: Mode): { animal: Animal; min: number } | null {
  const i = mode.thresholds.findIndex((min) => min > score);
  return i === -1 ? null : { animal: ANIMALS[i], min: mode.thresholds[i] };
}

export function rangeLabel(index: number, mode: Mode): string {
  if (index === 0) return `${mode.thresholds[1] - 1}${mode.unit} 이하`;
  return `${mode.thresholds[index]}${mode.unit}${index === ANIMALS.length - 1 ? '+' : ''}`;
}

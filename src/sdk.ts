// 앱인토스 SDK 호출을 감싸요. 일반 브라우저처럼 SDK가 동작하지 않는 환경에서도
// 앱이 멈추지 않도록 모든 호출을 안전하게 처리해요.
import { Device, Share, Storage, graniteEvent } from '@apps-in-toss/web-framework';

function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function loadBest(key: string): Promise<number> {
  let value: string | null;
  try {
    value = await Storage.getItem(key);
  } catch {
    value = readLocal(key);
  }
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export async function saveBest(key: string, score: number): Promise<void> {
  try {
    await Storage.setItem(key, String(score));
  } catch {
    try {
      window.localStorage.setItem(key, String(score));
    } catch {
      // 저장할 곳이 없으면 이번 실행 동안만 기억해요.
    }
  }
}

type Haptic = 'tickWeak' | 'tickMedium' | 'tap' | 'softMedium' | 'success' | 'error' | 'wiggle' | 'confetti';

export function haptic(type: Haptic): void {
  try {
    Device.triggerHaptic({ type }).catch(() => undefined);
  } catch {
    // 진동을 지원하지 않는 환경이면 조용히 넘어가요.
  }
}

// 화면 안쪽에서 뒤로가기를 누르면 처음 화면으로 돌아가게 해요.
// 처음 화면에서는 구독하지 않아서 기본 동작(미니앱 닫기)을 그대로 따라요.
export function onBack(handler: () => void): () => void {
  try {
    return graniteEvent.addEventListener('backEvent', { onEvent: handler });
  } catch {
    return () => undefined;
  }
}

// 공유 창을 띄웠으면 true, 어떤 방법도 안 되면 false예요.
export async function shareResult(message: string): Promise<boolean> {
  let link = '';
  try {
    link = await Share.createLink({ path: 'intoss://memory-animal' });
  } catch {
    link = '';
  }
  const text = link ? `${message}\n${link}` : message;
  try {
    await Share.sendMessage({ message: text });
    return true;
  } catch {
    if (!navigator.share) return false;
    try {
      await navigator.share({ text });
      return true;
    } catch (error) {
      // 사용자가 공유 창을 닫은 경우는 실패가 아니에요.
      return error instanceof DOMException && error.name === 'AbortError';
    }
  }
}

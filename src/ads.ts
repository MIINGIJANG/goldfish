// 앱인토스 인앱 광고(배너)예요.
// 개발·QR 테스트 중에는 공식 테스트 ID를 써요. 실제 ID로 테스트하면 제재를 받을 수 있어요.
// 출시할 때만 콘솔에서 받은 광고 그룹 ID를 .env.production 파일에 넣고 다시 빌드해요.
//   VITE_BANNER_AD_GROUP_ID=콘솔에서_받은_ID
import { Ads } from '@apps-in-toss/web-framework';

export const TEST_BANNER_AD_GROUP_ID = 'ait-ad-test-banner-id';

export const BANNER_AD_GROUP_ID: string =
  (import.meta.env.VITE_BANNER_AD_GROUP_ID as string | undefined)?.trim() || TEST_BANNER_AD_GROUP_ID;

export const isTestAd = BANNER_AD_GROUP_ID === TEST_BANNER_AD_GROUP_ID;

function bannerSupported(): boolean {
  try {
    return Ads.initializeBanner.isSupported() && Ads.attachBanner.isSupported();
  } catch {
    return false;
  }
}

let initPromise: Promise<boolean> | null = null;

// 배너 SDK는 앱에서 한 번만 초기화해요.
export function initBanner(): Promise<boolean> {
  if (initPromise) return initPromise;
  initPromise = new Promise<boolean>((resolve) => {
    if (!bannerSupported()) {
      resolve(false);
      return;
    }
    const timeout = window.setTimeout(() => resolve(false), 5000);
    try {
      Ads.initializeBanner({
        callbacks: {
          onInitialized: () => {
            window.clearTimeout(timeout);
            resolve(true);
          },
          onInitializationFailed: () => {
            window.clearTimeout(timeout);
            resolve(false);
          },
        },
      });
    } catch {
      window.clearTimeout(timeout);
      resolve(false);
    }
  });
  return initPromise;
}

type BannerState = 'loading' | 'shown' | 'hidden';

// target 요소(비어 있어야 해요)에 배너를 붙여요. 정리 함수를 돌려줘요.
export function attachBanner(target: HTMLElement, onState: (state: BannerState) => void): () => void {
  let destroy: (() => void) | undefined;
  let cancelled = false;
  initBanner().then((ok) => {
    if (cancelled) return;
    if (!ok) {
      onState('hidden');
      return;
    }
    try {
      const result = Ads.attachBanner(BANNER_AD_GROUP_ID, target, {
        theme: 'light',
        variant: 'card',
        callbacks: {
          onAdRendered: () => onState('shown'),
          onNoFill: () => onState('hidden'),
          onAdFailedToRender: () => onState('hidden'),
        },
      });
      destroy = result?.destroy;
    } catch {
      onState('hidden');
    }
  });
  return () => {
    cancelled = true;
    try {
      destroy?.();
    } catch {
      // 이미 정리된 배너면 넘어가요.
    }
  };
}

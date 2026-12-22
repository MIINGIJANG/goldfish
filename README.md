# 금붕어 (goldfish)

[![Docs](https://img.shields.io/badge/Docs-GitHub_Pages-1d1d1f?style=flat-square&logo=github&logoColor=white)](https://miingijang.github.io/goldfish/)
[![Tests](https://img.shields.io/github/actions/workflow/status/MIINGIJANG/goldfish/test.yml?style=flat-square&label=tests)](https://github.com/MIINGIJANG/goldfish/actions/workflows/test.yml)

금붕어는 기억력을 재서 동물로 알려주는 앱인토스 미니앱이에요. 잠깐 보이는 숫자를 기억해서 입력하면 되는데, 3자리에서 시작해 맞힐 때마다 한 자리씩 늘어나고 두 번 틀리면 끝나요. 마지막으로 맞힌 자릿수로 금붕어부터 침팬지 아유무까지 동물을 정해서 보여주고, 사람 평균과 비교한 막대와 결과 카드도 함께 보여줘요.

**자세한 내용은 [프로젝트 개요 문서](docs/overview.md)를 참고하세요.**

<img src="docs/assets/demo-iphone.webp" width="320">

## 최신 개발 기록 (2026-12-17)

앱 소스코드와 문서를 처음 공개하고, 코드를 올릴 때마다 돌아가는 자동 테스트를 추가했어요.

## 시작하기

> [!NOTE]
> `ait` 도구가 Node.js 24 이상을 요구해요. 진동, 공유 시트, 이미지 저장, 배너 광고는 토스앱 안에서만 동작하니 마지막 확인은 실기기에서 해주세요.

1. 의존성을 설치하세요:

```bash
npm install
```

2. 브라우저에서 확인하세요:

```bash
npm run dev
```

3. 업로드용 번들을 만드세요:

```bash
npm test
npm run build
```

`memory-animal.ait` 가 만들어지면 앱인토스 콘솔의 앱 출시 메뉴에 올리면 돼요. 콘솔 등록부터 검수까지의 순서는 [출시 절차](docs/overview.md#7-출시-절차)를 참고하세요.

## 문서

게임 규칙, 동물 기준, 사람 평균의 출처, 접근성, 파일 구조, 광고 설정은 [프로젝트 개요](docs/overview.md)에 정리돼 있어요.

## 버그 제보

문제를 발견하면 [GitHub 이슈](https://github.com/MIINGIJANG/goldfish/issues)로 알려주세요. 어떤 화면에서 무엇을 했는지와 사용한 기기를 함께 적어주시면 빨리 고칠 수 있어요.

## 데이터 수집, 사용, 보관

금붕어는 사용자의 정보를 모으지 않아요.

### 데이터를 쓰는 방식

맞힌 자릿수는 결과 화면을 그리는 동안에만 쓰고 어디에도 보내지 않아요. 로그인도, 권한 요청도, 서버도 없어요. 결과 카드 이미지는 사용자가 저장 버튼을 눌렀을 때만 기기의 사진첩에 저장돼요.

### 개인정보 보호

앱을 닫으면 기록은 남지 않아요. 외부로 나가는 통신은 배너 광고를 받아오는 것뿐이고, 광고는 결과 화면에 하나만 버튼과 떨어뜨려 놓았어요.

## 소개

잠깐 보이는 숫자를 기억해 자기 기억력을 동물로 확인하는 앱인토스 미니앱. Vite, React, TypeScript와 앱인토스 WebView SDK로 만들었어요.

- 문서: [프로젝트 개요](docs/overview.md)
- 개발: 장민기 (min030415y11@icloud.com)

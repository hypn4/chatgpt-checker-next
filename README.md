# ChatGPT Checker Next 한국어판

[ChatGPT Checker Next](https://github.com/zetaloop/chatgpt-checker-next)의 화면 문구, 툴팁, 상태 안내를 한국어로 번역해 배포하는 Tampermonkey 유저스크립트입니다. 원본 스크립트의 동작 로직은 그대로 유지하면서 ChatGPT와 Codex의 계정 상태, 남은 사용량, 편의 기능을 한국어 인터페이스로 제공합니다.

[한국어판 설치](https://github.com/hypn4/chatgpt-checker-next/raw/refs/heads/main/dist/chatgpt-checker-next.ko.user.js) | [원본 저장소](https://github.com/zetaloop/chatgpt-checker-next)

## 무엇을 할 수 있나요?

페이지 오른쪽의 원형 상태 아이콘에 마우스를 올리면 계정·서비스 상태와 남은 한도를 한눈에 확인하고, 모델 전환과 대화 편의 기능을 제어할 수 있습니다.

- **서비스·계정 상태 확인**: 작업 증명 난이도인 **PoW 난이도**와 위험도 단계(숫자 클릭 시 16진수·10진수 전환), 사용자 유형, 지역·결제 통화, 시간대·언어, 모델 메모리 용량을 표시합니다.
- **사용량·크레딧 조회**: 심층 리서치, 이미지 생성, 파일 업로드, 텍스트 파일 변환의 남은 횟수와 초기화 시간을 보여 줍니다. Codex·Work 일반 한도, ChatPass 한도, 코드 리뷰 및 추가 한도의 사용률·카운트다운과 보유 크레딧, 한도 초기화 기회 및 만료 시간도 함께 확인할 수 있습니다.
- **런타임 모델 전환**: 현재 대화에서 `Chat`, `Work`, `Dot` 모드와 모델, 추론 강도를 바꾸거나 원하는 모델 `slug`와 추론 강도를 직접 입력할 수 있습니다.
- **대화·입력 편의 기능**:
  - 오른쪽 위에 전체 대화 복사 버튼을 표시하고, 전체·개별 메시지 복사 시 `<Link>`·`<Cite>` 등 원본 태그 형식과 추론·도구 호출 내용을 선택적으로 포함합니다.
  - 긴 텍스트 붙여넣기 방식을 `텍스트 우선`(모델 입력 한도를 넘을 때만 첨부파일로 전환), `텍스트만`, `첨부파일만`, `기본 방식` 중에서 고를 수 있습니다.
  - 메시지 끝에 계정 시간대 기준의 시간과 응답·요청 모델 및 추론 강도를 표시하고, 추론 중에도 메시지 하단 액션 바를 미리 노출합니다.
  - 사이드바와 메뉴 항목을 가운데 클릭하거나 `Ctrl`+클릭해 새 탭으로 열 수 있습니다.
  - 분석 코드 블록 자동 접기, 도구 요청 자동 승인, 텍스트 선택 메뉴 숨기기, 화면에 표시되는 플랜 변경 기능을 지원합니다.

## 왜 별도의 한국어판으로 배포하나요?

원본 스크립트는 설정 항목, 도움말 툴팁, 모듈 주입 상태가 중국어로 작성되어 있어 한국어 사용자가 각 옵션의 의미와 상태를 바로 파악하기 어렵습니다.

원본 `chatgpt-checker-next.user.js`를 직접 수정해 번역하면 원본이 업데이트될 때마다 병합 충돌이 생기고 실행 로직이 의도치 않게 달라질 위험이 있습니다. 그래서 이 포크는 원본 파일을 읽기 전용으로 그대로 유지하고, JavaScript 구문 트리(AST)에서 문자열만 한국어 번역 사전으로 치환해 별도의 배포 파일을 생성합니다.

## 어떻게 설치하고 사용하나요?

브라우저에 Tampermonkey 확장 프로그램을 설치한 뒤 배포 스크립트 주소를 열면 바로 설치할 수 있습니다.

1. 브라우저에 [Tampermonkey](https://www.tampermonkey.net)를 설치합니다.
2. [chatgpt-checker-next.ko.user.js](https://github.com/hypn4/chatgpt-checker-next/raw/refs/heads/main/dist/chatgpt-checker-next.ko.user.js) 링크를 엽니다.
3. Tampermonkey 설치 화면에서 스크립트 설치를 확인합니다.
4. ChatGPT 또는 Codex 페이지를 열고 화면 오른쪽의 원형 버튼에 마우스를 올려 패널을 확인합니다.

설치된 스크립트의 `@downloadURL`과 `@updateURL`은 이 저장소의 배포 파일을 가리키므로, 이후 한국어판 업데이트도 자동으로 반영됩니다. 패널 하단 **기능** 영역의 설정을 바꾼 뒤에는 페이지를 새로고침해야 변경 사항이 적용됩니다.

## 사용할 때 어떤 점을 주의해야 하나요?

일부 표시 값과 편의 기능은 참고 지표이거나 클라이언트 화면에만 작용하므로 성격을 알고 사용하는 편이 안전합니다.

- **PoW 난이도**는 ChatGPT가 현재 접속 환경에 요구하는 작업 증명 난이도를 보여 줄 뿐이며, 응답 품질이나 서비스 제한 여부를 단독으로 판단하는 기준은 아닙니다.
- 런타임 모델이나 추론 강도를 지원되지 않는 임의의 값으로 바꾸면 보안 제한이 걸릴 수 있습니다.
- **플랜** 변경 기능은 화면에 표시되는 구독 등급만 바꾸며, 실제 구독 상태·사용 한도·모델 목록은 달라지지 않고 일부 기능이 오작동할 수 있습니다.
- **도구 요청 자동 승인**을 켜면 매번 확인하지 않고 도구 실행을 허용하므로 신뢰할 수 있는 작업에서만 활성화해야 합니다.

## 한국어 번역은 어떤 구조로 관리하나요?

원본 코드와 한국어 번역 자산을 분리해 관리하며, 배포용 유저스크립트는 빌드 스크립트로만 생성합니다.

```text
chatgpt-checker-next.user.js          원본 스크립트 (직접 수정하지 않음)
locales/
├── ko-KR.json                        한국어 번역 사전
├── glossary.ko.json                  고정 용어집
└── meta.json                         원본 버전·커밋 SHA·번역 revision
.localization/
├── scripts/                          추출·검증·빌드 스크립트
└── tests/                            단위 테스트
dist/
└── chatgpt-checker-next.ko.user.js   생성된 한국어 배포 스크립트
```

한국어판 버전은 `원본 버전.revision` 형식(예: `6.1.0.1`)을 따릅니다. 원본 버전이 올라가면 `revision`은 `0`부터 다시 시작하며, 같은 원본 버전에서 커밋이 추가되거나 한국어 번역을 수정하면 `revision`이 `1`씩 증가합니다. `chatgpt-checker-next.user.js`와 `dist/chatgpt-checker-next.ko.user.js`는 수동으로 편집하지 않습니다.

## 원본 업데이트는 어떻게 동기화하고 검증하나요?

GitHub Actions의 `Sync upstream` 워크플로가 정기적으로 원본 저장소의 새 커밋을 확인하여 이 포크에 `sync/upstream-<sha>` 브랜치와 PR을 생성합니다. 모든 push와 PR은 이 포크(`hypn4/chatgpt-checker-next`)에만 진행하며, 원본 저장소(`zetaloop/chatgpt-checker-next`)로는 절대 push하거나 PR을 열지 않습니다.

로컬에서 처음 작업할 때는 `upstream` 원격 저장소를 가져오기 전용으로 등록합니다.

```bash
git remote add upstream https://github.com/zetaloop/chatgpt-checker-next.git
git remote set-url --push upstream DISABLED
```

열린 동기화 PR을 가져오거나 최신 `upstream/main`을 병합한 뒤, 아래 순서로 번역 목록을 갱신합니다.

```bash
git fetch upstream main
gh pr checkout PR_NUMBER --repo hypn4/chatgpt-checker-next
bun install --cwd .localization --frozen-lockfile
bun run --cwd .localization sync
```

`sync`는 현재 원본에서 번역 대상 문구를 추출하면서 기존 번역은 보존하고, 더 이상 쓰이지 않는 미번역(`null`) 항목은 제거한 뒤 새 문구만 `null`로 추가합니다.

1. `bun run --cwd .localization check`로 누락된 활성 번역을 확인합니다.
2. `locales/ko-KR.json`에서 값이 `null`인 항목만 `locales/glossary.ko.json` 기준에 맞춰 자연스러운 한국어로 번역합니다. 변수 placeholder, URL, 제품명, 모델 이름·`slug`, 식별자, HTML 구조는 원문 그대로 유지합니다.
3. 번역을 수정했다면 `bump`를 한 번 실행한 뒤 배포 파일을 생성하고 검증합니다(새로 번역한 문구가 없다면 `bump`는 생략합니다).

```bash
bun run --cwd .localization bump
bun run --cwd .localization build
bun run --cwd .localization verify
```

`verify`는 단위 테스트, 활성 번역 누락 여부, placeholder 보존, 원본 버전 일치, JavaScript 구문 파싱, 생성된 배포 파일의 최신 여부를 모두 검사합니다. 검증과 GitHub `Localization CI`가 통과하면 원본 커밋 이력을 유지하도록 merge commit으로 `main`에 병합하고, 최신 PR에 포함된 이전 동기화 PR은 닫습니다.

원본 README가 변경되더라도 이 저장소의 한국어 `README.md`를 유지하며, 원본에서 삭제된 파일은 그대로 제거합니다. 그 밖의 코드 충돌이 발생하면 자동 동기화를 중단하고 수동으로 확인합니다.

## 원본 프로젝트와 라이선스는 무엇인가요?

이 저장소는 [zetaloop/chatgpt-checker-next](https://github.com/zetaloop/chatgpt-checker-next)(원조 프로젝트: [KoriIku/chatgpt-degrade-checker](https://github.com/KoriIku/chatgpt-degrade-checker))를 기반으로 하며, 원본과 동일하게 [AGPL-3.0](LICENSE) 라이선스를 따릅니다.

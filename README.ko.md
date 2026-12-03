# OmO for Antigravity CLI

[English](README.md) | **한국어** | [日本語](README.ja.md) | [简体中文](README.zh-cn.md)

공식 OmO/Senpi 워크플로를 Antigravity CLI용으로 포팅한 독립 커뮤니티 프로젝트입니다. 고정된 업스트림 카탈로그에는 28개 스킬과 7개 공식 서브에이전트가 정의되어 있습니다. 이 패키지는 여기에 7개 호스트 연동 스킬과 13개 Antigravity 헬퍼 프로필을 더해 총 35개 스킬과 20개 에이전트를 설치합니다. 프로젝트 규칙, 라이프사이클 훅, 4개의 MCP 서버도 함께 등록합니다. 로그인, 모델, 서브에이전트 실행 및 권한 관리는 Antigravity가 담당합니다.

## 설치

Bash, Node.js 22 이상, Antigravity CLI(1.5.21 및 1.5.22에서 검증)가 설치된 환경에서 이 저장소 체크아웃 루트에서 실행합니다:

```sh
bash scripts/install.sh
agy plugin list --json
agy agents
```

설치 스크립트는 배포 대상 파일만 임시 디렉터리에 스테이징하고 엄격 검증(`--strict`)을 거친 뒤 일반 `agy` 명령으로 설치합니다. Git 소켓이나 워크트리 메타데이터가 있는 체크아웃에서도 정상 동작합니다. 프로젝트에서 세션을 시작하려면 다음과 같이 실행합니다:

```sh
agy --agent omo-lead
```

리드 에이전트(`omo-lead`)는 현재 활성 모델을 상속합니다. 이 세션에서 **Orchestrator (Neon)**을 명시적으로 선택하려면 `agy --agent omo-lead --model gemini-pro-orchestrator-neon`으로 실행하세요. 테스트 계정에서 해당 백엔드 ID로 정상 턴 완료를 확인했습니다. 별도의 `gemini-4-neon-high` 항목은 **Gemini 4 Neon (High)**로 표시됩니다. 계정에서 사용할 수 있는 모델 목록은 `agy models`로 확인할 수 있습니다.

호스트의 슬래시 명령 선택기에서 `/omo:`를 입력해 스킬을 찾고, 후보를 선택한 뒤 Tab 키로 자동 완성하세요. 설치된 전체 목록은 `/skills`에서 확인할 수 있습니다. 이 패키지는 표준 `agy` 프롬프트 UI를 그대로 사용합니다.

### T3 Code

컴포저에서 **Antigravity** 프로바이더를 선택하고 모델을 고르세요. T3 Code는 자체 Antigravity 인스턴스 프로필을 사용하며, 스킬 선택기는 해당 프로필의 `config/plugins`를 스캔합니다. 따라서 설치된 `omo` 디렉터리가 그 경로에도 노출되어야 합니다. Linux에서는 해당 디렉터리만 활성화된 로컬 플러그인 경로로 심볼릭 링크해 두면 양쪽 설치 상태를 동기화할 수 있습니다.

Antigravity 대화에서 `$`를 입력해 스킬 선택기를 열고 `omo:eval-integrity` 또는 `omo:ultrawork`를 선택한 뒤 작업을 입력하세요. 설치 이전에 시작된 기존 세션이라면 다음 메시지를 보내기 전에 명령 팔레트에서 **Restart agent session**을 실행해야 합니다. 기본 T3 프로바이더에서는 모델과 권한 모드를 선택할 수 있으며, 커스텀 메인 에이전트 `omo-lead`를 명시적으로 지정하려면 위의 터미널 실행 명령을 사용하세요. [T3 컴포저 가이드](https://github.com/pingdotgg/t3code/blob/bc0f04da94f64b5e487c598761a43b4cf06b2ac9/docs/user/composer.md#commands-and-skills)

`/omo:coding-agent-sessions`는 `~/.gemini/antigravity-cli/`와 더불어 `~/.t3/userdata/providers/antigravity/*/antigravity-acp/` 아래의 T3 Code Antigravity ACP 세션 저장소도 자동으로 탐색합니다.

## 사용 방법

- **코딩.** `ulw: fix the failing configuration test, trace the loader, run the test and review the diff`처럼 입력합니다(의존성 그래프 기반 실행은 `mass-ulw` 또는 `mulw`). 훅이 영어·한국어의 단순 정보 질문이나 부정 표현은 걸러 내면서 ultrawork 워크플로를 불러오며, `~/.omo/omo.jsonc` 및 `.omo/omo.jsonc`의 설정(`keyword_detector`, `disabled_skills`, `enabled_skills`, `[native]`)을 따릅니다. 리드 에이전트는 탐색·구현·리뷰를 각기 다른 에이전트에 위임할 수 있습니다. 읽기 전용 에이전트는 `run_command`를 통해 파일 목록 조회와 검색을 수행합니다. 헤드리스(`-p`) 실행 시 권한 설정은 [명령 권한 및 샌드박스](docs/ko/upstream-agents.md#명령-권한)를 참고하세요. 위임된 모든 서브에이전트는 프로젝트 규칙과 훅 피드백을 상속합니다.
- **코드 탐색 및 진단.** `/omo:lsp Find the definition of the symbol used at this file and position`처럼 실행합니다. 네이티브 파일 편집(복수 편집 배열 `Edits`를 `MultiEdit`으로 검사하는 경우 포함) 후 훅은 `comment-checker` 및 언어 서버 진단 결과를 다음 모델 호출에 시스템 메시지로 전달합니다. LSP MCP 서버는 세션 동안 데몬을 유지해 실행 중인 언어 서버를 재사용하며, `PLUGIN_DATA` 경로가 긴 POSIX 환경에서는 공유 `/tmp` 폴백 소켓을 사용합니다. 또한 `.omo/lsp-client.json`과 `~/.gemini/config/lsp-client.json`(업스트림 `.codex` 및 `~/.omo` 폴백 포함)을 읽습니다. 언어별 최초 편집 시에는 해당 언어 서버 기동 시간이 소요됩니다. 자동 진단을 끄려면 `OMO_AGY_EDIT_DIAGNOSTICS=0`을 설정하세요. 이 경우에도 플러그인 MCP 서버를 통한 수동 진단과 탐색은 계속 사용할 수 있습니다. 헤드리스 `-p` 모드에서 `/omo:lsp`를 실행하려면 호출할 MCP 도구에 대한 허용 규칙(예: `mcp(omo_lsp/diagnostics)`)이 필요합니다.
- **지속 작업(Persistent work).** `/omo:ulw-plan`으로 계획을 작성하고 `/omo:ulw-execute` 또는 `/omo:ulw-loop`로 실행합니다. 워크스페이스 원장(ledger)에 작업 소유권, 상태 전이, 블로커, 검증 영수증이 기록되므로 이후 세션에서도 상태를 확인하고 이어서 실행할 수 있습니다. `ulw-execute`는 업스트림 `.omo/boulder.json` 작업과의 상호운용(`import-boulder`, `start --sync-boulder`)도 지원하며, `SessionStart`에서 미완료 실행과 Boulder 작업을 알려 줍니다.
- **팀 작업.** 담당자 이름을 지정해 협업하려면 `/omo:teammode`를 사용하세요. 실제 서브에이전트 실행은 Antigravity가 담당하며, 로컬 팀 로스터와 메시지로 리드 에이전트가 조율을 이어 갈 수 있습니다.
- **Git, GitHub, 세션, 브라우저 및 데이터.** `/omo:git`, `/omo:github`, `/omo:coding-agent-sessions`, `/omo:browser`, `/omo:data-scientist`를 사용하세요. 각 스킬은 필요한 도구와 인증 요구 사항을 스스로 안내합니다. GitHub 쓰기 작업은 사용자 승인이 필요하며, 개인 Chrome 인스턴스에 연결할 때도 승인이 필요할 수 있습니다.
- **설치 상태 점검.** `/omo:doctor`를 실행하면 설치된 플러그인, 엄격 검증 결과, 선택 워크플로에 필요한 외부 도구를 점검합니다. 추적 브랜치가 깨끗한 체크아웃을 업데이트하려면 `bash scripts/update.sh`를 실행하세요. 선택 환경 변수로 시작 시 읽기 전용 업데이트 알림(`OMO_AGY_UPDATE_CHECKOUT`)과 로컬 세션 카운터(`OMO_AGY_LOCAL_METRICS=1`, `omo.jsonc`의 `telemetry.enabled: false` 준수)를 켤 수 있습니다.

공식 역할 이름과 카테고리 요구 사항은 [업스트림 에이전트](docs/ko/upstream-agents.md)를, 전체 공유 스킬 및 LazyCodex 구성 요소별 지원 현황은 [호환성 및 검증 매트릭스](docs/ko/compatibility.md)를 참고하세요.

## LazyCodex 비교 대조표

[upstream.lock.json](upstream.lock.json)에 고정된 업스트림 LazyCodex(`packages/omo-codex`) 기준 기능 비교입니다:

| 영역 | LazyCodex (`omo-codex`) | OmO for Antigravity (`omo-antigravity`) | 구현 현황 / 비고 |
| --- | --- | --- | --- |
| **호스트 및 패키징** | Codex CLI 플러그인 (`lazycodex-ai` / `sisyphuslabs` 마켓플레이스) | Antigravity CLI (`agy`) 및 T3 Code Antigravity 프로바이더 플러그인 | 표준 `agy` 플러그인 설치·권한·UI 그대로 사용 |
| **스킬** | 29개 (공유 20 + 컴포넌트 9, `lcx-*` 포함) | **35개** (업스트림 28 + 호스트 7) | LazyCodex 29종 전량 대응(`lcx-*` → `doctor`, `report-bug`, `contribute-bug-fix`) + Senpi 6종 추가(`give-me-tips`, `hyperplan`, `mass-ulw`, `omo-relay`, `onboarding`, `visualize`) |
| **에이전트 및 라우팅** | 번들 역할 TOML 12개 + 관리형 `default.toml`, 역할별 모델·추론 강도·`fast` 티어 지정 | **프로필 20개** (Senpi 공식 7 + 헬퍼 13, `omo-lead` 포함) | 역할 커버리지는 더 넓으며 `agy` 티어(`inherit`, `flash`, `pro`)에 매핑; 정확한 모델/추론 강도 고정 및 Senpi 카테고리 게이트 미지원 |
| **MCP 서버** | 4개 번들 (`lsp`, `git_bash`, `context7`, `grep_app`) | **동일 4개 번들** (`lsp`, `git_bash`, `context7`, `grep_app`) | MCP roots 기반 경로 해석, 긴 데몬 경로용 POSIX `/tmp` 폴백 소켓, `.omo`/`.codex`/`~/.gemini` LSP 설정 폴백 추가 |
| **규칙 및 편집 피드백** | `SessionStart`, `UserPromptSubmit`, `PostToolUse` (규칙, `comment-checker`, LSP 진단) | `SessionStart` + `PostToolUse` → `PreInvocation` 큐 드레인 | 규칙 CLI, PID 재사용 안전 드레인 기반 중첩 `AGENTS.md` 전체 청크 전달, `comment-checker`(`MultiEdit` 포함), 편집 및 LSP rename·format 후 자동 진단 지원 |
| **Ultrawork 및 지속 실행** | `UserPromptSubmit` (`ultrawork`, `ulw-loop` steering) + `Stop` 지속 | `PreInvocation` 키워드 훅 + 유휴 시 1회 `Stop` 자동 지속 | Senpi `classify-input` 번들 + 한/영 질문·취소 필터링 및 `mass-ulw`/`mulw` 별칭 지원; 별도 `ulw-loop` steering 훅은 미제공 |
| **업스트림 상호운용** | `~/.omo/omo.jsonc`, `.omo`/`.codex` LSP 설정 | `~/.omo/omo.jsonc`·`.omo/omo.jsonc`, `.omo/boulder.json` (`import-boulder`, `--sync-boulder`), `~/.omo/dags`, `.omo`/`.codex` LSP 폴백 | `agy` CLI 세션과 함께 T3 Code Antigravity ACP 세션도 자동 탐색 |
| **호스트 한계 / 미구현** | `PostCompact` 리셋, `SubagentStop` 검증, `PreToolUse` 스폰/예산 가드, 스레드 제목 정리, 전역 설정 마이그레이션, 자동 업데이트 부트스트랩, PostHog 텔레메트리 | `agy` 미노출 또는 의도적 생략 | 실행 검증은 워크스페이스 원장 + 게이트 리뷰어로 대체; 업데이트는 `scripts/update.sh` / 선택 `OMO_AGY_UPDATE_CHECKOUT`, 지표는 로컬 선택(`OMO_AGY_LOCAL_METRICS=1`); 상주 Senpi Kibitzer·RPC 스케줄러 없음 |

## 데모 실행

```sh
agy -p '/omo:eval-integrity We claim 94% accuracy on unseen support tickets. We tested 20 prompt variants on the same 100 labeled tickets, chose the highest-scoring variant, and reported its score on those same tickets. Audit the claim briefly.'
```

기록된 감사 결과는 **Verdict: FAIL**로 시작하며, 고정된 프롬프트를 새로운 티켓 데이터셋에서 다시 평가할 것을 권고했습니다. [초기 단일 스킬 데모](https://github.com/jclee941/omo-antigravity/tree/ce373585f5dbc2ce7739a9351dd3ca9ab9d41845#try-the-demo)

## 체크아웃 검증

```sh
node scripts/check-upstream.mjs
node --test hooks/*.test.mjs scripts/*.test.mjs skills/{doctor,ulw-execute,mass-ulw}/scripts/*.test.mjs
bash scripts/smoke-test.sh
```

단위·통합 테스트 스위트는 Node.js로 실행됩니다(`clangd`를 설치하면 실제 LSP 진단 테스트까지 수행됩니다). 스모크 테스트는 모델 로그인 없이 임시 프로필에서 Bash, jq, Node, `agy`만으로 동작합니다. 로그인된 프로필에 설치한 뒤에는 `bash scripts/test-live.sh`(또는 `--direct`, 선택 환경 변수 `OMO_AGY_TEST_MODEL`)로 임시 워크스페이스에서 실제 파일 편집과 두 개의 지정 서브에이전트(`explore`, `omo-native-code-reviewer`) 호출을 검증할 수 있습니다. 모델 기반 동작은 호스트의 도구 권한 설정에도 영향을 받습니다.

## 출처 및 라이선스

[소스 잠금 파일](upstream.lock.json)은 `oh-my-openagent`의 각 공식 스킬 소스 트리를 고정합니다. `node scripts/check-upstream.mjs --checkout /path/to/oh-my-openagent`로 원본 Senpi 스킬 레지스트리와 비교하고, `node scripts/sync-agents.mjs /path/to/oh-my-openagent --check`로 생성된 에이전트 프로필의 일치 여부를 검증할 수 있습니다. LazyCodex는 재사용 가능한 런타임 구성 요소와 타 호스트 이식 레퍼런스를 제공합니다. 업스트림 라이선스와 고지 파일은 `licenses/` 및 개별 스킬 디렉터리에 보관되어 있습니다. 번들 실행 파일의 npm 배포 정보와 무결성 해시는 [런타임 출처](runtime/SOURCE.md)에서 확인할 수 있습니다.

이 커뮤니티 프로젝트는 OmO 메인테이너 및 Google과 무관한 독립 프로젝트입니다.

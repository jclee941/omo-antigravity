# Antigravity 에디션 지원 범위

[English](../compatibility.md) | **한국어** | [日本語](../ja/compatibility.md) | [简体中文](../zh-cn/compatibility.md)

버전 0.2.0은 [소스 잠금 파일](../../upstream.lock.json)에 고정된 리비전의 공식 네이티브 OmO/Senpi 에디션을 따릅니다. [스킬 어셈블리](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/plugin/scripts/sync-skills.mjs)와 [7개 역할 레지스트리](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/names.ts)가 기준선입니다. 호스트 연동 레퍼런스로는 [ffaca0e 기준 20개 공유 스킬](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/shared-skills/skills), [Codex 구성 요소 매니페스트](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/.codex-plugin/plugin.json), [스킬 어셈블리](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/scripts/sync-skills.mjs)도 함께 참고했습니다. 이 포팅은 [#15966](https://github.com/code-yeongyu/oh-my-openagent/issues/15966)에서 시작되었습니다. 대상 호스트는 Antigravity CLI이며, 도구 및 권한 체계의 최종 권한은 호스트에 있습니다.

## 스킬 카탈로그

아래 각 이름은 `/omo:<이름>`으로 설치됩니다. 모든 항목은 호스트 네이티브 도구를 사용하거나 패키지에 포함된 헬퍼를 호출합니다. 원본 업스트림 지침 중 6개(`frontend`, `refactor`, `remove-ai-slops`, `ulw-execute`, `ulw-research`, `visual-qa`)는 `agy` 1.5.21의 24,000바이트 로더 제한을 초과했으므로, 이 에디션에서는 진입점(`SKILL.md`)을 간결하게 유지하고 상세 자료를 별도 참조 파일로 분리해 배포합니다.

| 영역 | 스킬 | 실행 표면 |
| --- | --- | --- |
| 로컬 엔지니어링 | `ast-grep`, `debugging`, `git`, `init-deep`, `programming`, `refactor`, `remove-ai-slops` | 워크스페이스 도구, Git, 실제 디버거 또는 AST CLI, 서브에이전트 및 번들 레퍼런스 |
| 연동 도구 및 데이터 | `github`, `lsp-setup`, `coding-agent-sessions`, `data-scientist` | 번들 Bun 클라이언트, LSP 데몬, 설치된 언어 서버, 로컬 `agy` 및 T3 Code ACP 세션 저장소, 데이터 엔진 |
| 웹 및 디자인 | `browser`, `ultimate-browsing`, `frontend`, `visual-qa` | Antigravity 브라우저 또는 작업 전용 브라우저, 공개 콘텐츠, 디자인 소스, 실제 스크린샷 및 캡처 헬퍼 |
| 평가 및 검증 | `eval-integrity`, `review-work` | 독립 평가 감사 및 코드/QA 독립 리뷰 |
| 계획 및 실행 | `ulw-plan`, `ulw-execute`, `ulw-research` | 계획 스캐폴딩, 워크스페이스 체크포인트 및 증빙, 출처 스냅샷, 리포트 도구 및 위임 |
| 네이티브 Senpi 워크플로 (`agy` 도구 연동) | `give-me-tips`, `hyperplan`, `mass-ulw`, `omo-relay`, `onboarding`, `visualize` | 설치 힌트, 숙의형 계획 수립, 체크포인트 기반 의존성 그래프, 가용한 세션/디바이스 탐색, 설정 분석 및 로컬 시각화 출력 |
| 네이티브 워크플로 및 호스트 확장 | `ultrawork`, `ulw-loop`, `teammode`, `lsp`, `rules`, `comment-checker` | 네이티브 키워드/슬래시 진입, 지속 실행, 팀 상태 관리, 언어 지능, 프로젝트 규칙 매칭 및 편집 피드백 |
| 유지보수 | `doctor`, `report-bug`, `contribute-bug-fix` | `lcx-doctor`, `lcx-report-bug`, `lcx-contribute-bug-fix`의 포팅 버전. 로컬 검증과 재현 후 실제 소유 주체로 결함을 라우팅 |

네이티브 브라우저 및 공개 출처 스킬은 사용자가 접근 권한을 가진 콘텐츠를 다룹니다. 일부 실제 워크플로는 Chrome, 브라우저 러너, Bun, Python 모듈, 디버거, 언어 서버 또는 인증된 서비스가 필요하며, 플러그인 설치만으로 이러한 선행 조건이 갖춰지지는 않습니다.

## 런타임 및 라이프사이클

| 연동 영역 | Antigravity 구현 | 경계 및 제약 |
| --- | --- | --- |
| 호스트 부트스트랩 및 업데이트 | 표준 `agy` 검증, 설치, 활성화/비활성화 및 제거 절차를 따릅니다. 소스 업데이터는 추적 브랜치를 fast-forward한 뒤 설치 스크립트를 실행하고 설치된 버전을 검증합니다. | 업데이트는 사용자가 직접 실행합니다. `OMO_AGY_UPDATE_CHECKOUT`을 설정하면 소스별 쿨다운이 적용된 읽기 전용 `SessionStart` 업데이트 알림이 활성화됩니다. 전역 Codex 설정, 실행 파일 또는 모델 프로필은 프로비저닝하지 않습니다. |
| 역할 및 라우팅 | [7개의 공식 Senpi 프로필](upstream-agents.md)과 헬퍼 프로필(`omo-lead`, `omo-explorer`, `omo-librarian`, `omo-planner`, `omo-metis`, `omo-momus`, `omo-worker-low`, `omo-worker`, `omo-worker-high`, `omo-qa`, `omo-reviewer`, `omo-fidelity`, `omo-gate`)을 제공합니다. 각 에이전트 정의는 고유한 도구 접근 권한과 모델 티어를 지정합니다. `agy`에는 네이티브 목록/검색 도구가 없으므로 읽기 전용 에이전트는 `run_command`(`ls`, `find`, `rg`, `grep`)로 파일을 조회·검색합니다. 모든 서브에이전트 프로필은 커스터마이징을 상속하며 사용자 MCP 서버는 상속하지 않습니다. | 헤드리스 실행에서 셸 접근은 `agy`가 [명령 권한 및 샌드박스](upstream-agents.md#명령-권한)로 통제합니다. 커스터마이징 상속 시 서브에이전트의 첫 모델 호출에 약 2,700 입력 토큰이 추가됩니다. Antigravity는 로그인된 계정을 기준으로 `inherit`, `flash`, `pro`를 해석하며 백엔드 ID와 동시성 한도는 달라질 수 있습니다. |
| Ultrawork 및 스티어링 | 네이티브 슬래시 스킬과 `PreInvocation` 키워드 훅으로 동작하며 현재 턴의 최근 트랜스크립트를 확인해 중복 주입을 막습니다. 워크플로 본문은 설치된 스킬에서 읽어 옵니다. `mass-ulw` / `mulw` 별칭을 지원하며, 발동 전에 `~/.omo/omo.jsonc`(`omo.json`) 및 `.omo/omo.jsonc`(`omo.json`)의 `keyword_detector`, `disabled_skills`, `enabled_skills`, `[native]` 설정을 읽습니다. | 번들된 네이티브 키워드 분류기는 인용·부정·전달 문구를 마스킹합니다. 호스트 어댑터는 슬래시 확장을 처리하고 영어 및 한국어의 일반적인 정보성 질문·부정 문구를 억제합니다. |
| 규칙 및 편집 피드백 | 네이티브 AGENTS 규칙과 업스트림 OmO 규칙 매처를 결합합니다. `SessionStart`가 정적 프로젝트 지침을 공급하고, 파일 읽기 및 성공적인 쓰기 시 대화 ID별로 일치 규칙을 큐에 적재합니다. `PreInvocation`은 대기 중인 피드백을 시스템 메시지로 모델에 전달합니다. 훅은 호스트와 매처가 놓치는 항목도 보완합니다: `.omo/rules` 및 `.claude/rules`의 프런트매터 없는 규칙 파일, 루트 `.cursorrules`, 프로젝트에 `AGENTS.md`나 `GEMINI.md`가 없을 때의 루트 `CLAUDE.md`, 그리고 하위 디렉터리 파일을 읽거나 편집할 때 해당 경로의 하위 `AGENTS.md`. | `agy`의 `PostToolUse`는 빈 결과만 허용하므로 피드백은 다음 모델 호출에 전달됩니다. 서브에이전트도 커스터마이징을 상속하므로 동일한 피드백을 받습니다. `agy`에는 세션 종료 이벤트가 없어 30일간 유휴 상태인 규칙·피드백 상태는 세션 시작 시 정리됩니다. Codex의 `PostCompact` 이벤트는 제공되지 않습니다. |
| 주석 검사기 및 진단 | 네이티브 편집(다중 편집 배열 `Edits`를 `MultiEdit`으로 전달하는 경우 포함)은 기본적으로 `comment-checker check`를 호출하고 언어 서버 진단을 요청합니다. 검사기 종료 코드 2의 피드백과 언어 서버 진단 결과는 모두 다음 모델 호출에 시스템 메시지로 전달됩니다. LSP MCP 서버는 세션 동안 데몬을 유지하므로 이후 편집은 실행 중인 언어 서버를 재사용합니다. `omo_lsp`를 통한 rename 또는 format도 변경된 파일 최대 5개에 대해 동일한 규칙 및 진단 피드백을 제공합니다. | 언어별 첫 편집 시에는 해당 언어 서버 기동 비용이 발생합니다. `agy`는 1.5.22부터 도구 실행 결과를 훅에 전달하며, 이전 버전에서는 rename/format 인자로 전달된 단일 파일만 검사합니다. `comment-checker`와 언어 서버는 외부 의존성입니다. `OMO_AGY_EDIT_DIAGNOSTICS=0`으로 자동 진단을 끌 수 있으며, 수동 MCP 진단은 계속 사용할 수 있습니다. |
| MCP | 플러그인은 `omo_lsp`, `omo_git_bash`, `omo_context7`, `omo_grep_app`을 선언하며 런타임 파일과 라이선스를 함께 배포합니다. LSP 프로젝트 설정은 `.omo/lsp-client.json`(워크스페이스 내부에 머무는 경우 `.codex/lsp-client.json` 폴백), 사용자 설정은 `~/.gemini/config/lsp-client.json`(`~/.omo/lsp-client.json` 및 `~/.codex/lsp-client.json` 폴백)을 사용합니다. `agy`가 플러그인 디렉터리에서 MCP 서버를 시작하므로 LSP 서버는 `agy`에 MCP 루트를 질의해 워크스페이스 루트 기준으로 경로와 프로젝트 설정을 해석합니다. 데몬 디렉터리 경로가 긴 POSIX 호스트에서는 LSP 클라이언트와 데몬이 살아 있는 소유자의 소켓을 재사용하거나 실행별 `TMPDIR` 대신 `/tmp` 아래에 폴백 소켓을 배치합니다. | Git Bash 명령 실행은 네이티브 Windows 전용 기능입니다. 원격 MCP는 네트워크 및 서비스 가용성이 필요합니다. `agy`가 MCP 권한 정책을 강제하므로 헤드리스 `-p` 실행에서는 호출하는 MCP 도구마다 허용 규칙(예: `mcp(omo_lsp/diagnostics)`)이 필요합니다. |
| 팀, 증빙 및 이어 실행 | 실제 자식 세션과 메시지는 Antigravity가 관리합니다. 워크스페이스 로컬 저널에는 계획 다이제스트, 작업 전이, 영수증이 보존됩니다. `ulw-execute`는 미완료 업스트림 `.omo/boulder.json` 작업을 가져오거나(`import-boulder`) 실행 결과를 역미러링(`--sync-boulder`)할 수 있으며, 락 기반 직렬 원자적 쓰기로 손상되거나 충돌하는 바인딩을 거부합니다. `SessionStart`는 미완료 Boulder 작업도 안내합니다. 팀 헬퍼는 역할 배정과 세션 바인딩을 관리합니다. 명시적으로 지정한 `/omo:ulw-loop <run-id>` 또는 `/omo:ulw-execute <run-id>`에 실행 가능한 작업이 남아 있으면 유휴 시 `Stop` 이어 실행을 1회 트리거할 수 있습니다. 시작 시 미완료 실행도 보고합니다. | 취소된 턴과 차단된 실행은 중단됩니다. 프로세스 종료 후 복구하려면 활성 세션이 필요합니다. 실행자 검증은 에이전트 게이트와 증빙 원장이 담당하며, `agy`는 Codex의 `SubagentStop` 훅을 노출하지 않습니다. |
| 목표, 예산, 스레드 제목 및 텔레메트리 | 목표(goal)는 영속 계획으로 표현됩니다. 모델 예산과 대화 제목은 `agy`가 관리합니다. `OMO_AGY_LOCAL_METRICS=1`은 업스트림 `omo.jsonc`에서 비활성화(`telemetry.enabled: false`)되지 않은 경우 `PLUGIN_DATA`에 로컬 세션 날짜/모델 항목을 기록합니다. | Codex의 목표 예산 인터셉션이나 스레드 제목 API는 없으며, 업스트림 분석 서비스로 전송하지도 않습니다. |
| 입력 자동 완성 | 배포된 스킬 이름은 `agy`의 네이티브 슬래시 명령 메뉴에 포함됩니다. | 별도 터미널 클라이언트나 일반 다음 프롬프트 고스트 텍스트는 설치하지 않습니다. |

Google은 사용 가능한 [플러그인 구성 요소](https://antigravity.google/docs/build-plugins), [훅 이벤트](https://antigravity.google/docs/hooks), [서브에이전트 기능](https://antigravity.google/docs/subagents), [권한 검사](https://antigravity.google/docs/cli-permissions)를 문서화하고 있습니다. 기능 매핑이 Codex 설정, 에이전트 TOML 또는 대화 데이터베이스와의 바이너리 호환성을 의미하지는 않습니다.

## 검증 완료 항목

- **탐색(Discovery):** 엄격 패키지 검증, 로그인 없는 클린 프로필 설치, 활성 플러그인 인벤토리, 메인 에이전트 탐색, 로그인 상태 `/skills` 열거 확인. 패키지는 35개 스킬, 20개 에이전트, 2개 훅 그룹, 4개 MCP 서버, 1개 네이티브 규칙을 노출합니다.
- **에이전트 실행:** `omo-lead`가 `omo-explorer`를 호출하고 임시 파일의 캐시 개수를 8에서 17로 수정한 뒤 `omo-reviewer`를 호출하여 파일 내용과 양쪽 위임을 확인했습니다. 현재 `scripts/test-live.sh` 픽스처는 `explore`와 `omo-native-code-reviewer` 및 격리된 `review-token.txt` 핸드오프를 검증합니다(`--direct` 모드는 서브에이전트 호출 0회를 검증).
- **전체 역할 등록:** 리드 에이전트가 여러 소규모 실행에 걸쳐 12개 `agy` 헬퍼 서브에이전트 타입을 모두 실제 기동했고, 각 자식 트랜스크립트에서 네이티브 파일 읽기와 기대 식별자를 확인했습니다. 리드 모델을 `gemini-pro-orchestrator-neon`으로 명시 지정한 실행에서도 explorer와 reviewer 모두 결과를 반환했습니다. 이는 디스패치, 도구 접근, 결과 반환을 검증한 것이며 전문 역할이 수행할 수 있는 모든 과제를 보장하지는 않습니다.
- **MCP 라우팅:** 로그인된 `agy` 세션에서 Linux Git Bash 진단은 플랫폼 상태를 반환했고, Context7은 공식 React 문서 ID를 해석했으며, grep.app은 공개 소스 질의에 정상 빈 결과를 반환했습니다. 네이티브 Windows 셸 실행은 미검증 상태입니다.
- **언어 도구:** 실제 `agy` 턴에서 C 소스에 대해 `omo_lsp/diagnostics`를 호출해 1:24 위치의 `missing_ledger` 미선언 식별자 오류를 `clang`으로부터 수신했습니다. 셸 명령 실행은 필요하지 않았습니다.
- **워크플로 상태:** 독립 프로세스들로 동시 작업 전이, 차단된 완료 시도, 재시도, 복원, 손상된 이력, 변경된 계획, 팀 로스터 바인딩, 출처 인용 검증을 수행했습니다.
- **업스트림 상호운용 및 런타임 회귀 테스트:** `scripts/upstream-integration.test.mjs` 및 훅/워크플로 스위트에서 `omo.jsonc` 파싱 및 `[native]` 우선순위, `.omo/boulder.json` 가져오기/`--sync-boulder`/락 직렬화/손상·충돌 바인딩 거부, `TMPDIR` 변경 시 POSIX `/tmp` LSP 소켓 폴백, `.codex` 심볼릭 링크 탈출 방어, `MultiEdit` 주석 검사, `verify-lsp` 데몬 디렉터리 우선순위, T3 Code Antigravity ACP 세션 탐색을 검증했습니다.
- **스킬 헬퍼:** 문자열·주석이 함께 있는 호출에 대한 AST 미리보기/적용, 디버거 중단점, Git 이력, 공개 읽기 전용 GitHub 요청, 로컬 세션 검색, DuckDB 및 Polars 집계, Chromium 상호작용과 두 해상도의 라이트/다크 캡처 증빙을 실행했습니다.
- **설치 및 라이프사이클:** `doctor`가 정상·비활성·불일치 설치를 구분했습니다. 임시 Git 원격 저장소로 fast-forward 업데이트, dirty 체크아웃 거부, 분기(divergence) 거부를 검증했습니다. 훅 테스트는 일반 프롬프트, 영어·한국어 단순 언급 마스킹, 읽기 후 스코프 규칙 전달, 대화 간 격리, 이어 실행 가드, 옵트인 로컬 메트릭을 확인했습니다.
- **검증 한계:** 대표 실행은 테스트된 경로에 대한 증빙입니다. 카탈로그 탐색과 런타임 검증은 서로 다른 속성을 확인하며, 모든 언어 서버·브라우저 로그인·계정 유형·OS·원격 쓰기·장시간 프로덕션 리서치/릴리스 워크플로 전체를 실행한 것은 아닙니다.

## Senpi 엔진 경계

기본 스킬 카탈로그는 업스트림의 여러 표면 중 하나일 뿐입니다. 어떤 기능을 설명하는 스킬이 있다고 해서 업스트림 계정, 디바이스 또는 서비스에 대한 접근 권한이 자동으로 부여되지는 않습니다.

- **워크플로 및 팀.** `mass-ulw` 스킬에는 업스트림 DAG 컴파일러와 로컬 체크포인트·의존성·재시도 처리를 위한 `agy` 측 드라이버가 포함되어 있습니다. `agy`의 위임과 증빙 기록은 명시적으로 이루어집니다. Senpi의 상시 실행 스케줄러, RPC 워커, 프로세스 복구는 별도의 네이티브 서비스입니다. [업스트림 DAG](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/src/components/task/dag-tool.ts)
- **메모리 및 모델 라우팅.** Senpi의 Kibitzer는 자체 모델, 이벤트 배선, git 기반 메모리 저장소를 갖춘 상주 메모리 자식 프로세스입니다. `agy`는 해당 구성 요소나 Senpi 프로바이더 레지스트리를 제공하지 않습니다. 이 플러그인은 계정 자격 증명을 가져오거나 숨겨진 메모리 모델을 실행하지 않습니다. 호스트 모델 티어는 정확한 업스트림 프로바이더 게이트를 충족하지 못합니다. [Kibitzer](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/src/components/memory/kibitzer) · [모델 게이트](upstream-agents.md)
- **디바이스 릴레이 및 컴퓨터 사용.** `omo-relay` 스킬은 네이티브 SDK 계약과 로컬 트랜스크립트 경로를 포함합니다. 실제 디바이스 제어 또는 계정·세션 간 전송에는 인가된 연결 호스트와 라이브 서비스가 필요하며, 로컬 픽스처가 원격 연결성을 입증하지는 않습니다. [릴레이 소스](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/omo-relay)
- **조건부 X 검색.** 공식 Senpi는 이를 기본 28개 레지스트리 외부에서 조건부 스테이징하며 자격 증명 기반 도구에 바인딩합니다. 이 `agy` 플러그인에는 X 자격 증명 연동이 포함되어 있지 않습니다. [조건부 스테이징](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/plugin/scripts/stage-x-search-skill.mjs)

# Antigravity의 OmO Native 에이전트

[English](../upstream-agents.md) | **한국어** | [日本語](../ja/upstream-agents.md) | [简体中文](../zh-cn/upstream-agents.md)

Senpi 작업 레지스트리는 4개의 큐레이션된 읽기 전용 정의와 3개의 검증 정의로부터 7개의 공식 서브에이전트를 구성합니다. Antigravity는 각 공식 이름마다 하나의 마크다운 프로필을 로드합니다. 고정된 레지스트리, 정의, 리졸버가 이 매핑의 원천입니다. [이름 목록](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/names.ts) · [레지스트리 어셈블리](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/index.ts)

| 공식 이름 | AgY 티어 | 역할 및 관찰 가능한 출력 |
| --- | --- | --- |
| `explore` | flash | 로컬 파일과 호출처를 검색하여 구조화된 파일 목록, 답변, 다음 단계를 반환합니다. |
| `librarian` | flash | 1차 공식 문서와 버전별 소스 퍼머링크를 찾아 근거와 한계를 반환합니다. |
| `plan-consultant` | pro | 명시적으로 요청된 계획의 의도와 빈틈을 분석하고 플래너 지침과 실행 가능한 QA 기준을 반환합니다. |
| `plan-reviewer` | pro | 저장된 계획 문서를 읽고 참조 경로, 시작 가능성, QA 기준, 의도된 결과를 검증해 `OKAY` 또는 `REJECT`를 반환합니다. |
| `omo-native-code-reviewer` | pro | diff, 테스트, 증빙을 점검하고 코드 리뷰, 권고 사항, 블로커를 작성합니다. |
| `omo-native-qa-executor` | pro | 실제 표면을 직접 실행해 수동 QA 매트릭스와 증빙 참조를 작성합니다. |
| `omo-native-gate-reviewer` | pro | 구현·리뷰·QA 산출물을 사용자 목표와 대조해 재검토하고 최종 게이트 판정을 작성합니다. |

4개의 큐레이션 프로필은 `read_file`로 파일을 읽고 `run_command`(`ls`, `find`, `rg`, `grep`)로 파일을 나열·검색합니다. `librarian`은 호스트 웹 검색(`search_web`)도 사용할 수 있습니다. Senpi의 전용 큐레이션 셸 및 프로바이더별 검색 브로커는 이 프로필들에서 사용할 수 없습니다. 3개의 검증 프로필은 명령을 실행하고 증빙 파일을 작성할 수 있습니다. 도구 및 명령 권한은 `agy`가 집행하며, 리포트 전용 쓰기 범위는 역할 지침으로 제한됩니다. 워크스페이스 증빙 디렉터리는 리드 에이전트가 제공하며, 리드가 가진 호스트 도구와 기능으로 위임 에이전트에 추가 근거를 전달할 수 있습니다.

원본 리졸버는 구 명칭인 `omo-senpi-code-reviewer`, `omo-senpi-qa-executor`, `omo-senpi-gate-reviewer`도 인식하지만, Antigravity 호출자는 대응하는 `omo-native-*` 이름을 사용합니다. [업스트림 별칭 리졸버](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/legacy-agent-names.ts)

### 명령 권한

`agy` 1.5.22에서는 헤드리스 모드(`agy -p`)에서 대화형 승인이 필요한 명령이 거부됩니다. 예를 들어 ripgrep이 필요한 프로필이라면 `settings.json`에 `"permissions": {"allow": ["command(rg)"]}`를 허용할 수 있습니다. 이 규칙은 명령 접두사와 일치합니다. 셸 접근 권한을 가진 읽기 전용 에이전트는 역할 지침에 따라 수행 범위를 제한합니다.

터미널 제한을 명시적으로 요청하려면 `--sandbox`를 전달하세요(예: `agy --sandbox --mode accept-edits -p "…"`). 명령 승인은 allow 규칙으로 제어합니다.

### 카테고리 및 모델 게이트

Senpi 카테고리는 실행자를 선택하고 도메인 지침을 덧붙입니다. 카테고리와 지정 서브에이전트는 서로 다른 해석 규칙을 따릅니다. 모든 내장 카테고리는 허용된 프로바이더/모델 폴백이 사용 가능한지 확인하며, 그중 4개는 명시적 모델 게이트를 추가로 요구합니다. 아래 표의 이름은 업스트림 계약을 식별하며, `agy` 호스트 모델 선택기는 자체 티어를 노출합니다. [카테고리 어셈블리 및 가용성](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/builtins.ts) · [고정된 정확한 게이트 목록](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/resolve-category.test.ts)

| Senpi 카테고리 | 업스트림 가용 조건 |
| --- | --- |
| `architect` | 허용된 프로바이더가 `claude-fable-5-2` 또는 `claude-fable-5-1`을 제공합니다. |
| `ultrabrain`, `deep-high` | 허용된 프로바이더가 정확한 모델 `gpt-6.2-astra`를 제공합니다. |
| `deep-low` | 허용된 프로바이더가 정확한 모델 `gpt-6.2-sol`을 제공합니다. |
| `visual-engineering`, `artistry`, `writing`, `quick`, `unspecified-low`, `unspecified-high` | 허용된 프로바이더가 최소 하나의 폴백 단계를 제공합니다. 추가 정확 모델 게이트는 없습니다. |

명시적 업스트림 카테고리 오버라이드는 업스트림 리졸버의 동작을 변경합니다. 이 플러그인은 Senpi 프로바이더 설정이나 자격 증명을 읽지 않습니다. `pro` 같은 `agy` 티어로는 업스트림 모델 게이트 충족을 보증할 수 없습니다. 정확한 카테고리가 필요한 요청이라면 누락된 라우팅 기능을 보고해야 합니다. 일반적인 구현 요청에서는 리드가 작업 범위에 따라 `agy` 워커를 배정하고 실행자로 지정할 수 있습니다.

### AgY 헬퍼

메인 에이전트는 `omo-lead`입니다. 기존 워크플로를 위해 `omo-explorer`, `omo-librarian`, `omo-planner`, `omo-metis`, `omo-momus`, `omo-reviewer`, `omo-qa`, `omo-gate`, `omo-fidelity`, `omo-worker-low`, `omo-worker`, `omo-worker-high`도 계속 제공됩니다. 모든 서브에이전트 프로필은 커스터마이징을 상속하므로 파일을 읽는 에이전트에 프로젝트 규칙이 전달되고, 파일을 편집하는 에이전트에 주석 검사기 피드백과 언어 서버 진단이 전달됩니다. 어떤 서브에이전트도 사용자 MCP 서버는 상속하지 않습니다. 각 프로필에 문서화된 좁은 권한과 호스트별 티어는 그대로 유지됩니다. 예를 들어 호환용 리뷰어(`omo-reviewer`)는 읽기 전용 소견만 반환하는 반면, 네이티브 코드 리뷰어(`omo-native-code-reviewer`)는 리포트 파일 작성도 수행합니다.

### 생성 프로필 재현

이 체크아웃에서 고정된 커밋이 포함된 로컬 업스트림 클론을 지정해 생성기를 실행합니다:

```sh
node scripts/sync-agents.mjs /path/to/oh-my-openagent --check
agy plugin validate --strict --json .
```

`--check`를 생략하면 생성기가 7개의 공식 프로필을 갱신합니다. 고정된 SHA의 Git 객체를 직접 읽어 업스트림 프롬프트, 증빙 경로 및 도구 이름(`plan-consultant`의 `omo_lsp` 연산 포함)을 `agy` 형식으로 변환합니다. 헬퍼 프로필은 이 프로젝트에서 직접 관리합니다.

# LinkUp 실시간 채팅 Deep Interview 컨텍스트

- 생성 시각(UTC): 2026-07-23T02:50:53Z
- 유형: greenfield
- 기준 문서: `AGENTS.md`
- Prompt-safe initial-context summary: recorded

## Task statement

NestJS, React, PostgreSQL, Socket.IO 기반 인증형 실시간 그룹 채팅 프로젝트의
구현 전 요구사항을 심층 인터뷰로 보완한다. 이 모드에서는 구현하지 않고,
실행 가능한 명세로 결정사항을 구체화한다.

## Desired outcome

Socket.IO의 인증, Namespace/Room, ACK, 멱등 전송, 연결 복구, DB 재동기화,
presence와 Gateway 테스트를 실제 코드와 자동화 테스트 및 README로 학습하고
설명할 수 있는 프로젝트 명세를 만든다.

## Stated solution

- 모노레포: `backend/`, `frontend/`, 선택적 `shared/`
- Backend: NestJS, TypeORM, PostgreSQL, JWT, Socket.IO, Jest
- Frontend: React, Vite, TanStack Query, React Router, socket.io-client
- `/chat` Namespace와 `chat-room:{roomId}` Room
- JWT handshake 인증, ACK 오류 계약, 메시지 멱등성
- Connection State Recovery 및 DB 기반 `message:sync`
- 단순 검증 UI와 Unit/Socket E2E 테스트, Mermaid 기반 README

## Probable intent hypothesis

포트폴리오 또는 면접에서 Socket.IO의 전달 특성과 장애 복구를 단순 암기가
아니라 작동하는 코드와 실패 시나리오로 설명하려는 학습 목적이다.

## Known facts / evidence

- 저장소는 현재 Git 메타데이터와 새로 작성된 `AGENTS.md`만 존재한다.
- 기존 구현, 패키지 manifest, README, ADR, 계획 문서는 없다.
- 구현은 사용자의 후속 명시 요청 전까지 시작하지 않는다.
- 서버 메시지 ID가 정렬과 증분 동기화의 기준이다.
- `(senderId, clientMessageId)` 및 `(roomId, userId)` DB unique 제약이 필수다.
- DB commit 이후에만 `message:created`를 broadcast한다.

## Constraints

- 최신 안정 버전 중 상호 호환되는 패키지 사용
- TypeScript strict, `any` 최소화
- Gateway에 비즈니스 로직 집중 금지
- 환경변수로 secret과 DB 접속정보 관리
- 각 구현 단계마다 typecheck, lint, 관련 테스트 수행
- Recovery에만 의존하지 않고 DB 재동기화 경로 유지
- deep-interview 종료 전 직접 구현 금지

## Unknowns / open questions

- 프로젝트의 최우선 학습/완성 목표와 허용되는 제품화 수준
- v1에서 명시적으로 제외할 기능과 인프라
- 단일 인스턴스 학습용과 수평 확장 대비 중 어느 수준을 구현할지
- 메시지/방/닉네임 제한, 회원가입 정책, JWT 수명 정책
- 방 생성자의 자동 가입 여부와 방 소유권/삭제 정책
- 퇴장 후 과거 메시지 접근 및 재가입 의미
- sync pagination 및 대량 누락 처리 정책
- presence의 Room별 의미, 새 입장자에게 현재 online snapshot 제공 방식
- 클라이언트 상태 보관/새로고침 정책
- Docker 기반 E2E의 CI 범위와 목표 플랫폼

## Decision-boundary unknowns

- 에이전트가 라이브러리/폴더 구조/세부 제한값을 자율 결정할 수 있는 범위
- 인터뷰 후 계획 단계를 거칠지 바로 durable goal 실행으로 넘길지
- 범위/일정 충돌 시 학습 투명성, 테스트 완전성, UI 완성도 중 우선순위

## Likely codebase touchpoints

향후 `backend/`, `frontend/`, `shared/`, `docker-compose.yml`, 환경변수 예시,
migration, 테스트 설정, `README.md`가 생성될 예정이다.

## Docs / terminology ledger

- 검사함: 루트 `AGENTS.md`
- 없음: `README*`, `docs/`, `CONTEXT*`, 기존 `.omx/context`, `.omx/specs`
- 현재 충돌 없음
- `Connection State Recovery`는 영속 전달 보장이 아닌 단기 복구 최적화로 정의
- `중복 방지`는 exactly-once delivery가 아니라 DB-backed idempotency로 정의

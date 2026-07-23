# LinkUp 프로젝트 에이전트 지침

## 1. 역할과 목표

이 저장소의 프로젝트명은 **LinkUp**이며, 원격 저장소는
`https://github.com/Yeom-YoungIn/linkup-chat`이다.

이 프로젝트는 NestJS, React, PostgreSQL, Socket.IO를 사용해 인증 기반
실시간 그룹 채팅을 구현한다. 단순한 채팅 UI 완성이 아니라 다음 개념을
실제 코드, 테스트, 문서로 학습하고 설명할 수 있게 만드는 것이 핵심 목표다.

- 실시간 양방향 이벤트 통신
- JWT 기반 Socket 연결 인증
- Namespace와 Room
- 연결 및 연결 해제 처리
- 자동 재연결과 Connection State Recovery
- ACK 기반 요청 결과 확인
- 이벤트 및 메시지 중복 처리
- DB 저장과 이벤트 전송 순서
- 연결 중 유실된 메시지의 DB 기반 재동기화
- NestJS Socket.IO Gateway 테스트

## 2. 최우선 작업 원칙

- 사용자가 구현을 명시적으로 요청하기 전에는 소스 구현을 시작하지 않는다.
- 구현 요청을 받은 뒤에는 아래의 단계 순서를 지킨다. 선행 단계가 검증되지
  않은 상태에서 후속 단계의 대규모 구현을 진행하지 않는다.
- 각 단계는 코드 작성, 컴파일, 린트, 관련 테스트, 오류 수정, 변경 요약까지
  완료해야 끝난 것으로 간주한다.
- 요구사항이 명확하면 안전하고 되돌릴 수 있는 작업은 자율적으로 진행한다.
- 파괴적 변경, 인증정보가 필요한 외부 작업, 범위를 크게 바꾸는 결정만
  사용자에게 확인한다.
- 기존 사용자 변경사항을 보존한다. 관련 없는 파일을 되돌리거나 정리하지
  않는다.
- 새 의존성을 추가하기 전에 기존 기능과 표준 라이브러리로 해결할 수 있는지
  확인한다. 의존성이 필요하면 최신 안정 버전과 상호 호환성을 공식 문서로
  검증한다.
- 비밀키, 토큰, DB 접속정보를 코드나 커밋에 포함하지 않는다.

## 3. 목표 저장소 구조

```text
LinkUp/
├── backend/
├── frontend/
├── shared/                 # 필요 시 공유 이벤트 계약 및 타입
├── docker-compose.yml
├── README.md
├── DESIGN.md
└── AGENTS.md
```

원래 요구사항의 `socket-chat/`는 저장소 루트인 `LinkUp/`에 대응한다. 별도의
중첩 `socket-chat/` 디렉터리를 만들지 않는다.

## 4. 기술 스택

### Backend

- Node.js, TypeScript
- NestJS, Socket.IO
- PostgreSQL, TypeORM
- JWT, class-validator
- Jest

### Frontend

- React, TypeScript, Vite
- socket.io-client
- TanStack Query(React Query)
- React Router

### Infrastructure

- Docker, Docker Compose
- PostgreSQL

패키지 버전은 구현 시점의 최신 안정 버전을 사용하되 Node.js, NestJS,
TypeORM, Socket.IO, Vite 간 peer dependency 및 런타임 호환성을 먼저 확인한다.
lockfile은 하나의 패키지 매니저로 일관되게 유지한다.

## 5. 단계별 구현 순서와 완료 게이트

다음 순서를 기본 작업 계획으로 사용한다.

1. 모노레포와 Docker Compose 구성
2. 사용자 인증 REST API
3. 채팅방과 메시지 엔티티
4. Socket Gateway 기본 연결
5. JWT Socket 인증
6. Room 입장 및 퇴장
7. 메시지 저장과 broadcast
8. ACK 및 중복 방지
9. 타이핑 및 접속 상태
10. Connection State Recovery
11. DB 기반 메시지 재동기화
12. React UI
13. Unit Test와 Socket E2E Test
14. README와 Mermaid 다이어그램

각 단계의 완료 조건은 다음과 같다.

1. 해당 단계의 요구사항이 구현되어 있다.
2. TypeScript 컴파일 또는 typecheck가 성공한다.
3. 린트가 성공한다.
4. 관련 단위 테스트 및 통합 테스트가 성공한다.
5. 실행 가능한 단계라면 최소 smoke test를 수행한다.
6. 실패 원인을 수정하고 검증 명령을 다시 실행한다.
7. 변경 파일, 구현 내용, 실행한 검증, 남은 위험을 간단히 기록한다.

테스트를 마지막 단계까지 미루지 않는다. 각 단계에서 해당 동작의 테스트를
함께 추가하고, 13단계에서는 전체 시나리오와 누락된 경계를 보강한다.

## 6. 도메인 및 DB 불변조건

다음 엔티티를 구현한다.

- `User`: `id`, `email`, `password`, `nickname`, `createdAt`
- `ChatRoom`: `id`, `name`, `createdAt`
- `ChatRoomMember`: `id`, `roomId`, `userId`, `joinedAt`
- `ChatMessage`: `id`, `roomId`, `senderId`, `clientMessageId`, `content`,
  `createdAt`

반드시 지켜야 할 제약조건:

- `ChatRoomMember`는 `UNIQUE(roomId, userId)`를 갖는다.
- `ChatMessage`는 `UNIQUE(senderId, clientMessageId)`를 갖는다.
- `clientMessageId`는 클라이언트가 전송 전에 생성한 UUID다.
- 메시지의 정렬 및 동기화 기준은 클라이언트 시간이 아니라 서버가 발급한
  `ChatMessage.id`다.
- 애플리케이션의 사전 중복 조회와 DB Unique Constraint를 함께 사용한다.
- 경쟁 요청으로 Unique Constraint 충돌이 발생하면 기존 메시지를 다시 조회해
  성공한 중복 요청으로 처리한다.
- 비밀번호는 안전한 단방향 해시로만 저장하고 응답에 포함하지 않는다.
- 운영 코드에서는 자동 스키마 동기화에 의존하지 말고 migration을 사용한다.

## 7. REST API 계약

### 인증

- `POST /auth/signup`
- `POST /auth/login`
- `GET /auth/me`

로그인 성공 시 JWT Access Token을 반환한다.

### 채팅방

- `POST /chat-rooms`
- `GET /chat-rooms`
- `POST /chat-rooms/:roomId/join`
- `DELETE /chat-rooms/:roomId/leave`
- `GET /chat-rooms/:roomId/messages`

메시지 조회는 `afterMessageId`와 `limit`을 지원한다. `afterMessageId`가 있으면
`id > afterMessageId` 조건으로 조회하고 서버 메시지 ID 오름차순으로 반환한다.
`limit`에는 합리적인 기본값과 최대값을 둔다.

## 8. Socket.IO 아키텍처와 계약

- Namespace는 `/chat`이다.
- Room 이름은 `chat-room:{roomId}` 형식이다.
- 클라이언트는 handshake의 `auth.token`으로 JWT를 전달한다.
- 인증 성공 시 `socket.data.userId`, `socket.data.email`,
  `socket.data.nickname`을 설정한다.
- 인증 실패는 연결을 거부하여 클라이언트의 `connect_error`로 관찰 가능해야
  한다.
- 인증 middleware 또는 Guard, validation pipe, exception filter를 Gateway와
  분리해 각각 테스트 가능하게 만든다.
- Gateway는 이벤트 입출력과 서비스 호출을 조정하고, 권한 검사·트랜잭션·DB
  접근 같은 비즈니스 로직은 서비스 계층에 둔다.

이벤트 이름은 `도메인:행위` 형식을 사용한다.

### Client → Server

- `room:join`
- `room:leave`
- `message:send`
- `message:sync`
- `typing:start`
- `typing:stop`

### Server → Client 또는 Room

- `message:created`
- `typing:updated`
- `presence:updated`

공유 이벤트 타입은 가능하면 `shared/` 또는 명확한 공유 패키지에 두고 서버와
클라이언트가 같은 계약을 사용하게 한다. `any`를 사용하지 말고 ACK의 성공 및
실패를 판별 가능한 union 타입으로 정의한다.

## 9. 메시지 처리의 핵심 불변조건

`message:send`는 반드시 다음 순서를 따른다.

1. DTO payload를 검증한다.
2. 발신자가 채팅방 멤버인지 확인한다.
3. `(senderId, clientMessageId)`로 기존 메시지를 조회한다.
4. 기존 메시지가 있으면 `duplicated: true` ACK로 반환한다.
5. 없다면 PostgreSQL 트랜잭션에서 메시지를 저장한다.
6. 트랜잭션 커밋이 성공한 뒤에만 `message:created`를 Room에 emit한다.
7. 발신자에게 성공 ACK를 반환한다.

추가 원칙:

- DB 커밋 전에 성공 ACK나 `message:created`를 보내지 않는다.
- 중복 요청은 다시 broadcast하지 않는다.
- 동일 UUID의 동시 요청도 DB에는 한 건만 남아야 한다.
- ACK timeout은 서버 처리 실패와 동일하지 않다. 클라이언트 재전송은 같은
  `clientMessageId`를 사용해 서버의 멱등성을 활용한다.
- broadcast 실패 때문에 이미 커밋된 메시지를 롤백된 것처럼 취급하지 않는다.
  클라이언트는 재동기화 경로로 DB 상태를 회복한다.

Socket 오류 ACK는 다음 형태로 통일한다.

```typescript
{
  success: false;
  code:
    | 'UNAUTHORIZED'
    | 'INVALID_PAYLOAD'
    | 'ROOM_NOT_FOUND'
    | 'ROOM_ACCESS_DENIED'
    | 'MESSAGE_NOT_FOUND'
    | 'INTERNAL_SERVER_ERROR';
  message: string;
}
```

내부 예외, SQL, stack trace, 민감정보를 클라이언트 오류 메시지에 노출하지 않는다.

## 10. 연결, Presence, 복구 정책

- 서버는 사용자별 활성 소켓을 `Map<userId, Set<socketId>>`와 동등한 구조로
  관리한다.
- 첫 번째 활성 소켓 연결 시 ONLINE 전환을 처리한다.
- 소켓 하나가 종료되어도 같은 사용자의 다른 소켓이 남아 있으면 OFFLINE을
  emit하지 않는다.
- 마지막 활성 소켓이 종료된 경우에만 OFFLINE을 emit한다.
- 입장하지 않은 Room에 presence나 typing 이벤트를 전송하지 않는다.
- typing 이벤트는 저장하지 않고 클라이언트에서 debounce 또는 throttle한다.
- disconnect 시 남아 있는 typing 상태가 UI에 고착되지 않도록 정리한다.

Connection State Recovery를 다음과 같은 정책으로 활성화한다.

```typescript
connectionStateRecovery: {
  maxDisconnectionDuration: 2 * 60 * 1000,
  skipMiddlewares: false,
}
```

클라이언트 연결 시 `socket.recovered`를 확인한다.

- `true`: 복원된 Room과 누락 패킷을 사용한다.
- `false`: 현재 사용자의 참여 Room을 다시 join하고, Room별 마지막 서버 메시지
  ID로 `message:sync`를 호출한다.

Connection State Recovery는 짧은 일시 단절 최적화이며 영속적 전달 보장이
아니다. DB 기반 `message:sync`는 항상 별도의 복구 경로로 유지한다. 동기화는
`afterMessageId` 이후의 메시지를 ID 오름차순으로 반환하며, 클라이언트는
서버 `id`와 `clientMessageId`를 기준으로 병합·중복 제거한다.

## 11. 프론트엔드 상태 규칙

프론트엔드 UI/UX 구현과 리뷰의 단일 기준은 루트 `DESIGN.md`다. 이 문서의
Socket·REST 계약과 `DESIGN.md`의 화면·상호작용 규칙을 함께 적용한다. 두 문서가
충돌하면 데이터 무결성·보안·외부 이벤트 계약은 `AGENTS.md`를 우선하고,
시각·반응형·접근성·컴포넌트 결정은 `DESIGN.md`를 우선한다. 구현 중 새로운
UI 결정이나 충돌이 발견되면 임의 처리하지 말고 `DESIGN.md`를 먼저 갱신한다.

클라이언트 메시지는 `SENDING`, `SENT`, `FAILED` 상태를 가진다.

1. 전송 전에 UUID `clientMessageId`를 생성한다.
2. 메시지를 `SENDING`으로 낙관적 표시한다.
3. timeout이 있는 `message:send` ACK를 요청한다.
4. 성공 ACK의 서버 ID를 반영하고 `SENT`로 바꾼다.
5. timeout 또는 연결 오류는 `FAILED`로 바꾼다.
6. 재전송은 기존 `clientMessageId`를 그대로 사용한다.
7. ACK와 `message:created`의 도착 순서가 달라도 하나의 메시지로 병합한다.

UI에는 회원가입, 로그인, 방 목록·생성·참여, 메시지 목록·입력, presence,
typing, 전송 상태를 제공한다. 상단 디버그 패널에는 다음을 표시한다.

- Socket 상태: `CONNECTED`, `DISCONNECTED`, `RECONNECTING`
- Socket ID
- 복구 결과: `RECOVERED`, `RESYNCED`
- 현재 Room과 Room별 마지막 메시지 ID
- 최근 연결 오류 및 ACK timeout

## 12. 테스트 요구사항

테스트는 구현 상세보다 외부 계약과 핵심 불변조건을 검증한다. 시간, UUID,
네트워크 timeout에 의존하는 테스트는 제어 가능한 fake 또는 명시적인 제한
시간을 사용해 flaky하지 않게 작성한다.

### Unit Test

- 메시지 저장 서비스
- 중복 `clientMessageId` 처리 및 경쟁 요청 충돌 복구
- 채팅방 참여 권한 검사
- 마지막 Socket 종료 여부 판단
- `afterMessageId` 기반 누락 메시지 조회

### Socket E2E Test

`socket.io-client`를 실제 테스트 클라이언트로 사용하여 다음을 검증한다.

1. 토큰 없이 연결하면 실패한다.
2. 잘못된 토큰으로 연결하면 실패한다.
3. 정상 토큰으로 연결하면 성공한다.
4. 비멤버는 Room에 입장할 수 없다.
5. 같은 Room 사용자는 메시지를 수신한다.
6. 다른 Room 사용자는 메시지를 수신하지 않는다.
7. 동일 `clientMessageId`를 두 번 보내도 DB에는 한 건만 저장된다.
8. 메시지 ACK가 계약대로 반환된다.
9. 메시지는 서버 ID 오름차순으로 조회된다.
10. 연결 종료 중 생성된 메시지를 재연결 후 동기화한다.
11. 동일 사용자의 두 Socket 중 하나만 종료하면 OFFLINE이 발생하지 않는다.

가능하면 실제 PostgreSQL 테스트 DB를 Docker로 사용한다. 테스트 데이터와 포트는
개발 환경과 분리하고, 각 테스트가 생성한 소켓·서버·DB 연결을 반드시 닫는다.

## 13. 보안과 품질 기준

- REST DTO와 Socket DTO 모두 `class-validator`로 검증한다.
- JWT 만료, 변조, 누락을 각각 거부한다.
- 방 접근이 필요한 REST와 Socket 작업은 모두 멤버십을 검증한다.
- 사용자 입력 길이, 공백 메시지, 잘못된 ID와 UUID를 거부한다.
- CORS 허용 origin은 환경변수로 제한하며 운영 환경에서 wildcard를 쓰지 않는다.
- 로그에 비밀번호, JWT, Authorization 헤더를 기록하지 않는다.
- TypeScript strict mode를 유지한다.
- Gateway, Controller, Service, Repository의 책임을 분리한다.
- 테스트하기 어려운 상태 로직은 작은 서비스로 추출한다.
- 포맷 변경이나 자동 생성 파일을 기능 변경에 불필요하게 섞지 않는다.

## 14. README 완료 조건

README에는 다음 내용을 포함한다.

1. 프로젝트 목적
2. 시스템 구성도
3. Socket 연결 인증 흐름
4. Room 입장 흐름
5. 메시지 저장 및 전송 흐름
6. ACK 처리 흐름
7. 중복 메시지 방지 방식
8. 연결 해제와 재연결 처리
9. Connection State Recovery와 DB 재동기화의 차이
10. 메시지 순서와 전달 보장 수준
11. 로컬 및 Docker 실행 방법
12. 테스트 방법
13. 네트워크 단절, 중복 전송 등 장애 재현 방법
14. 수평 확장, Redis adapter, outbox 등 향후 개선점

다음 Mermaid 시퀀스 다이어그램을 반드시 제공한다.

- Socket 인증
- 메시지 전송
- 중복 메시지 재전송
- 연결 종료 후 메시지 동기화

문서에서 Socket.IO가 제공하는 보장과 애플리케이션이 DB/멱등성으로 추가하는
보장을 구분한다. 구현되지 않은 exactly-once delivery를 보장한다고 표현하지
않는다.

## 15. 최종 인수 시나리오

완료를 주장하기 전에 자동화 테스트 또는 재현 가능한 검증으로 다음 흐름을
확인한다.

1. 사용자 A와 B가 가입하고 로그인한다.
2. 두 사용자가 같은 방에 참여한다.
3. A가 보낸 메시지를 B가 실시간으로 받는다.
4. A가 같은 `clientMessageId`로 다시 보내도 DB 행이 늘지 않는다.
5. B의 연결이 끊긴 동안 A가 새 메시지를 보낸다.
6. B가 재연결한다.
7. 복구 성공 시 누락 이벤트를 받고, 실패 시 DB 동기화로 누락 메시지를 받는다.
8. 전체 핵심 시나리오가 자동화 테스트로 통과한다.

## 16. Git 및 작업 보고 규칙

- 커밋 전 `git status`와 `git diff`를 확인한다.
- 하나의 커밋에는 하나의 목적만 담는다.
- 커밋 메시지는 `type: 한글 변경 내용` 형식을 사용하고 마침표를 붙이지 않는다.
- 허용 타입은 `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`,
  `build`, `ci`, `perf`다.
- 테스트나 빌드가 실패한 상태에서는 커밋하지 않는다.
- 사용자가 명시하지 않으면 push, force push, rebase, 기존 커밋 amend를 하지
  않는다.
- 각 단계 보고는 결과를 먼저 쓰고, 변경 파일, 핵심 설계, 실행한 검증과 결과,
  남은 위험 또는 다음 단계 순으로 간결하게 작성한다.

## 17. 완료 전 체크리스트

작업을 끝내기 전에 다음을 확인한다.

- 요청 범위의 미완료 항목이 없는가?
- DB 제약조건과 애플리케이션 멱등성 처리가 모두 존재하는가?
- DB 커밋 이후에만 메시지를 emit하는가?
- ACK timeout과 중복 재전송을 테스트했는가?
- 다중 탭 presence가 올바른가?
- Recovery 실패 시 DB 동기화가 실제로 동작하는가?
- typecheck, lint, 관련 테스트가 최신 코드에서 통과했는가?
- README의 설명과 실제 구현이 일치하는가?
- 알려진 오류, 검증하지 못한 부분, 확장 시 제약을 숨기지 않고 보고했는가?

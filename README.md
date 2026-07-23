# LinkUp

LinkUp은 NestJS, React, PostgreSQL, Socket.IO로 만드는 인증 기반 실시간 그룹 채팅 학습 프로젝트다. 목표는 채팅 UI를 만드는 데서 끝나지 않고 Socket.IO의 JWT 연결 인증, Namespace와 Room, ACK, 중복 메시지 방지, 연결 복구, DB 기반 재동기화를 코드와 테스트, 문서로 설명할 수 있게 만드는 것이다.

이 문서는 현재 코드와 `AGENTS.md`, `DESIGN.md`, `.omx/specs/deep-interview-linkup-realtime-chat.md`를 기준으로 작성했다. Socket.IO가 제공하는 보장과 애플리케이션이 PostgreSQL, unique constraint, 멱등 ACK로 추가하는 보장을 구분한다. LinkUp은 exactly-once delivery를 보장하지 않는다.

## 시스템 구성

```mermaid
flowchart LR
  Browser[React + Vite<br/>localhost:5173] -->|REST Authorization: Bearer JWT| Rest[NestJS REST API<br/>localhost:3000]
  Browser -->|Socket.IO auth.token| Socket[NestJS Socket Gateway<br/>/chat namespace]
  Rest --> Service[AuthService / ChatService]
  Socket --> Service
  Service --> DB[(PostgreSQL<br/>localhost:5433)]
  Shared[@linkup/shared<br/>event + ACK types] --> Browser
  Shared --> Socket
```

| 영역 | 기술 | 역할 |
|---|---|---|
| `backend/` | NestJS, TypeORM, Socket.IO | 인증 REST API, 채팅방 REST API, `/chat` Gateway, 메시지 저장 |
| `frontend/` | React, Vite, TanStack Query, socket.io-client | 인증 화면, 채팅 화면, optimistic message, 재연결/동기화 UI |
| `shared/` | TypeScript | Socket 이벤트, payload, ACK, 서버 이벤트 타입 공유 |
| `docker-compose.yml` | PostgreSQL 17 | 로컬 DB, 호스트 포트 `5433` |

기본 포트:

- PostgreSQL: `localhost:5433`
- Backend: `localhost:3000`
- Frontend: `localhost:5173`

## 현재 구현 상태

구현된 항목:

- `POST /auth/signup`, `POST /auth/login`, `GET /auth/me`
- `POST /chat-rooms`, `GET /chat-rooms`, `POST /chat-rooms/:roomId/join`, `DELETE /chat-rooms/:roomId/leave`, `GET /chat-rooms/:roomId/messages`
- Socket.IO namespace `/chat`
- handshake `auth.token` 기반 JWT 인증
- `room:join`, `room:leave`, `message:send`, `message:sync`, `typing:start`, `typing:stop`
- `message:created`, `typing:updated`, `presence:updated`
- `connectionStateRecovery` 설정
- `UNIQUE(roomId, userId)`, `UNIQUE(senderId, clientMessageId)`
- 메시지 중복 사전 조회 및 unique violation 후 기존 메시지 재조회
- 다중 Socket presence 판단과 disconnect 시 typing 정리
- React 인증/채팅 화면, optimistic message, retry, Socket debug panel

검증 지원 항목:

- TypeORM 초기 migration과 `synchronize=false` 기본값
- 실제 PostgreSQL 및 `socket.io-client`를 사용하는 11개 Socket E2E 시나리오

## REST API

인증:

| Method | Path | 설명 |
|---|---|---|
| `POST` | `/auth/signup` | 회원가입 후 access token 반환 |
| `POST` | `/auth/login` | 로그인 후 access token 반환 |
| `GET` | `/auth/me` | Bearer token으로 현재 사용자 조회 |

채팅방:

| Method | Path | 설명 |
|---|---|---|
| `POST` | `/chat-rooms` | 방 생성 및 생성자를 멤버로 추가 |
| `GET` | `/chat-rooms` | 현재 사용자가 참여한 방 목록 |
| `POST` | `/chat-rooms/:roomId/join` | 방 참여 |
| `DELETE` | `/chat-rooms/:roomId/leave` | 방 나가기 |
| `GET` | `/chat-rooms/:roomId/messages?afterMessageId=0&limit=50` | 서버 메시지 ID 기준 오름차순 조회 |

## Socket 계약

- Namespace: `/chat`
- Room 이름: `chat-room:{roomId}`
- 인증: `io('http://localhost:3000/chat', { auth: { token } })`
- 인증 성공 시 서버는 `socket.data.userId`, `socket.data.email`, `socket.data.nickname`을 설정한다.
- 인증 실패 시 연결을 끊어 클라이언트가 `connect_error` 또는 disconnect 상태로 관찰한다.

Client to Server:

| Event | Payload | ACK |
|---|---|---|
| `room:join` | `{ roomId }` | `{ success: true, roomId }` 또는 오류 |
| `room:leave` | `{ roomId }` | Socket.IO Room 구독만 해제. DB 멤버 탈퇴는 REST API 사용 |
| `message:send` | `{ roomId, clientMessageId, content }` | `{ success: true, duplicated, message }` 또는 오류 |
| `message:sync` | `{ roomId, afterMessageId }` | `{ success: true, messages }` 또는 오류 |
| `typing:start` | `{ roomId }` | 없음 |
| `typing:stop` | `{ roomId }` | 없음 |

Server to Client:

| Event | 설명 |
|---|---|
| `message:created` | DB에 커밋된 새 메시지 |
| `typing:updated` | Room 안의 typing 상태 |
| `presence:updated` | Room 안의 ONLINE/OFFLINE 상태 |

Socket 오류 ACK:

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

## Socket JWT 인증 흐름

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant G as /chat Gateway
  participant J as JwtService
  participant A as AuthService

  C->>G: connect auth.token
  G->>J: verifyAsync(token)
  J-->>G: JwtPayload(sub, email, nickname)
  G->>A: validatePayload(payload)
  A-->>G: AuthUser
  G->>G: socket.data = user
  G->>G: presence.connect(userId, socketId)
  G-->>C: connect success

  alt token missing or invalid
    C->>G: connect auth.token
    G-->>C: disconnect / connect_error
  end
```

## Room 입장 흐름

`room:join`은 Socket Room에 들어가기 전에 DB 멤버십을 확인한다. REST의 `POST /chat-rooms/:roomId/join`은 멤버십 행을 만들고, Socket의 `room:join`은 이미 멤버인 사용자를 `chat-room:{roomId}`에 연결한다.

처리 순서:

1. 클라이언트가 `room:join { roomId }`를 보낸다.
2. Gateway가 payload를 검증한다.
3. `ChatService.assertMember(roomId, userId)`로 방 존재와 멤버십을 확인한다.
4. 성공하면 Socket.IO Room `chat-room:{roomId}`에 join한다.
5. `PresenceService.joinRoom(userId, socketId, roomId)`로 사용자·Room별 활성
   Socket 상태를 갱신한다.
6. `{ success: true, roomId }` ACK와 `presence:updated ONLINE` 이벤트를 보낸다.
7. 방이 없으면 `ROOM_NOT_FOUND`, 멤버가 아니면 `ROOM_ACCESS_DENIED` ACK를 반환한다.

## 메시지 저장 및 전송 흐름

`message:send`의 핵심 규칙은 DB commit 이후에만 `message:created`를 emit하는 것이다. Gateway는 이벤트 입출력만 조정하고, 멤버십 확인, 중복 확인, 트랜잭션 저장은 `ChatService`가 맡는다.

```mermaid
sequenceDiagram
  autonumber
  participant C as Sender Client
  participant G as ChatGateway
  participant S as ChatService
  participant DB as PostgreSQL
  participant R as Room Clients

  C->>G: message:send { roomId, clientMessageId, content }
  G->>S: storeMessage(roomId, sender, clientMessageId, content)
  S->>DB: assert room membership
  S->>DB: find by (senderId, clientMessageId)
  DB-->>S: not found
  S->>DB: transaction insert chat_messages
  DB-->>S: commit success + message id
  S->>DB: hydrate sender
  S-->>G: { duplicated:false, message }
  G->>R: message:created message
  G-->>C: ACK { success:true, duplicated:false, message }
```

DB commit 전에 성공 ACK나 `message:created`를 보내지 않는다. 이미 commit된 뒤 broadcast가 실패하더라도 DB 저장이 롤백된 것처럼 취급하지 않는다. 클라이언트는 재연결 후 `message:sync`로 DB 상태를 다시 읽는다.

## ACK 처리와 중복 메시지 방지

클라이언트는 전송 전에 UUID `clientMessageId`를 만든다. ACK timeout은 서버 실패와 같지 않다. timeout은 “결과를 모름” 상태이므로 같은 `clientMessageId`로 재전송하고, 서버는 `(senderId, clientMessageId)` unique constraint로 멱등성을 제공한다.

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant G as ChatGateway
  participant S as ChatService
  participant DB as PostgreSQL
  participant R as Room Clients

  C->>G: message:send { same clientMessageId }
  G->>S: storeMessage(...)
  S->>DB: find by (senderId, clientMessageId)
  DB-->>S: existing message
  S-->>G: { duplicated:true, message }
  G-->>C: ACK { success:true, duplicated:true, message }
  Note over G,R: duplicated=true이면 재방송하지 않는다.

  alt concurrent duplicate insert
    S->>DB: insert chat_messages
    DB-->>S: unique violation 23505
    S->>DB: re-read by (senderId, clientMessageId)
    DB-->>S: existing message
    S-->>G: { duplicated:true, message }
  end
```

## 연결 해제, 재연결, 복구

서버 presence는 사용자별 활성 Socket 집합으로 판단한다.

- 첫 Socket 연결: ONLINE 후보
- 같은 사용자의 추가 Socket 연결: 이미 ONLINE
- Socket 하나 disconnect: 같은 사용자의 다른 Socket이 남아 있으면 OFFLINE emit 안 함
- 마지막 Socket disconnect: 참여 Room에 OFFLINE emit
- disconnect 시 typing 상태를 정리해 UI에 typing 표시가 고착되지 않게 함

Connection State Recovery 설정:

```typescript
connectionStateRecovery: {
  maxDisconnectionDuration: 2 * 60 * 1000,
  skipMiddlewares: false,
}
```

클라이언트는 reconnect 후 `socket.recovered`를 확인한다.

- `true`: Socket.IO가 복원한 Room과 누락 패킷을 사용한다.
- `false`: 현재 Room에 다시 `room:join`하고, 마지막 서버 메시지 ID 이후를 `message:sync`로 가져온다.

```mermaid
sequenceDiagram
  autonumber
  participant B as Client B
  participant G as ChatGateway
  participant DB as PostgreSQL
  participant A as Client A

  B--xG: disconnect
  A->>G: message:send
  G->>DB: commit message id 42
  G-->>A: ACK success

  B->>G: reconnect with auth.token
  G-->>B: connect
  B->>B: check socket.recovered

  alt recovered = true
    G-->>B: recovered packets / rooms
  else recovered = false
    B->>G: room:join { roomId }
    G-->>B: ACK success
    B->>G: message:sync { roomId, afterMessageId: 41 }
    G->>DB: select id > 41 order by id asc
    DB-->>G: message id 42...
    G-->>B: ACK { success:true, messages }
  end
```

## 전달과 순서 보장 수준

Socket.IO가 제공하는 것:

- 연결된 Socket에 대한 실시간 이벤트 전달
- ACK callback과 클라이언트 timeout API
- 짧은 단절에서의 Connection State Recovery

LinkUp이 애플리케이션 레벨에서 추가하는 것:

- JWT 인증을 통과한 Socket만 `/chat` namespace 사용
- Room 멤버만 join, send, sync 가능
- 서버 DB `ChatMessage.id` 기준 정렬과 증분 동기화
- `(senderId, clientMessageId)` unique constraint 기반 멱등 저장
- 중복 요청에 대한 `duplicated:true` ACK

보장하지 않는 것:

- exactly-once delivery
- 모든 네트워크 단절에서 Socket.IO만으로 누락 이벤트 복구
- 여러 서버 인스턴스 간 전역 presence
- Redis adapter 없이 수평 확장된 Room broadcast

## 로컬 실행

필수 조건:

- Node.js `>=22`
- Docker, Docker Compose
- npm workspace

의존성이 없으면 설치한다.

```bash
npm install
```

PostgreSQL을 실행한다.

```bash
docker compose up -d postgres
```

로컬 개발용 환경 변수 예시:

```bash
POSTGRES_HOST=localhost
POSTGRES_PORT=5433
POSTGRES_DB=linkup
POSTGRES_USER=linkup
POSTGRES_PASSWORD=linkup
JWT_SECRET=replace-with-at-least-32-characters
JWT_EXPIRES_IN=1h
PORT=3000
CORS_ORIGIN=http://localhost:5173
TYPEORM_SYNCHRONIZE=false
TYPEORM_MIGRATIONS_RUN=true
VITE_API_URL=http://localhost:3000
VITE_SOCKET_URL=http://localhost:3000
```

백엔드와 프론트엔드를 각각 실행한다.

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

접속:

- Frontend: `http://localhost:5173`
- Backend REST: `http://localhost:3000`
- Socket namespace: `http://localhost:3000/chat`

## 테스트와 검증

전체 스크립트:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

워크스페이스별 스크립트:

```bash
npm run typecheck -w @linkup/shared
npm run typecheck -w @linkup/backend
npm run test -w @linkup/backend
npm run test:e2e -w @linkup/backend
npm run typecheck -w @linkup/frontend
npm run test -w @linkup/frontend
```

README 작성 시점의 검증 결과:

| Command | Result |
|---|---|
| `npm run typecheck` | 통과 |
| `npm run lint` | 통과 |
| `npm run test` | 통과 |
| `npm run build` | 통과 |
| `npm run typecheck -w @linkup/shared` | 통과 |
| `npm run typecheck -w @linkup/backend` | 통과 |
| `npm run test -w @linkup/backend` | 통과: 2 suites, 7 tests |
| `npm run test:e2e -w @linkup/backend` | 통과: 11 Socket E2E tests |
| `npm run typecheck -w @linkup/frontend` | 통과 |
| `npm run test -w @linkup/frontend` | 통과: 2 files, 5 tests |
| `npm run test -w @linkup/shared` | 통과: 테스트 파일 없음, `--passWithNoTests` |

백엔드 단위 테스트는 메시지 중복 ACK, unique violation 복구, 멤버십 검사,
presence 마지막 Socket 판단, disconnect typing 정리를 검증한다. Socket E2E는
토큰 인증, Room 권한·격리, ACK, DB 중복 방지, ID 순서, 재연결 sync, 다중 탭
presence를 실제 PostgreSQL에서 검증한다. 프론트엔드 테스트는 메시지
병합·그룹화와 입력 동작을 검증한다.

## 장애 재현 시나리오

ACK timeout과 중복 재전송:

1. 사용자가 메시지를 보낼 때 클라이언트가 `clientMessageId`를 생성한다.
2. 브라우저 DevTools Network에서 throttling 또는 offline을 켠다.
3. ACK가 timeout되면 UI는 메시지를 `FAILED`로 표시한다.
4. 같은 메시지를 재시도하면 기존 `clientMessageId`로 `message:send`를 다시 보낸다.
5. 서버가 이미 저장한 메시지면 `duplicated:true` ACK를 반환하고 DB 행은 늘지 않는다.

연결 종료 후 DB 동기화:

1. 사용자 A와 B가 같은 방에 참여한다.
2. B의 브라우저를 offline으로 전환하거나 Socket 연결을 끊는다.
3. A가 새 메시지를 보낸다.
4. B가 online으로 돌아온다.
5. `socket.recovered === true`이면 Socket.IO 복구 결과를 사용한다.
6. `socket.recovered === false`이면 B는 `room:join` 후 마지막 서버 메시지 ID로 `message:sync`를 호출한다.
7. B는 서버 `id`와 `clientMessageId`를 기준으로 로컬 메시지를 병합한다.

다중 탭 presence:

1. 같은 사용자로 두 브라우저 탭에서 같은 방에 접속한다.
2. 한 탭만 닫는다.
3. 서버의 활성 Socket 집합에 다른 Socket이 남아 있으므로 OFFLINE을 emit하지 않는다.
4. 마지막 탭까지 닫으면 OFFLINE을 emit한다.

## 향후 개선점

- migration 배포 파이프라인과 rollback 검증 자동화
- Connection State Recovery 성공 경로의 transport 수준 결정적 테스트 보강
- Redis adapter 도입으로 다중 서버 Room broadcast와 presence 확장
- Outbox 패턴으로 DB commit 이후 이벤트 발행 실패 관찰성과 재처리 강화
- Refresh token, 비밀번호 재설정, 이메일 인증 등 제품 인증 기능
- 파일 업로드, 메시지 수정/삭제, 읽음 확인, 검색 같은 제품 기능
- 운영 CORS allowlist, rate limit, structured logging, metrics

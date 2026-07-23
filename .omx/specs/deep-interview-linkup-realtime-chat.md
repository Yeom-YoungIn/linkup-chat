# LinkUp 인증 기반 실시간 그룹 채팅 실행 명세

## 1. 메타데이터

- 출처: Deep Interview Standard
- 컨텍스트 유형: Greenfield
- 인터뷰 라운드: 3
- 최종 모호성: 12%
- 목표 임계값: 20%
- 컨텍스트 스냅샷:
  `.omx/context/linkup-realtime-chat-20260723T025053Z.md`
- 인터뷰 기록:
  `.omx/interviews/linkup-realtime-chat-20260723T025053Z.md`
- 프로젝트 운영 계약: `AGENTS.md`

## 2. 명확도

| 차원 | 명확도 | 근거 |
|---|---:|---|
| 의도 | 100% | 면접에서 Socket.IO를 깊이 설명하는 학습 목적 |
| 결과 | 92% | 코드, 테스트, 장애 재현, README로 개념 증명 |
| 범위 | 95% | 최초 프롬프트의 제품 기능만 포함 |
| 제약 | 84% | 지정 스택, 순서, 검증 게이트와 설계 원칙 |
| 성공 기준 | 82% | 최초 프롬프트의 11개 최종 시나리오 및 테스트 |

가중 최종 모호성: `1 - (1.00×0.30 + 0.92×0.25 + 0.95×0.20 +
0.84×0.15 + 0.82×0.10) = 0.072`. 보수적인 잔여 위험을 반영해 보고값은
12%로 둔다.

## 3. 의도

LinkUp은 운영 규모의 범용 메신저를 만드는 프로젝트가 아니다. Socket.IO의
인증, Room, ACK, 멱등성, 연결 복구와 DB 재동기화를 실제 코드와 자동화된
실패 시나리오로 이해하고 면접에서 설명하는 학습 프로젝트다.

설계 선택은 다음 우선순위를 따른다.

1. Socket.IO 동작과 한계를 명확히 드러내는가?
2. 자동화 테스트로 정상·실패·복구 흐름을 증명하는가?
3. 코드 구조가 책임과 처리 순서를 설명하기 쉬운가?
4. UI가 해당 동작을 직접 관찰하고 재현할 수 있는가?
5. 제품 수준의 부가 기능이나 시각적 완성도

## 4. 원하는 결과

- 두 사용자가 인증 후 같은 Room에서 실시간 메시지를 주고받는다.
- 동일한 `clientMessageId` 재전송은 DB 행을 추가하지 않는다.
- DB commit 이후에만 메시지를 broadcast한다.
- ACK 성공, 실패, timeout과 재전송 상태를 UI에서 확인할 수 있다.
- 다중 탭 연결 수를 고려해 마지막 Socket 종료 시에만 OFFLINE이 된다.
- 일시 단절은 Connection State Recovery로 복구를 시도한다.
- Recovery 실패 시 서버 메시지 ID 기반 DB sync로 누락 메시지를 복구한다.
- 위 특성과 한계를 Unit 및 Socket E2E 테스트로 검증한다.
- README에서 메시지 전달 보장 수준을 과장 없이 설명한다.

## 5. In Scope

최초 사용자 프롬프트와 `AGENTS.md`에 명시된 다음 항목 전체가 범위다.

- NestJS/React/PostgreSQL/Socket.IO 모노레포와 Docker Compose
- User, ChatRoom, ChatRoomMember, ChatMessage 및 DB 제약조건
- 회원가입, 로그인, 현재 사용자 REST API
- 방 생성, 목록, 참여, 퇴장, 증분 메시지 조회 REST API
- `/chat` Namespace의 JWT handshake 인증
- `room:join`, `room:leave`
- `message:send`, `message:created`, ACK와 중복 방지
- `message:sync`와 서버 ID 오름차순 동기화
- typing 및 다중 Socket presence
- Connection State Recovery와 자동 재연결
- `SENDING`, `SENT`, `FAILED` 클라이언트 상태와 동일 UUID 재전송
- 요구된 단순 UI와 Socket 디버그 패널
- 명시된 Unit 및 Socket E2E 시나리오
- README 설명과 Mermaid 시퀀스 다이어그램

## 6. Out of Scope / Non-goals

최초 프롬프트에 명시되지 않은 모든 제품 기능은 비목표다. 예시는 다음과 같다.

- 1:1 채팅, 파일·이미지 첨부, 이모지 반응, 읽음 확인
- 메시지 수정·삭제·검색·스레드·답장
- 관리자 화면, 신고·차단·초대 링크, 역할 기반 권한
- 소셜 로그인, refresh token, 비밀번호 재설정, 이메일 인증
- push notification, 모바일 앱, PWA
- 화상·음성 통화
- UI 디자인 시스템 또는 고급 애니메이션
- Redis adapter를 이용한 수평 확장 구현
- Kafka, event sourcing, outbox 기반 전달 시스템 구현
- Kubernetes, cloud 배포, production observability 플랫폼
- 최초 프롬프트를 넘어서는 제품화 작업

README의 “개선할 수 있는 부분”에서는 위 항목 일부를 설명할 수 있지만 실제로
구현하지 않는다.

## 7. 의사결정 경계

### 자율 결정 가능

원본 제품 기능과 외부 계약을 바꾸지 않는 범위에서 구현 에이전트가 다음을
자율적으로 결정할 수 있다.

- 호환되는 최신 안정 패키지의 정확한 버전
- 패키지 매니저와 workspace 구성
- 내부 디렉터리와 모듈 경계
- migration 및 test DB 구성
- health check, seed, fixture, factory, test utility
- 공유 이벤트 타입 패키지 구성
- 구조화 로깅과 환경설정 검증
- 안전한 기본 pagination limit 및 입력 길이 제한
- 테스트 격리, timeout, retry 없는 결정적 테스트 구조
- 포맷터, 린터, typecheck 및 CI용 검증 스크립트

### 사용자 결정 필요

- 최초 프롬프트의 제품 기능 추가·삭제·의미 변경
- 외부 REST 또는 Socket 이벤트 계약의 호환성 파괴
- 지정 기술 스택 교체
- 실서비스 배포, 외부 계정·비밀정보 사용
- 범위를 크게 늘리는 인프라 도입
- 데이터 삭제나 기존 작업을 되돌리는 파괴적 작업

## 8. 기술 및 설계 제약

- `AGENTS.md`의 14단계 구현 순서와 단계별 검증 게이트를 따른다.
- 메시지 정렬과 sync cursor는 서버 `ChatMessage.id`다.
- `(roomId, userId)` 및 `(senderId, clientMessageId)` DB unique 제약을 둔다.
- 중복 사전 조회와 DB 충돌 복구를 모두 구현한다.
- DB transaction commit 전에는 성공 ACK 또는 `message:created`를 보내지 않는다.
- 중복 요청은 기존 메시지를 ACK하되 다시 broadcast하지 않는다.
- Gateway는 transport orchestration만 담당한다.
- JWT middleware/Guard, validation pipe, exception filter, 서비스 계층을 분리한다.
- Connection State Recovery가 실패해도 DB sync만으로 상태 회복이 가능해야 한다.
- Presence는 `Map<userId, Set<socketId>>`와 동등한 연결 집합으로 판단한다.
- TypeScript strict를 유지하고 `any`를 최소화한다.
- secret과 DB 접속정보는 환경변수로 관리한다.
- exactly-once delivery를 주장하지 않는다.

## 9. 테스트 가능한 인수 기준

### 기능

1. A와 B가 가입·로그인하고 JWT를 받는다.
2. 두 사용자가 같은 방에 참여하고 Socket Room에 join한다.
3. A의 메시지가 DB commit 후 B에게 실시간 전달된다.
4. 성공 ACK에 서버 메시지 ID가 포함된다.
5. 동일 `(senderId, clientMessageId)` 재전송은 같은 DB 메시지를 반환한다.
6. 중복 요청은 `duplicated: true`이며 `message:created`를 재방송하지 않는다.
7. 다른 Room 사용자는 메시지를 받지 않는다.
8. 비멤버는 Room join, send, sync를 수행할 수 없다.
9. 조회와 sync 결과가 서버 메시지 ID 오름차순이다.
10. 끊긴 동안 생성된 메시지가 Recovery 또는 DB sync로 복구된다.
11. 같은 사용자의 두 Socket 중 하나를 닫아도 OFFLINE이 발생하지 않는다.
12. 마지막 Socket이 닫힐 때만 OFFLINE이 발생한다.

### 품질 및 학습성

1. 각 단계에서 typecheck, lint, 관련 테스트가 통과한다.
2. 명시된 Unit 및 11개 Socket E2E 시나리오가 자동화되어 통과한다.
3. 디버그 패널에서 연결 상태, Socket ID, RECOVERED/RESYNCED를 관찰한다.
4. 장애 재현 절차가 README에 있고 따라 할 수 있다.
5. README의 네 Mermaid 시퀀스 다이어그램이 실제 처리 순서와 일치한다.
6. 면접 관점에서 Recovery와 DB sync, ACK와 전달 보장, idempotency와
   exactly-once의 차이를 코드 위치 및 테스트로 설명할 수 있다.

## 10. 노출된 가정과 해결

- 가정: “프롬프트 외 모든 기능 제외”는 내부 지원 코드도 금지한다.
  - 해결: 제품 기능만 제한하며 구현·검증 지원 요소는 자율 결정한다.
- 가정: Connection State Recovery가 모든 단절에서 누락을 복구한다.
  - 해결: 단기 최적화로만 취급하고 DB sync를 필수 fallback으로 둔다.
- 가정: ACK timeout은 서버 저장 실패를 의미한다.
  - 해결: 결과 불명 상태이며 같은 UUID 재전송과 DB 멱등성으로 해결한다.
- 가정: unique constraint만으로 사용자 경험까지 완성된다.
  - 해결: 충돌 후 기존 행 재조회 및 동일 ACK 반환이 필요하다.
- 가정: Socket 하나의 disconnect가 사용자 OFFLINE을 의미한다.
  - 해결: 사용자별 활성 Socket 집합의 마지막 연결 종료를 기준으로 한다.

## 11. 압박 및 경계 시나리오

사용자의 “원본 프롬프트 외 모두 제외” 결정에 다음 반례를 적용했다.

> migration과 test fixture는 제품 기능이 아니지만, DB 제약과 E2E 테스트를
> 재현 가능하게 만드는 데 필요하다.

결론은 “제품 기능은 원본 프롬프트로 고정하고, 이를 구현·검증하는 비제품
지원 요소는 자율 허용”이다. 이 경계는 향후 scope creep와 과도한 최소주의를
동시에 막는다.

## 12. 문서 및 용어 Ledger

- 검사한 문서: `AGENTS.md`
- 기존 코드/README/ADR: 없음
- `Connection State Recovery`: 짧은 연결 단절에서 세션, Room, 누락 패킷을
  복원하는 Socket.IO 기능. 영속 DB 복구와 구분한다.
- `중복 방지`: DB unique constraint와 멱등 ACK 처리. exactly-once가 아니다.
- `메시지 순서`: 서버 DB ID 기반 애플리케이션 순서. 전역 분산 순서가 아니다.
- `FAILED`: 클라이언트가 ACK를 확인하지 못한 상태. 서버 미저장을 단정하지 않는다.

## 13. 잔여 위험

- 정확한 패키지 버전과 Socket.IO/NestJS 통합 방식은 구현 직전 공식 문서로
  검증해야 한다.
- Connection State Recovery E2E는 시간과 transport 제어 때문에 flaky해질 수
  있으므로 결정적인 테스트 설계가 필요하다.
- 단일 서버 메모리 presence는 수평 확장 시 유효하지 않다. v1에서는 의도된
  학습 범위이며 README에 한계로 기록한다.
- 제품 기능의 추가 요구가 생기면 이 명세의 Non-goals를 먼저 갱신해야 한다.

## 14. 권장 실행 브리지

요구사항은 실행 가능하지만 기술 선택과 테스트 구조의 상호작용이 크다.
따라서 다음 단계는 `$ralplan`으로 PRD와 test spec을 확정한 뒤 `$ultragoal`로
단계별 구현 목표를 실행하는 경로를 권장한다.

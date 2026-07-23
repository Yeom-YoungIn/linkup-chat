# LinkUp Design

## Source of truth

- Status: Active
- Last refreshed: 2026-07-23
- Primary product surfaces: 로그인, 회원가입, 채팅방 탐색·생성·참여,
  실시간 그룹 채팅, 참여자·접속 상태, 재연결·동기화, 개발용 Socket 패널
- Evidence reviewed:
  - `AGENTS.md`
  - `.omx/specs/deep-interview-linkup-realtime-chat.md`
  - 사용자 제공 UI/UX 구현 프롬프트
- 이 문서는 LinkUp의 UI/UX 및 프론트엔드 디자인 결정에 대한 단일 기준이다.
  구현과 리뷰는 이 문서를 우선 인용하며, API 및 Socket 계약은 `AGENTS.md`를
  함께 따른다.

## Brand

- Personality: Simple, Clean, Modern, Friendly, Readable, Responsive, Realtime
- Trust signals:
  - 연결, 재연결, 복구, 메시지 전송 상태가 실제 Socket 상태와 일치한다.
  - 오류와 제한을 숨기지 않고 사용자가 취할 다음 행동을 안내한다.
  - 로딩, 빈 상태, 성공, 실패가 영역별로 명확하다.
- Avoid:
  - 카카오톡, LINE, Discord, Slack의 브랜드·색상·로고·레이아웃 복제
  - 과도한 장식, 그림자, 애니메이션, 색상 수
  - 작동하지 않는 버튼과 실제 데이터처럼 보이는 Mock 정보
  - 실시간 메시지마다 Toast를 띄우는 방해성 피드백
  - 개발용 Socket 상세정보의 운영 UI 기본 노출

## Product goals

- Goals:
  - 상용 채팅 서비스에 익숙한 흐름으로 별도 학습 없이 대화할 수 있게 한다.
  - 메시지 콘텐츠와 읽기 흐름을 가장 높은 시각적 우선순위에 둔다.
  - Socket 연결, ACK, 낙관적 메시지, 재연결과 DB 동기화를 UI에서 관찰한다.
  - 데스크톱과 모바일에서 모두 실제로 사용할 수 있는 반응형 경험을 제공한다.
  - 학습 프로젝트답게 개발 환경에서는 Socket.IO 내부 상태를 재현·관찰한다.
- Non-goals:
  - 특정 상용 메신저의 픽셀 단위 재현
  - 다크 모드, 테마 편집기, 고급 브랜딩
  - 파일 업로드, 메시지 반응·편집·답장 등 `AGENTS.md` 밖의 제품 기능
  - 백엔드 계약이 없는 읽지 않은 수, 마지막 메시지, 참여자 수를 가짜로 표시
- Success signals:
  - 인증부터 방 선택, 메시지 송수신, 실패 재전송까지 막힘 없이 완료한다.
  - 네트워크 단절 시 상태가 즉시 보이고 복구 결과가 구분된다.
  - 375, 768, 1024, 1440px에서 핵심 흐름이 유지된다.
  - 키보드와 스크린 리더로 주요 흐름을 수행한다.
  - 요구된 컴포넌트·상호작용·반응형·접근성 테스트가 통과한다.

## Personas and jobs

- Primary personas:
  - 일반 사용자: 방을 찾거나 만들고 팀원과 실시간으로 대화한다.
  - 학습자·면접 준비자: Socket.IO 상태 변화와 복구 방식을 직접 재현한다.
- User jobs:
  - 가입 또는 로그인하고 참여 가능한 채팅방을 확인한다.
  - 방을 만들거나 참여하고 이전 메시지를 읽는다.
  - 메시지를 보내고 SENDING, SENT, FAILED 상태를 이해한다.
  - 실패 메시지를 동일 `clientMessageId`로 다시 보낸다.
  - 다른 사용자의 typing과 presence를 확인한다.
  - 연결 단절과 RECOVERED/RESYNCED 결과를 확인한다.
- Key contexts of use:
  - 데스크톱의 다중 패널 장시간 채팅
  - 모바일의 단일 화면 탐색과 소프트 키보드 입력
  - 느리거나 불안정한 네트워크
  - 개발 환경에서 장애 재현 및 Socket 상태 관찰

## Information architecture

- Primary navigation:
  - 비인증: 로그인 ↔ 회원가입
  - 인증 후 데스크톱: 전역 사이드바 → 채팅방 목록 → 현재 채팅방
  - 인증 후 모바일: 채팅방 목록 → 채팅방 화면 → 뒤로가기
- Core routes/screens:
  - `/login`: 로그인
  - `/signup`: 회원가입
  - `/chat`: 채팅방 목록 및 선택되지 않은 빈 화면
  - `/chat/:roomId`: 선택한 채팅방
- Content hierarchy:
  1. 메시지와 입력 흐름
  2. 현재 방의 이름·참여자·연결 상태
  3. 채팅방 탐색과 방 생성
  4. typing, presence, 메시지 전송 상태
  5. 개발 환경의 Socket 디버그 정보

### Authenticated layout

- Desktop, `>= 1024px`:
  - 72px 전역 사이드바
  - 280~320px 채팅방 목록
  - 나머지 전체 폭 채팅 콘텐츠
- Tablet, `768~1023px`:
  - 전역 사이드바를 채팅방 목록과 통합하거나 축소
  - 채팅방 목록 + 채팅 콘텐츠
- Mobile, `< 768px`:
  - 한 번에 목록 또는 채팅 화면 하나만 표시
  - 채팅 화면에 명시적 뒤로가기
  - 메시지 입력창은 화면 하단 및 safe area를 고려해 고정
- 앱 셸은 불필요한 최대 너비 없이 전체 viewport를 사용한다.
- 높이는 모바일 브라우저를 고려해 `100dvh`를 기본으로 하고 안전한 fallback을
  둔다.

## Design principles

1. **Content before chrome**: 메시지가 탐색 메뉴나 장식보다 먼저 보인다.
2. **State must be truthful**: Socket, ACK, sync 상태와 UI 표시가 어긋나지 않는다.
3. **Optimistic but recoverable**: 즉시 피드백하되 실패와 재시도 경로를 제공한다.
4. **Responsive by flow**: 화면을 축소하는 데 그치지 않고 모바일 탐색 흐름을
   별도로 설계한다.
5. **Accessible by default**: 색상, hover, Tooltip만으로 정보를 전달하지 않는다.
6. **No invented data**: 서버가 주지 않는 데이터는 숨기거나 정직한 빈 상태로
   표현한다.
- Tradeoffs:
  - UI 장식보다 메시지 가독성과 상태 설명을 우선한다.
  - ACK 대기 중에도 다음 메시지 작성은 허용하되 중복 클릭은 방지한다.
  - 사용자가 과거 메시지를 읽을 때 새 메시지 자동 스크롤보다 위치 보존을
    우선한다.
  - Connection State Recovery 세부정보는 일반 UI보다 개발 패널에 집중한다.

## Visual language

### Color tokens

Tailwind theme에 아래 의미 기반 토큰을 등록하고 컴포넌트에서 hex를 반복하지
않는다.

| Token | Value | Use |
|---|---|---|
| `background` | `#F7F8FA` | 앱 배경 |
| `surface` | `#FFFFFF` | 패널과 카드 |
| `surface-secondary` | `#F1F3F5` | 보조 영역과 상대 메시지 |
| `border` | `#E5E7EB` | 낮은 대비 구분선 |
| `text-primary` | `#111827` | 제목과 본문 |
| `text-secondary` | `#6B7280` | 보조 설명 |
| `text-muted` | `#9CA3AF` | 비활성·메타 정보 |
| `primary` | `#4F6EF7` | 주요 행동과 내 메시지 |
| `primary-hover` | `#405EDB` | 주요 행동 hover |
| `primary-soft` | `#EEF2FF` | 선택·강조 배경 |
| `success` | `#16A34A` | 연결·성공 |
| `warning` | `#D97706` | 주의·재연결 |
| `error` | `#DC2626` | 실패·위험 행동 |

- 한 화면의 주요 강조 색상은 `primary` 하나다.
- 상태는 색상뿐 아니라 아이콘, 텍스트, accessible label을 함께 사용한다.
- 상태색을 넓은 장식 배경으로 사용하지 않는다.

### Typography

- Font stack: `Inter`, `Pretendard`, `-apple-system`, `BlinkMacSystemFont`,
  `"Segoe UI"`, `sans-serif`
- 페이지 제목: 20~24px
- 패널 제목: 16~18px
- 일반 본문: 14~16px
- 메시지 내용: 최소 14px
- 보조 정보: 12~13px
- 버튼: 14px
- 긴 메시지와 닉네임은 안전하게 줄바꿈 또는 말줄임 처리한다.

### Spacing and layout rhythm

- 4px 기반 scale: 4, 8, 12, 16, 20, 24, 32px
- 임의의 일회성 간격을 만들기 전에 scale의 가장 가까운 값을 사용한다.
- Skeleton은 실제 영역과 같은 크기를 차지해 layout shift를 줄인다.

### Shape, radius, elevation

- 작은 요소: 6px
- 입력과 버튼: 8px
- 카드: 10~12px
- 메시지 말풍선: 14~18px
- 아바타: 원형
- 구분은 얇은 border가 기본이며 shadow는 Dialog·떠 있는 도구에만 최소 적용한다.

### Motion

- 허용: Dialog, Toast, Dropdown, 새 메시지, typing dots
- 지속시간: 150~250ms
- 금지: 화면 전체 이동, 반복 bounce, 지속적 배경 움직임, 입력을 막는 transition
- `prefers-reduced-motion`에서 비필수 motion을 제거한다.

### Imagery and iconography

- 아이콘은 Lucide React 하나만 사용한다.
- 빈 상태는 과도한 일러스트 대신 단순한 Message Circle 계열 아이콘을 사용한다.
- 프로필 이미지가 없으면 닉네임 첫 글자와 사용자 ID 기반 결정적 색상을 쓴다.
- 모든 아이콘 버튼은 accessible name과 Tooltip을 갖되 중요한 의미를 Tooltip에만
  두지 않는다.

## Components

### Existing components to reuse

- 현재 구현된 UI 컴포넌트는 없다.
- 구현 후 공통 컴포넌트와 토큰을 재사용하며 페이지별 변형을 새로 복제하지
  않는다.

### New and changed components

- Common:
  - `Avatar`, `UserAvatar`, `Button`, `Input`, `StatusBadge`
  - `EmptyState`, `ErrorState`, `LoadingSpinner`, 영역별 `Skeleton`
- Layout:
  - `AppLayout`, `GlobalSidebar`, `MobileHeader`, `ResponsiveChatLayout`
- Chat room:
  - `ChatRoomList`, `ChatRoomListItem`, `ChatRoomSearch`
  - `CreateChatRoomDialog`, `ChatRoomEmptyState`
- Chat:
  - `ChatHeader`, `MessageList`, `MessageGroup`, `MessageBubble`
  - `MessageStatus`, `MessageInput`, `NewMessageButton`, `DateDivider`
  - `TypingIndicator`, `ConnectionStatusBanner`
- Member:
  - `MemberList`, `MemberListItem`, `MemberDrawer`
- Development-only:
  - `SocketDebugPanel`

### Variants and states

- Button: primary, secondary, ghost, destructive; loading and disabled
- Input: default, focus, invalid, disabled
- Status badge/banner: connected, connecting, reconnecting, disconnected, error
- Message: own/other, grouped/first, sending/sent/failed
- Empty/error: no rooms, no selection, no messages, no results, server error
- Dialog: create room, leave room, delete failed local message, logout

### Component behavior contracts

- Auth forms:
  - label과 입력을 연결하고 field-level validation을 표시한다.
  - Enter 제출, password show/hide, submitting 중 중복 제출 방지를 지원한다.
- Chat room list:
  - 클라이언트 이름 검색을 제공한다.
  - 로딩 시 최소 5개 Skeleton을 표시한다.
  - 선택 항목은 `primary-soft`로 구분한다.
  - 마지막 메시지·시간·unread·접속자 수는 실제 API 데이터가 있을 때만 표시한다.
- Create room:
  - 이름 2~30자, submitting 중 중복 클릭 방지
  - 성공 시 닫기 → 목록 반영 → 방 이동 → Toast
  - 방 설명은 서버 계약에 없으므로 v1에 입력을 노출하지 않는다.
- Chat header:
  - 방 이름, 실제로 제공되는 참여자/접속 정보, 연결 상태, 옵션을 표시한다.
  - 방 나가기는 destructive 확인 Dialog를 사용한다.
- Message group:
  - 동일 발신자, 5분 이내, 같은 날짜면 연속 그룹으로 처리한다.
  - 그룹화 로직은 순수 utility와 단위 테스트로 분리한다.
- Message bubble:
  - 타인 메시지는 왼쪽, 아바타·닉네임과 함께 표시한다.
  - 내 메시지는 오른쪽, 반복 프로필 없이 상태를 표시한다.
  - 최대 폭은 desktop 65%, mobile 80%다.
  - 사용자 HTML을 직접 렌더링하지 않는다.
  - URL은 안전한 parser를 거쳐 `target="_blank"`, `rel="noopener noreferrer"`로
    렌더링한다.
- Message input:
  - 1줄에서 최대 5줄까지 자동 증가 후 내부 스크롤
  - Enter 전송, Shift+Enter 줄바꿈
  - 빈 문자열·공백만 있는 문자열 금지, 최대 2,000자
  - 제한 근처에서 글자 수를 표시한다.
  - Socket 미연결 또는 빈 메시지일 때 전송 버튼을 비활성화한다.
  - ACK 대기 중에도 다음 메시지 작성은 허용한다.
- Member list:
  - 온라인·오프라인을 그룹화하고 색상과 텍스트/label을 함께 사용한다.
  - desktop은 우측 Drawer/Dialog, mobile은 full-screen 또는 bottom Sheet다.

### Token and component ownership

- Tailwind theme: color, font, spacing, radius, motion token의 단일 소유자
- `components/common`: 공통 primitive와 상태 표현
- feature component: 도메인 조합 및 레이아웃
- Page: 라우팅과 화면 조합
- Hook/container: REST 조회, Socket 구독, 캐시 갱신
- Utility: grouping, date format, avatar color, socket status 변환
- 한 컴포넌트에 API, Socket, 전역 상태, 렌더링을 모두 넣지 않는다.

## Accessibility

- Target standard: WCAG 2.1 AA 수준을 목표로 한다.
- Keyboard and focus:
  - 모든 핵심 행동을 키보드로 수행한다.
  - focus ring을 제거하지 않는다.
  - Dialog/Dropdown은 Radix 또는 shadcn/ui의 접근성 primitive를 우선 사용한다.
  - Dialog는 focus trap, 초기 focus, 종료 후 trigger focus 복귀를 보장한다.
  - 메시지 입력의 Enter/Shift+Enter 계약을 테스트한다.
- Contrast and readability:
  - 텍스트·아이콘·상태의 대비를 검사한다.
  - 메시지는 최소 14px이며 상태를 색상만으로 표현하지 않는다.
- Screen-reader semantics:
  - 아이콘 버튼에 `aria-label`을 제공한다.
  - form label과 error description을 연결한다.
  - 오류·연결 상태는 적절한 role 또는 `aria-live`를 사용한다.
  - 새 메시지마다 공격적인 live announcement를 반복하지 않는다.
- Reduced motion and sensory considerations:
  - reduced motion 선호 시 typing dots와 transition을 축소하거나 제거한다.
  - spinner만으로 상태를 설명하지 않고 텍스트를 병기한다.

## Responsive behavior

- Supported breakpoints/devices:
  - 375px: mobile 기준 검증
  - 768px: mobile/tablet 경계
  - 1024px: tablet/desktop 경계
  - 1440px: 넓은 desktop
- Layout adaptations:
  - desktop: 전역 사이드바 + 목록 + 채팅
  - tablet: 목록 + 채팅, 전역 메뉴 축소/통합
  - mobile: 목록과 채팅을 route/state 전환하며 한 화면씩 표시
  - 입력창은 모바일 키보드와 safe-area에 가려지지 않아야 한다.
  - 참여자 UI는 좁은 화면에서 full-screen 또는 bottom Sheet로 전환한다.
- Touch and hover differences:
  - hover 없이도 선택·상태를 이해한다.
  - 터치 대상은 충분한 크기를 확보한다.
  - hover-only action은 focus와 명시적 menu trigger로도 접근한다.

## Interaction states

### Loading

- 방 목록, 헤더, 메시지, 참여자 영역별 Skeleton을 사용한다.
- 앱 전체를 하나의 spinner로 가리지 않는다.
- Socket 연결 중에는 콘텐츠를 유지하고 얇은 상태 banner를 표시한다.

### Empty

- No room: “아직 참여한 채팅방이 없습니다.”와 만들기/찾아보기 행동
- No selection: “대화를 시작해보세요.”와 목록 선택 안내
- No message: “아직 메시지가 없습니다.”와 첫 메시지 안내
- No search result: “검색 결과가 없습니다.”와 검색어 변경 안내
- 백엔드가 제공하지 않는 “찾아보기” API가 없다면 버튼을 숨기거나 현재
  참여 가능한 방 목록으로 연결하고 작동하지 않는 CTA는 두지 않는다.

### Error

- 인증 실패: field/form 오류와 재입력 안내
- REST 실패: 영역 내 오류와 다시 시도 버튼
- Socket error: 연결 실패 설명과 재연결 버튼
- Message failed: 경고 아이콘, 설명, 동일 `clientMessageId` 재전송 메뉴
- 오류를 console에만 남기지 않는다.

### Success

- 로그인, 방 생성·참여·나가기, 연결 복구, DB sync 완료에 Toast를 사용한다.
- 보고 있는 실시간 메시지에는 Toast를 사용하지 않는다.
- 모바일 Toast는 고정 입력창과 겹치지 않는다.

### Disabled

- 제출 중 form action, 빈 메시지, Socket 미연결 전송, 미구현 기능을 비활성화한다.
- 미구현 추가 기능 버튼은 의미 없이 노출하지 않고 숨기는 것을 우선한다.

### Offline and slow network

- States: `CONNECTING`, `CONNECTED`, `RECONNECTING`, `DISCONNECTED`, `ERROR`
- Connected: header의 작은 success dot + “실시간 연결됨” label/Tooltip
- Reconnecting: 콘텐츠를 유지한 채 “다시 연결하는 중” banner와 progress icon
- Error: 원인에 맞는 문구와 retry
- Recovery 완료:
  - CSR 성공: “연결이 복구되었습니다.”
  - DB sync: “누락된 메시지를 동기화했습니다.”
- 전송 버튼은 미연결 중 비활성화한다.

### Message lifecycle

- `SENDING`: 즉시 낙관적 표시, 약한 투명도와 progress icon
- `SENT`: 서버 ID/시간 반영, 절제된 check 표시 가능
- `FAILED`: error icon, “전송하지 못했습니다.”, 다시 보내기/로컬 삭제
- ACK와 `message:created` 순서가 달라도 `id`/`clientMessageId`로 하나로 병합한다.

### Scroll

- 첫 진입은 최신 메시지로 이동한다.
- 사용자가 하단 근처면 새 메시지 수신 시 자동 스크롤한다.
- 과거를 읽는 중이면 위치를 유지하고 “새 메시지 N개” 버튼을 표시한다.
- 내 메시지 전송 시 하단으로 이동한다.
- 하단에서 멀어지면 명시적인 아래로 이동 버튼을 제공한다.
- 이전 메시지를 prepend할 때 scroll offset을 보정한다.
- 위 방향 pagination이 v1 API 범위에 없다면 확장 가능한 구조만 준비하고
  작동하지 않는 로딩 UI는 노출하지 않는다.

### Typing and presence

- typing 영역은 고정 최소 높이를 가져 layout shift를 막는다.
- 한 명: “민수님이 입력 중입니다.”
- 두 명: “민수님과 지수님이 입력 중입니다.”
- 세 명 이상: “민수님 외 N명이 입력 중입니다.”
- 본인의 typing 이벤트는 표시하지 않는다.
- presence는 header count와 member list를 같은 실시간 상태에서 파생한다.

## Content voice

- Tone: 친근하고 간결하며 문제 해결 중심
- Terminology:
  - 사용자 UI: “연결됨”, “다시 연결하는 중”, “동기화 완료”
  - 개발 패널: `Socket ID`, `Namespace`, `Room`, `recovered`, `messageId`
  - 내부 상태 상수는 UI에서 그대로 노출하지 않고 자연어로 변환한다.
- Microcopy rules:
  - 무엇이 발생했고 사용자가 무엇을 할 수 있는지 함께 쓴다.
  - 기술 오류·stack·SQL 내용을 노출하지 않는다.
  - 성공 문구는 짧고 반복적으로 방해하지 않는다.
  - 위험 Dialog는 결과를 구체적으로 설명하고 “취소”를 안전한 기본값으로 둔다.

## State and data ownership

- Server state — TanStack Query:
  - 채팅방 목록·정보, 기존 메시지, 참여자 목록
- Realtime state — Socket layer와 Query cache:
  - 연결·복구 상태, 실시간 메시지, typing, online users
  - 수신 메시지는 가능한 한 Query message cache에 병합한다.
- UI state — local component state:
  - Dialog, Dropdown, message draft, mobile navigation, search query
- Deduplication:
  - persisted message는 server `id`
  - optimistic/retry reconciliation은 `clientMessageId`
  - React Query cache와 별도 배열을 이중 진실 공급원으로 만들지 않는다.
- 마지막 선택 방 ID는 local storage에 저장할 수 있다. 접근 권한이 없으면
  삭제하고 첫 방 또는 빈 화면으로 이동한다.

## Socket-to-UI contract

- `connect`:
  - `CONNECTED`, header 갱신, recovery 여부 판별
  - 미복구 시 Room 재입장과 DB sync
- `disconnect`:
  - `RECONNECTING` 또는 `DISCONNECTED`, banner, send disabled
- `connect_error`:
  - 인증 오류는 토큰 폐기 후 로그인 이동
  - 일반 오류는 retry UI
- `message:created`:
  - ID와 `clientMessageId` 중복 제거 후 cache 병합
  - scroll proximity에 따라 자동 이동 또는 new-message affordance
- `typing:updated`:
  - 본인 제외 typing 집합 갱신
- `presence:updated`:
  - online 집합, header count, member list를 함께 갱신

## Development debug panel

- `import.meta.env.DEV === true`에서만 렌더링한다.
- 우측 하단의 작은 개발 도구 trigger로 연다.
- 표시:
  - Socket 상태와 ID
  - Namespace와 현재 Room
  - recovered 여부와 재연결 횟수
  - 마지막 message ID와 sync 시간
  - typing 및 online 사용자
- 제어:
  - Socket disconnect/reconnect
  - 현재 Room 재입장
  - message sync 실행
  - debug log 초기화
- 운영 build에서 tree-shaking 또는 명시적 조건으로 노출되지 않게 검증한다.

## Implementation constraints

- Framework/styling system:
  - React, TypeScript, Vite, React Router, TanStack Query, socket.io-client
  - Tailwind CSS만 기본 styling으로 사용하고 CSS-in-JS를 혼합하지 않는다.
  - shadcn/ui/Radix는 Dialog, Dropdown, Tooltip, Toast 등 접근성 primitive에
    제한적으로 사용한다.
  - 아이콘은 Lucide React만 사용한다.
- Design-token constraints:
  - 색상·간격·radius를 Tailwind 의미 토큰으로 관리한다.
  - 긴 inline style과 컴포넌트별 반복 hex를 금지한다.
- Performance constraints:
  - 메시지 수신이 전체 앱 리렌더링을 유발하지 않도록 경계를 분리한다.
  - scroll 측정과 typing 이벤트는 throttle/debounce한다.
  - 긴 목록은 실제 필요가 확인될 때 virtualization을 고려하되 선제 도입하지
    않는다.
- Compatibility constraints:
  - 최신 안정 브라우저의 desktop/mobile을 지원한다.
  - mobile viewport, dynamic keyboard, safe area를 검증한다.
- Test and screenshot expectations:
  - Testing Library 기반 컴포넌트·상호작용 테스트
  - 가능하면 `jest-axe` 또는 `axe-core` 접근성 검사
  - viewport: 375, 768, 1024, 1440px
  - 로그인, 방 목록, 채팅, 전송 상태, 재연결, 모바일, debug panel을 수동 또는
    E2E screenshot 대상으로 유지한다.

## Implementation order

1. Tailwind와 디자인 토큰
2. 공통 Button, Input, Avatar, Badge
3. 로그인·회원가입
4. Desktop App Layout
5. Mobile responsive layout
6. 채팅방 목록과 검색
7. 방 생성 Dialog
8. 채팅 header
9. 메시지 목록·group·bubble
10. 메시지 입력
11. 메시지 전송 상태와 reconciliation
12. 연결 상태 banner
13. typing
14. presence와 Member Drawer
15. scroll UX
16. empty, error, Skeleton
17. Toast와 confirmation Dialog
18. 개발용 Socket debug panel
19. 컴포넌트·상호작용 테스트
20. 반응형·접근성·시각 검증

각 단계에서 typecheck, ESLint, 관련 테스트, desktop/mobile 확인, 접근성 검사를
수행하고 결과를 기록한다.

## UI acceptance checklist

- [ ] 가입 또는 로그인할 수 있다.
- [ ] 방 목록을 확인하고 검색할 수 있다.
- [ ] 방을 생성·선택·참여·나갈 수 있다.
- [ ] 이전 메시지를 읽고 새 메시지를 보낸다.
- [ ] SENDING, SENT, FAILED를 시각적·비시각적으로 구분한다.
- [ ] 실패 메시지를 동일 `clientMessageId`로 재전송한다.
- [ ] 상대 메시지, typing, online presence가 실시간 반영된다.
- [ ] 단절·재연결·CSR·DB sync 결과가 구분된다.
- [ ] 과거 메시지를 읽는 중 새 메시지 버튼이 나타난다.
- [ ] 모바일에서 목록과 채팅을 자연스럽게 이동한다.
- [ ] loading, empty, error, success, disabled 상태가 구현된다.
- [ ] 개발 환경에서 Socket 상세와 복구 제어를 확인한다.
- [ ] 주요 흐름과 접근성을 자동화 테스트로 검증한다.

## Open questions

- [ ] 회원가입 성공 후 자동 로그인할지 로그인 화면으로 이동할지 결정
  / Product / 인증 UX와 token 처리에 영향
- [ ] `GET /chat-rooms`가 참여 중인 방만 반환하는지 참여 가능한 전체 방을
  반환하는지 확정 / Backend contract / “찾아보기” CTA에 영향
- [ ] 참여자 전체 목록과 참여자 수를 제공할 REST 계약이 필요한지 확정
  / Backend contract / Member Drawer와 header 정보에 영향
- [ ] 마지막 메시지, unread count, 마지막 메시지 시간을 v1 API에 추가할지 확정
  / Scope owner / 목록 item 정보 밀도에 영향; 미제공 시 숨김
- [ ] 과거 메시지의 위 방향 pagination을 v1에 포함할지 확정
  / Scope owner / scroll architecture에 영향; 현재 API는 after cursor만 명시
- [ ] UI 자동화 도구와 시각 screenshot 기준을 프로젝트 scaffold 시 확정
  / Frontend / 검증 명령과 CI에 영향

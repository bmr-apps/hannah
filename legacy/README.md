# legacy — 지금 Netlify 에서 쓰는 원본 화면

이 폴더의 `index.html`, `cleaning_duty_3.html` 은 **지금 학교에서 쓰는 Netlify 버전 그대로**입니다
(Firebase 접속 설정값만 지움). BMR APPS 화면은 이 원본을 자동 변환해서 만듭니다.

## 원본을 고쳤을 때 (2027년 2월까지)

Netlify 쪽 원본을 고쳤다면, 고친 파일이 있는 폴더를 넣어 아래 한 줄을 실행하고 커밋·푸시하면
BMR APPS 화면도 똑같이 바뀝니다.

```
node scripts/port-legacy.mjs --import "원본 폴더 경로"
```

- 루트의 `index.html`, `cleaning_duty_3.html` 과 `src/generated/` 는 **자동 생성 파일**이라 직접 고치지 않습니다.
- 데이터는 Firebase 와 같은 모양으로 `hannah.rtdb` 표에 들어 있습니다(`src/runtime/rtdb.js`, `supabase/migrations/20261208100000_create_rtdb_store.sql`).

## 무엇이 달라지나

| 원본 (Netlify) | BMR APPS |
|---|---|
| Firebase Realtime Database | Supabase `hannah.rtdb` (화면 코드는 그대로, `src/runtime/rtdb.js` 가 대신 처리) |
| 관리자 비밀번호 | 학교 구글 계정 로그인 + 관리자 목록 (이 앱 개발자는 항상 관리자) |
| Tailwind·엑셀 라이브러리 CDN | 함께 빌드 / 같은 주소(`vendor/`) |
| 인라인 `onclick`·`style` | `data-onclick`·`data-style` 로 바꿔 `src/runtime/compat.js` 가 처리 (CSP 준수) |

학생은 지금처럼 로그인 없이 이름·비밀번호로 강의실·크롬북 신청과 성경읽기를 합니다.
누구나 쓸 수 있는 칸: 예약(bookings, archivedBookings)·크롬북 신청·성경읽기. 나머지는 관리자만 저장할 수 있습니다.

## 데이터 옮기기

관리자로 로그인 → 관리자 대시보드 맨 아래 **"Firebase 데이터 가져오기"** 에서
Firebase 콘솔의 Realtime Database → ⋮ → "JSON 내보내기" 파일을 고릅니다. Firebase 는 읽기만 하므로 바뀌지 않습니다.
3월 전환 직전에 한 번 더 가져오면 최신 데이터로 맞춰집니다.

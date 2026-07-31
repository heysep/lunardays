# 음력 달력 — 제출 정보

| 항목 | 값 |
|---|---|
| appName | `lunardays` |
| displayName | 음력 달력 |
| primaryColor | `#7A3EDB` |
| 아이콘 | `assets/icon-600.png` (600×600, 각진 정사각형) — 콘솔 업로드 후 URL을 `granite.config.ts` `brand.icon`에 반영 |
| 권한 | 없음 (`permissions: []`) |
| 데이터 | localStorage만 사용(`lunardays.` 프리픽스), 네트워크 호출 없음 |
| 광고 | 배너 1개 (`VITE_AD_GROUP_ID` 주입 시에만 렌더) |

## 심사용 테스트 시나리오

1. 앱 실행 → "변환" 탭에서 연도 2026 / 월 2 / 일 17 입력 → "음력 2026년 1월 1일"(설날) 표시 확인
2. "음력 → 양력" 선택 → 2025 / 8 / 15 입력 → "2025년 10월 6일 (월)"(추석) 표시 확인
3. 같은 화면에서 월 6, 일 1 입력 후 "윤달이에요" 체크 → "윤6월" 표기 확인 (2025년은 윤6월 존재)
4. 연도를 2026으로 바꾸면 "윤6월이 없어요" 안내 확인 (윤달 없는 해 방어)
5. "결과 복사하기" → 결과 문구 + `intoss://lunardays` 링크가 클립보드에 복사됨
6. "기념일" 탭 → 이름 "어머니 생신", 음력 월 8 / 일 15 입력 → "기념일 추가" → 올해(다가오는) 양력 날짜와 D-day 표시 확인
7. 앱 재실행 → 저장된 기념일 유지 확인

## 제출 전 체크리스트

- [ ] `git status --short` 비어 있음
- [ ] `brand.icon`이 콘솔 업로드본의 `https://static.toss.im/...` URL
- [ ] `brand.displayName` = 콘솔 등록명과 문자 단위 동일
- [ ] `npx tsc -b --noEmit` / `npx vitest run` / `node scripts/e2e-smoke.mjs` / `npx vite build` 전부 통과

## 음력 데이터 출처

한국천문연구원(KASI) 표준 음력 데이터(`korean-lunar-calendar` 패키지)에서 추출한
컴팩트 테이블(`src/core/lunar.ts`)을 내장. 커버 범위: 양력 1950-01-01 ~ 2050-12-31.
설날·추석 5개 연도 대조 및 전 구간 왕복 변환 스윕 테스트 포함.

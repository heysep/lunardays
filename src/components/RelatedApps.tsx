// 다른 미니앱으로 이어 주는 링크 블록 — 모든 토스 미니앱에서
// src/components/RelatedApps.tsx 로 복사해 사용한다(RelatedApps.css도 함께).
//
// 배치 규칙: 화면 맨 아래, <BannerAd> 바로 위. BannerAd는 sticky라 항상 마지막 요소여야 한다.
// 링크 규칙: 관련 있는 앱만 2~3개. 무작위 나열은 광고처럼 보인다.
import { getOperationalEnvironment, openURL } from '@apps-in-toss/web-framework';
import './RelatedApps.css';

/**
 * 딥링크 이름(= 각 앱 granite.config.ts의 appName) → 표시 이름/설명.
 *
 * 두 가지를 반드시 지킬 것:
 * 1. `name`은 대상 앱 granite.config.ts의 `displayName`을 그대로 옮긴 값이다. 추측 금지.
 * 2. **이미 배포된(콘솔 status: OPEN) 앱만 넣는다.** 심사 중(PREPARE)인 앱은 appName이
 *    맞아도 intoss:// 링크가 열리지 않는다 — 오타와 똑같이 죽은 링크가 된다.
 *    새 앱이 출시되면 그때 여기에 추가한다.
 */
export const APP_LABELS = {
  albapaycalc: { name: '알바비 계산기', desc: '시급으로 주휴수당까지 계산' },
  awardmaker: { name: '상장 만들기', desc: '이름 넣어 상장 만들기' },
  compoundinterestcalculator: { name: '은퇴 계산기', desc: '복리로 굴렸을 때 모이는 돈' },
  dailytaro: { name: '오늘의 타로', desc: '카드 한 장으로 보는 오늘' },
  datecalc: { name: '디데이 메이트', desc: '기념일과 디데이 한 번에' },
  dividendcalendar: { name: '배당 캘린더', desc: '배당금 들어오는 날 정리' },
  earningscalendar: { name: '실적캘린더', desc: '종목별 실적 발표 일정' },
  elecbill: { name: '전기요금 미리보기', desc: '이번 달 전기요금 어림잡기' },
  gudokkeeper: { name: '구독 관리', desc: '매달 나가는 구독료 정리' },
  jeokgeummate: { name: '적금 메이트', desc: '적금 만기 금액 계산' },
  leaveplanner: { name: '공휴일 달력', desc: '연차 붙여 쉬는 날 늘리기' },
  lunardays: { name: '음력 달력', desc: '양력과 음력 날짜 바꿔 보기' },
  mannaiclock: { name: '만나이 계산기', desc: '만·연·한국 나이 계산' },
  moimsplitter: { name: '모임 정산해', desc: '모임 회비 나눠 계산' },
  mujichul: { name: '무지출 챌린지', desc: '안 쓴 날 기록하기' },
  mydailyfortune: { name: '오늘의 운세', desc: '하루 운세 간단히 보기' },
  mynetpay: { name: '연봉 실수령액', desc: '세금 떼고 남는 월급 계산' },
  mywatercheck: { name: '물 챌린지', desc: '하루 마신 물 기록하기' },
  namegunghap: { name: '이름 궁합', desc: '두 사람 이름으로 보는 궁합' },
  percentcalc: { name: '퍼센트 계산', desc: '할인율과 증감률 계산' },
  sleepcycle: { name: '꿀잠 사이클', desc: '수면 주기로 잘 시간 찾기' },
  sobitype: { name: '소비유형 테스트', desc: '내 돈 쓰는 성향 알아보기' },
  tripbudget: { name: '여행 예산 플래너', desc: '여행 경비 미리 계획하기' },
} as const;

export type RelatedAppKey = keyof typeof APP_LABELS;

/**
 * 토스 앱(또는 샌드박스) 안에서 실행 중인가.
 * 밖(일반 브라우저)에서는 브릿지 상수가 없어 getOperationalEnvironment()가 동기로 throw한다.
 * false면 블록 자체를 그리지 않는다 — 딥링크가 안 열리는 곳에 죽은 링크를 두지 않기 위함.
 */
function inTossApp(): boolean {
  try {
    const env = getOperationalEnvironment();
    return env === 'toss' || env === 'sandbox';
  } catch {
    return false;
  }
}

/** 딥링크 열기. 실패는 조용히 흡수한다(링크가 안 열려도 앱은 그대로). */
function openApp(appName: string): void {
  try {
    void Promise.resolve(openURL(`intoss://${appName}`)).catch((error: unknown) => {
      console.error(error);
    });
  } catch (error) {
    console.error(error);
  }
}

export interface RelatedAppsProps {
  /** 이어 줄 앱들. 관련 있는 것만 2~3개. */
  apps: readonly RelatedAppKey[];
  /** 이 앱의 appName(src/config.ts APP_NAME). 자기 자신은 목록에서 자동으로 빠진다. */
  currentAppName: string;
  title?: string;
}

export function RelatedApps({ apps, currentAppName, title = '이런 앱도 있어요' }: RelatedAppsProps) {
  const items = apps.filter((key) => key !== currentAppName);
  if (items.length === 0 || !inTossApp()) return null;

  return (
    <section className="ra">
      <h2 className="ra-title">{title}</h2>
      <div className="ra-list">
        {items.map((key) => (
          <button key={key} type="button" className="ra-item" onClick={() => openApp(key)}>
            <span className="ra-text">
              <span className="ra-name">{APP_LABELS[key].name}</span>
              <span className="ra-desc">{APP_LABELS[key].desc}</span>
            </span>
            <svg
              className="ra-arrow"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        ))}
      </div>
    </section>
  );
}

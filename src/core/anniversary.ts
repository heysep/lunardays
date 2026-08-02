/**
 * 음력 기념일(생신·제사) — 올해 양력 날짜와 D-day 계산. 순수 함수.
 * 저장 스키마는 App에서 localStorage `lunardays.annivs`로 관리.
 */
import { lunarToSolar, type SolarDate } from './lunar';

export type AnnivType = 'birthday' | 'memorial' | 'etc';

export interface Anniversary {
  id: string;
  name: string;
  /** 음력 월 */
  month: number;
  /** 음력 일 */
  day: number;
  isLeap: boolean;
  type: AnnivType;
}

export interface Occurrence {
  solar: SolarDate;
  /** 오늘 기준 D-day (0 = 오늘, 양수 = 앞으로 n일) */
  dday: number;
  /** 윤달 기념일인데 해당 연도에 윤달이 없어 평달로 대체했는지 */
  fallback: boolean;
  /** 음력 30일 기념일인데 그 해가 소월(29일)이라 29일로 당겨졌는지 */
  dayAdjusted: boolean;
}

const MS_PER_DAY = 86400000;

function utc(s: SolarDate): number {
  return Date.UTC(s.year, s.month - 1, s.day);
}

/**
 * 오늘(포함) 이후 가장 가까운 발생일. 윤달 기념일은 그 해에 윤달이 없으면
 * 평달 같은 날로 대체(관례). 음력 30일 기념일이 소월(29일)인 해에는 29일로 대체.
 */
export function nextOccurrence(a: Anniversary, today: SolarDate): Occurrence | null {
  const todayUtc = utc(today);
  for (let ly = today.year - 1; ly <= today.year + 1; ly++) {
    const cands: {
      l: { year: number; month: number; day: number; isLeap: boolean };
      fb: boolean;
      adj: boolean;
    }[] = [];
    for (const day of [a.day, a.day - 1]) {
      if (day < 1) continue;
      const adj = day !== a.day;
      cands.push({ l: { year: ly, month: a.month, day, isLeap: a.isLeap }, fb: false, adj });
      if (a.isLeap) cands.push({ l: { year: ly, month: a.month, day, isLeap: false }, fb: true, adj });
    }
    for (const c of cands) {
      const s = lunarToSolar(c.l);
      if (s === null) continue;
      const diff = Math.round((utc(s) - todayUtc) / MS_PER_DAY);
      if (diff >= 0) return { solar: s, dday: diff, fallback: c.fb, dayAdjusted: c.adj };
    }
  }
  return null;
}

export function formatDday(dday: number): string {
  return dday === 0 ? 'D-DAY' : `D-${dday}`;
}

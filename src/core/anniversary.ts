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

// 음력 명절(세시풍속) — 기존 import 줄을 건드리지 않고 필요한 함수만 따로 가져온다.
import { lunarMonthDays, solarToLunar } from './lunar';

/** 음력 날짜가 고정된 세시 명절. day가 -1이면 그 달의 마지막 날(그믐). */
const FOLK_DEFS: { name: string; month: number; day: number; note: string }[] = [
  { name: '설날', month: 1, day: 1, note: '음력 새해 첫날' },
  { name: '정월대보름', month: 1, day: 15, note: '새해 첫 보름달' },
  { name: '삼짇날', month: 3, day: 3, note: '제비가 돌아온다는 봄날' },
  { name: '초파일', month: 4, day: 8, note: '부처님 오신 날' },
  { name: '단오', month: 5, day: 5, note: '수릿날' },
  { name: '유두', month: 6, day: 15, note: '동쪽 물에 머리를 감던 날' },
  { name: '칠석', month: 7, day: 7, note: '견우와 직녀' },
  { name: '백중', month: 7, day: 15, note: '백가지 곡식이 익는 날' },
  { name: '추석', month: 8, day: 15, note: '한가위' },
  { name: '중양절', month: 9, day: 9, note: '국화가 피는 날' },
  { name: '섣달그믐', month: 12, day: -1, note: '음력 한 해의 마지막 날' },
];

export interface FolkDay {
  name: string;
  note: string;
  /** 예: 음력 1월 15일 */
  lunarLabel: string;
  solar: SolarDate;
  dday: number;
}

/**
 * 오늘(포함)부터 앞으로 1년 안에 오는 음력 명절.
 * 절기(태양 기준)와 달리 음력 날짜가 고정된 날들이라 해마다 양력 날짜가 크게 움직인다.
 * 변환 범위(1950~2050) 밖이라 양력 날짜를 못 구하는 항목은 조용히 건너뛴다.
 */
export function upcomingFolkDays(today: SolarDate, withinDays = 366): FolkDay[] {
  const lt = solarToLunar(today);
  if (lt === null) return [];
  const out: FolkDay[] = [];
  for (const ly of [lt.year, lt.year + 1]) {
    for (const def of FOLK_DEFS) {
      const day = def.day === -1 ? lunarMonthDays(ly, def.month, false) : def.day;
      if (day <= 0) continue;
      const solar = lunarToSolar({ year: ly, month: def.month, day, isLeap: false });
      if (solar === null) continue;
      const dday = Math.round((utc(solar) - utc(today)) / MS_PER_DAY);
      if (dday < 0 || dday > withinDays) continue;
      out.push({
        name: def.name,
        note: def.note,
        lunarLabel: `음력 ${def.month}월 ${day}일`,
        solar,
        dday,
      });
    }
  }
  return out.sort((a, b) => a.dday - b.dday);
}

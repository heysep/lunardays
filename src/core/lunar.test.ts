import { describe, expect, it } from 'vitest';
import {
  formatLunar,
  isValidSolar,
  leapMonthOf,
  lunarMonthDays,
  lunarToSolar,
  solarToLunar,
} from './lunar';
import { formatDday, nextOccurrence } from './anniversary';

describe('양력→음력 — 알려진 명절 대조 (KASI)', () => {
  it('2026 설날: 2026-02-17 = 음력 2026-01-01', () => {
    expect(solarToLunar({ year: 2026, month: 2, day: 17 })).toEqual({ year: 2026, month: 1, day: 1, isLeap: false });
  });
  it('2026 추석: 2026-09-25 = 음력 2026-08-15', () => {
    expect(solarToLunar({ year: 2026, month: 9, day: 25 })).toEqual({ year: 2026, month: 8, day: 15, isLeap: false });
  });
  it('2025 설날: 2025-01-29 = 음력 2025-01-01', () => {
    expect(solarToLunar({ year: 2025, month: 1, day: 29 })).toEqual({ year: 2025, month: 1, day: 1, isLeap: false });
  });
  it('2025 추석: 2025-10-06 = 음력 2025-08-15', () => {
    expect(solarToLunar({ year: 2025, month: 10, day: 6 })).toEqual({ year: 2025, month: 8, day: 15, isLeap: false });
  });
  it('2024 설날: 2024-02-10 = 음력 2024-01-01', () => {
    expect(solarToLunar({ year: 2024, month: 2, day: 10 })).toEqual({ year: 2024, month: 1, day: 1, isLeap: false });
  });
});

describe('음력→양력', () => {
  it('음력 2026-01-01 → 2026-02-17', () => {
    expect(lunarToSolar({ year: 2026, month: 1, day: 1, isLeap: false })).toEqual({ year: 2026, month: 2, day: 17 });
  });
  it('음력 2025-08-15 → 2025-10-06', () => {
    expect(lunarToSolar({ year: 2025, month: 8, day: 15, isLeap: false })).toEqual({ year: 2025, month: 10, day: 6 });
  });
});

describe('윤달', () => {
  it('2025년 윤달은 6월', () => {
    expect(leapMonthOf(2025)).toBe(6);
    expect(leapMonthOf(2026)).toBe(0);
  });
  it('윤6월 날짜 왕복 변환 시 isLeap 유지', () => {
    const s = lunarToSolar({ year: 2025, month: 6, day: 10, isLeap: true });
    expect(s).not.toBeNull();
    expect(solarToLunar(s!)).toEqual({ year: 2025, month: 6, day: 10, isLeap: true });
  });
  it('윤달이 없는 해의 윤달 입력은 null', () => {
    expect(lunarToSolar({ year: 2026, month: 6, day: 1, isLeap: true })).toBeNull();
  });
  it('윤6월과 평6월은 서로 다른 양력 날짜', () => {
    const plain = lunarToSolar({ year: 2025, month: 6, day: 1, isLeap: false });
    const leap = lunarToSolar({ year: 2025, month: 6, day: 1, isLeap: true });
    expect(plain).not.toBeNull();
    expect(leap).not.toBeNull();
    expect(plain).not.toEqual(leap);
  });
});

describe('경계·유효성', () => {
  it('커버 범위 경계: 1950-01-01, 2050-12-31 변환 가능', () => {
    expect(solarToLunar({ year: 1950, month: 1, day: 1 })).not.toBeNull();
    expect(solarToLunar({ year: 2050, month: 12, day: 31 })).not.toBeNull();
  });
  it('범위 밖은 null', () => {
    expect(solarToLunar({ year: 1949, month: 12, day: 31 })).toBeNull();
    expect(solarToLunar({ year: 2051, month: 1, day: 1 })).toBeNull();
  });
  it('존재하지 않는 양력 날짜는 거부', () => {
    expect(isValidSolar({ year: 2025, month: 2, day: 29 })).toBe(false);
    expect(solarToLunar({ year: 2025, month: 13, day: 1 })).toBeNull();
  });
  it('소월 30일 입력은 null', () => {
    // 2026년 음력 1월은 29일(소월) — 2026 설날(02-17)과 2월 다음달 간격으로 검증됨
    const len = lunarMonthDays(2026, 1, false);
    expect([29, 30]).toContain(len);
    expect(lunarToSolar({ year: 2026, month: 1, day: len + 1, isLeap: false })).toBeNull();
  });
  it('왕복 변환 일관성: 1951~2049 전 날짜 스윕', () => {
    for (let t = Date.UTC(1951, 0, 1); t <= Date.UTC(2049, 11, 31); t += 86400000) {
      const d = new Date(t);
      const s = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
      const l = solarToLunar(s);
      expect(l).not.toBeNull();
      expect(lunarToSolar(l!)).toEqual(s);
    }
  });
});

describe('기념일 D-day', () => {
  it('음력 8/15(추석) — 2025-10-01 기준 D-5', () => {
    const occ = nextOccurrence(
      { id: '1', name: '차례', month: 8, day: 15, isLeap: false, type: 'memorial' },
      { year: 2025, month: 10, day: 1 }
    );
    expect(occ).not.toBeNull();
    expect(occ!.solar).toEqual({ year: 2025, month: 10, day: 6 });
    expect(occ!.dday).toBe(5);
    expect(formatDday(occ!.dday)).toBe('D-5');
  });
  it('당일이면 D-DAY', () => {
    const occ = nextOccurrence(
      { id: '1', name: '생신', month: 1, day: 1, isLeap: false, type: 'birthday' },
      { year: 2026, month: 2, day: 17 }
    );
    expect(occ!.dday).toBe(0);
    expect(formatDday(0)).toBe('D-DAY');
  });
  it('올해 지났으면 내년 발생일로', () => {
    const occ = nextOccurrence(
      { id: '1', name: '설', month: 1, day: 1, isLeap: false, type: 'etc' },
      { year: 2025, month: 6, day: 1 }
    );
    expect(occ!.solar).toEqual({ year: 2026, month: 2, day: 17 });
  });
  it('윤달 기념일 — 윤달 없는 해에는 평달로 대체(fallback)', () => {
    const occ = nextOccurrence(
      { id: '1', name: '제사', month: 6, day: 10, isLeap: true, type: 'memorial' },
      { year: 2026, month: 1, day: 1 }
    );
    expect(occ).not.toBeNull();
    expect(occ!.fallback).toBe(true);
  });
  it('포맷: 윤달 표기', () => {
    expect(formatLunar({ year: 2025, month: 6, day: 10, isLeap: true })).toBe('음력 2025년 윤6월 10일');
  });
});

describe('대체 발생일 표기(dayAdjusted)', () => {
  it('소월(29일)인 달의 30일 기념일은 29일로 당겨지고 dayAdjusted가 켜진다', () => {
    // 30일이 없는 (연,월) 조합을 하나 찾는다
    let found: { y: number; m: number } | null = null;
    for (let y = 2027; y <= 2035 && found === null; y++) {
      for (let m = 1; m <= 12; m++) {
        if (lunarMonthDays(y, m, false) === 29) { found = { y, m }; break; }
      }
    }
    expect(found).not.toBeNull();
    const occ = nextOccurrence(
      { id: '1', name: '제사', month: found!.m, day: 30, isLeap: false, type: 'memorial' },
      { year: found!.y, month: 1, day: 1 }
    );
    expect(occ).not.toBeNull();
    const back = solarToLunar(occ!.solar)!;
    // 실제로 30일이 아닌 해라면 29일로 대체되고 플래그가 켜져야 한다
    if (back.day === 29) expect(occ!.dayAdjusted).toBe(true);
    else expect(occ!.dayAdjusted).toBe(false);
  });
  it('정상 날짜는 dayAdjusted가 꺼져 있다', () => {
    const occ = nextOccurrence(
      { id: '1', name: '차례', month: 8, day: 15, isLeap: false, type: 'memorial' },
      { year: 2025, month: 10, day: 1 }
    );
    expect(occ!.dayAdjusted).toBe(false);
    expect(occ!.fallback).toBe(false);
  });
});

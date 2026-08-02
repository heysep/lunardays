/**
 * 음력 변환 테이블(lunar.ts)을 **천문 계산으로 독립 검증**한다.
 * 외부 데이터에 의존하지 않고 Meeus 알고리즘으로 삭(신월)과 중기를 직접 계산해
 * 다음 두 가지를 확인한다.
 *   1) 모든 음력 달의 1일 = 그 달 삭(new moon)이 일어난 KST 날짜
 *   2) 윤달 = 중기(中氣, 태양황경 30°배수)를 포함하지 않는 달 (KASI 치윤법)
 */
import { describe, expect, it } from 'vitest';
import { leapMonthOf, lunarToSolar, solarToLunar } from './lunar';
import { apparentSolarLongitude, solarTermsOfYear } from './astro';

const RAD = Math.PI / 180;

function deltaTDays(jd: number): number {
  const year = 2000 + (jd - 2451545) / 365.25;
  const t = year - 2000;
  const s =
    year < 2005
      ? 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t
      : 62.92 + 0.32217 * t + 0.005589 * t * t;
  return s / 86400;
}

/** Meeus ch.49 — k번째 삭(new moon)의 JDE(지구시). */
function newMoonJde(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3) * RAD;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * RAD;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * RAD;
  const Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * RAD;
  const s = Math.sin;
  jde +=
    -0.4072 * s(Mp) + 0.17241 * E * s(M) + 0.01608 * s(2 * Mp) + 0.01039 * s(2 * F) +
    0.00739 * E * s(Mp - M) - 0.00514 * E * s(Mp + M) + 0.00208 * E * E * s(2 * M) -
    0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M) -
    0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) -
    0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om) - 0.00007 * s(Mp + 2 * M) +
    0.00004 * s(2 * Mp - 2 * F) + 0.00004 * s(3 * M) + 0.00003 * s(Mp + M - 2 * F) +
    0.00003 * s(2 * Mp + 2 * F) - 0.00003 * s(Mp + M + 2 * F) + 0.00003 * s(Mp - M + 2 * F) -
    0.00002 * s(Mp - M - 2 * F) - 0.00002 * s(3 * Mp + M) + 0.00002 * s(4 * Mp);
  const A: number[][] = [
    [299.77, 0.107408, 0.000325, -0.009173], [251.88, 0.016321, 0.000165, 0],
    [251.83, 26.651886, 0.000164, 0], [349.42, 36.412478, 0.000126, 0],
    [84.66, 18.206239, 0.00011, 0], [141.74, 53.303771, 0.000062, 0],
    [207.14, 2.453732, 0.00006, 0], [154.84, 7.30686, 0.000056, 0],
    [34.52, 27.261239, 0.000047, 0], [207.19, 0.121824, 0.000042, 0],
    [291.34, 1.844379, 0.00004, 0], [161.72, 24.198154, 0.000037, 0],
    [239.56, 25.513099, 0.000035, 0], [331.55, 3.592518, 0.000023, 0],
  ];
  for (const [a0, a1, coef, a2] of A) jde += coef * s((a0 + a1 * k + a2 * T2) * RAD);
  return jde;
}

function jdToUtcDate(jd: number): { year: number; month: number; day: number } {
  const z = Math.floor(jd + 0.5);
  const f = jd + 0.5 - z;
  const alpha = Math.floor((z - 1867216.25) / 36524.25);
  const a = z + 1 + alpha - Math.floor(alpha / 4);
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const dayF = b - d - Math.floor(30.6001 * e) + f;
  const day = Math.floor(dayF);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  return { year, month, day };
}

/** k번째 삭이 일어난 KST 날짜 */
function newMoonKstDate(k: number): { year: number; month: number; day: number } {
  const jde = newMoonJde(k);
  return jdToUtcDate(jde - deltaTDays(jde) + 9 / 24);
}

const iso = (d: { year: number; month: number; day: number }) =>
  `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;

describe('삭(new moon) 대조 — 음력 초하루는 삭이 든 KST 날짜여야 한다', () => {
  it('1950~2050 전 구간 음력 1일이 모두 삭 날짜와 일치', () => {
    const firsts: string[] = [];
    for (let t = Date.UTC(1950, 0, 1); t <= Date.UTC(2050, 11, 31); t += 86400000) {
      const dt = new Date(t);
      const s = { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
      const l = solarToLunar(s);
      if (l !== null && l.day === 1) firsts.push(iso(s));
    }
    const moons = new Set<string>();
    for (let k = -640; k < 660; k++) {
      const d = newMoonKstDate(k);
      if (d.year >= 1949 && d.year <= 2051) moons.add(iso(d));
    }
    const mismatch = firsts.filter((f) => !moons.has(f));
    expect(mismatch).toEqual([]);
    expect(firsts.length).toBeGreaterThan(1240);
  });
});

describe('치윤법 대조 — 윤달은 중기(中氣)가 없는 달이어야 한다', () => {
  const majors = new Set<string>();
  for (let y = 1949; y <= 2051; y++) {
    for (const t of solarTermsOfYear(y)) if (t.major) majors.add(iso(t));
  }
  const monthHasMajor = (ly: number, m: number, leap: boolean): boolean => {
    for (let d = 1; d <= 30; d++) {
      const s = lunarToSolar({ year: ly, month: m, day: d, isLeap: leap });
      if (s !== null && majors.has(iso(s))) return true;
    }
    return false;
  };

  it('모든 윤달에 중기가 없다 (1951~2049)', () => {
    const bad: string[] = [];
    for (let ly = 1951; ly <= 2049; ly++) {
      const lm = leapMonthOf(ly);
      if (lm !== 0 && monthHasMajor(ly, lm, true)) bad.push(`${ly} 윤${lm}월에 중기 있음`);
    }
    expect(bad).toEqual([]);
  });

  /**
   * 완전한 치윤법 검증.
   * 동지가 든 달(11월)에서 다음 동지가 든 달까지 사이에 달이 13개면 윤년이고,
   * 그중 **중기가 없는 첫 번째 달**이 윤달이 된다.
   * (중기 없는 달이 둘 이상일 수 있으며 — 대표적으로 2033~2034년 —
   *  이때 두 번째 달은 윤달이 아니다. 단순히 "중기 없으면 윤달"로 판정하면 틀린다.)
   */
  it('동지 기준 치윤법과 완전 일치 (1950~2050)', () => {
    // 전 구간 음력 달 목록 만들기
    interface M { y: number; m: number; leap: boolean; days: string[] }
    const months: M[] = [];
    for (let t = Date.UTC(1950, 0, 1); t <= Date.UTC(2050, 11, 31); t += 86400000) {
      const dt = new Date(t);
      const s = { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
      const l = solarToLunar(s);
      if (l === null) continue;
      const last = months[months.length - 1];
      if (last === undefined || last.y !== l.year || last.m !== l.month || last.leap !== l.isLeap) {
        months.push({ y: l.year, m: l.month, leap: l.isLeap, days: [iso(s)] });
      } else last.days.push(iso(s));
    }
    // 동지(황경 270°) 날짜
    const winterSolstices = new Set<string>();
    for (let y = 1949; y <= 2051; y++) {
      for (const t of solarTermsOfYear(y)) if (t.longitude === 270) winterSolstices.add(iso(t));
    }
    const hasMajor = (mo: M) => mo.days.some((d) => majors.has(d));
    const solsticeIdx = months
      .map((mo, i) => (mo.days.some((d) => winterSolstices.has(d)) ? i : -1))
      .filter((i) => i >= 0);

    const bad: string[] = [];
    let checked = 0;
    for (let k = 0; k + 1 < solsticeIdx.length; k++) {
      const a = solsticeIdx[k], b = solsticeIdx[k + 1];
      // 완전한 구간만 검사 (데이터 양끝 잘림 회피)
      if (a === 0 || b >= months.length - 1) continue;
      const span = b - a;
      const between = months.slice(a + 1, b + 1); // 동지달 다음 달 ~ 다음 동지달
      const actualLeaps = between.filter((mo) => mo.leap);
      if (span === 12) {
        if (actualLeaps.length !== 0) bad.push(`${months[a].y} 12개월 주기인데 윤달 ${actualLeaps.length}개`);
      } else if (span === 13) {
        const firstNoMajor = between.find((mo) => !hasMajor(mo));
        if (firstNoMajor === undefined) bad.push(`${months[a].y} 13개월 주기인데 중기 없는 달이 없음`);
        else if (actualLeaps.length !== 1) bad.push(`${months[a].y} 13개월 주기인데 윤달 ${actualLeaps.length}개`);
        else if (actualLeaps[0] !== firstNoMajor)
          bad.push(`${months[a].y} 윤달 위치 불일치: 테이블 ${actualLeaps[0].y}/${actualLeaps[0].m}, 규칙 ${firstNoMajor.y}/${firstNoMajor.m}`);
      } else bad.push(`동지~동지 간격이 ${span}개월 (${months[a].y})`);
      checked++;
    }
    expect({ bad, enough: checked > 95 }).toEqual({ bad: [], enough: true });
  });

  it('1950~2050 윤달 총 횟수가 메톤 주기 비율(19년 7회)과 일치', () => {
    let n = 0;
    for (let y = 1950; y <= 2050; y++) if (leapMonthOf(y) !== 0) n++;
    // 101년 × 7/19 ≈ 37.2
    expect(n).toBeGreaterThanOrEqual(36);
    expect(n).toBeLessThanOrEqual(38);
  });
});

describe('절기 계산 자체 검증', () => {
  it('각 해 24절기가 모두 나오고 황경이 정확히 15° 배수', () => {
    for (const y of [1950, 1975, 2000, 2025, 2026, 2050]) {
      const terms = solarTermsOfYear(y);
      expect({ y, n: terms.length }).toEqual({ y, n: 24 });
      for (const t of terms) {
        const jdMidKst = Date.UTC(t.year, t.month - 1, t.day) / 86400000 + 2440587.5 + 0.5 - 9 / 24;
        const lon = apparentSolarLongitude(jdMidKst);
        let diff = (((lon - t.longitude) % 360) + 360) % 360;
        if (diff > 180) diff -= 360;
        expect({ t: `${y} ${t.name}`, ok: Math.abs(diff) <= 1.1 }).toEqual({ t: `${y} ${t.name}`, ok: true });
      }
    }
  });
  it('잘 알려진 절기 날짜 (2026년)', () => {
    const t = solarTermsOfYear(2026);
    const find = (n: string) => t.find((x) => x.name === n)!;
    expect(find('입춘').month).toBe(2);
    expect([3, 4, 5]).toContain(find('입춘').day);
    expect([21, 22]).toContain(find('동지').day);
    expect(find('동지').month).toBe(12);
    expect([20, 21]).toContain(find('춘분').day);
    expect([21, 22]).toContain(find('하지').day);
  });
});

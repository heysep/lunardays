/**
 * 24절기 계산 — Meeus, Astronomical Algorithms 2nd ed. ch.25(태양의 겉보기 황경).
 * 절기는 태양의 겉보기 황경이 15°의 배수를 지나는 순간이며,
 * 한국에서는 그 순간이 속한 **한국표준시(KST, UTC+9) 날짜**를 절기일로 본다.
 *
 * 정확도: 황경 오차 약 0.01° → 시각 오차 약 15분. 절기 시각이 자정 전후
 * 15분 이내인 극히 드문 경우를 빼면 날짜는 KASI 월력요항과 일치한다.
 * 외부 패키지 없이 순수 계산이라 번들 증가가 없다.
 */

const RAD = Math.PI / 180;
const J2000 = 2451545.0;

/** 지구시(TD) - 세계시(UT) 차이(초). 1950~2050 구간 근사 (NASA/Espenak 다항식). */
function deltaTSeconds(year: number): number {
  if (year < 2005) {
    // 1961~2005 구간 근사
    const t = year - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t;
  }
  if (year < 2050) {
    const t = year - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  const t = year - 1820;
  return -20 + 32 * (t / 100) * (t / 100) - 0.5628 * (2150 - year);
}

/** 태양의 겉보기 황경(도, 0~360). jde는 지구시 기준 율리우스일. */
export function apparentSolarLongitude(jde: number): number {
  const T = (jde - J2000) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const Mr = M * RAD;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) +
    0.000289 * Math.sin(3 * Mr);
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  return ((lambda % 360) + 360) % 360;
}

/** 그레고리력(UT) → 율리우스일 */
function dateToJd(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

/** 그 날 KST 자정(00:00) 순간의 태양 황경 */
function longitudeAtKstMidnight(year: number, month: number, day: number): number {
  const jdUt = dateToJd(year, month, day) - 9 / 24; // KST 자정 = UT 전날 15시
  return apparentSolarLongitude(jdUt + deltaTSeconds(year) / 86400);
}

export interface SolarTerm {
  /** 절기 이름 */
  name: string;
  /** 황경(도) */
  longitude: number;
  /** 양력 날짜 (KST 기준) */
  year: number;
  month: number;
  day: number;
  /** 중기(中氣, 황경 30° 배수) 여부 — 윤달 판정 기준이 되는 절기 */
  major: boolean;
}

/** 황경 0°(춘분)부터 15°씩 24절기 이름 */
export const TERM_NAMES = [
  '춘분', '청명', '곡우', '입하', '소만', '망종',
  '하지', '소서', '대서', '입추', '처서', '백로',
  '추분', '한로', '상강', '입동', '소설', '대설',
  '동지', '소한', '대한', '입춘', '우수', '경칩',
] as const;

/** 절기별 한 줄 설명 — 결과 화면에서 "그래서 뭔데?"를 없앤다. */
export const TERM_NOTES: Record<string, string> = {
  입춘: '봄의 시작을 알리는 절기예요.',
  우수: '눈이 녹아 비가 되는 시기예요.',
  경칩: '겨울잠 자던 개구리가 깨어나는 때예요.',
  춘분: '낮과 밤의 길이가 같아지는 날이에요.',
  청명: '하늘이 맑아지고 본격적인 농사가 시작돼요.',
  곡우: '봄비가 내려 곡식을 기르는 시기예요.',
  입하: '여름의 문턱에 들어서는 절기예요.',
  소만: '햇볕이 풍부해지고 만물이 자라는 때예요.',
  망종: '보리를 거두고 모를 심는 시기예요.',
  하지: '일 년 중 낮이 가장 긴 날이에요.',
  소서: '본격적인 더위가 시작되는 절기예요.',
  대서: '일 년 중 가장 더운 시기예요.',
  입추: '가을이 시작되는 절기예요.',
  처서: '더위가 한풀 꺾이는 때예요.',
  백로: '이슬이 맺히기 시작하는 시기예요.',
  추분: '낮과 밤의 길이가 다시 같아지는 날이에요.',
  한로: '찬 이슬이 내리는 절기예요.',
  상강: '서리가 내리기 시작하는 때예요.',
  입동: '겨울이 시작되는 절기예요.',
  소설: '첫눈이 내릴 무렵이에요.',
  대설: '눈이 많이 내리는 시기예요.',
  동지: '일 년 중 밤이 가장 긴 날이에요. 팥죽을 먹어요.',
  소한: '본격적인 추위가 찾아오는 절기예요.',
  대한: '겨울 추위의 마지막 고비예요.',
};

const termCache = new Map<number, SolarTerm[]>();

/** 해당 양력 연도에 속하는 24절기 (KST 날짜, 날짜 오름차순). */
export function solarTermsOfYear(year: number): SolarTerm[] {
  const cached = termCache.get(year);
  if (cached !== undefined) return cached;

  const out: SolarTerm[] = [];
  // 1월 1일부터 12월 31일까지, 연속한 두 KST 자정 사이에서 황경이 15°의 배수를
  // 넘어가면 그 절기는 앞쪽 날짜에 속한다. (절기일 = 절기 순간이 든 KST 날짜)
  const days: { y: number; m: number; d: number }[] = [];
  for (let t = Date.UTC(year, 0, 1); t <= Date.UTC(year + 1, 0, 1); t += MS_PER_DAY) {
    const dt = new Date(t);
    days.push({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() });
  }
  let prev = longitudeAtKstMidnight(days[0].y, days[0].m, days[0].d);
  for (let i = 1; i < days.length; i++) {
    const cur = longitudeAtKstMidnight(days[i].y, days[i].m, days[i].d);
    // 구간 [prev, cur) 안의 15° 배수 찾기 (360° 넘김 처리)
    const adjusted = cur < prev ? cur + 360 : cur;
    for (let step = Math.ceil(prev / 15) * 15; step < adjusted; step += 15) {
      const lon = ((step % 360) + 360) % 360;
      const day = days[i - 1];
      out.push({
        name: TERM_NAMES[Math.round(lon / 15) % 24],
        longitude: lon,
        year: day.y,
        month: day.m,
        day: day.d,
        major: lon % 30 === 0,
      });
    }
    prev = cur;
  }
  termCache.set(year, out);
  return out;
}

/** 해당 양력 날짜가 절기면 그 절기를, 아니면 null. */
export function termOn(year: number, month: number, day: number): SolarTerm | null {
  return solarTermsOfYear(year).find((t) => t.month === month && t.day === day) ?? null;
}

const MS_PER_DAY = 86400000;

/** 오늘(포함) 이후 가장 가까운 절기와 남은 일수. */
export function nextTerm(year: number, month: number, day: number): { term: SolarTerm; dday: number } | null {
  const todayUtc = Date.UTC(year, month - 1, day);
  for (const y of [year, year + 1]) {
    for (const t of solarTermsOfYear(y)) {
      const diff = Math.round((Date.UTC(t.year, t.month - 1, t.day) - todayUtc) / MS_PER_DAY);
      if (diff >= 0) return { term: t, dday: diff };
    }
  }
  return null;
}

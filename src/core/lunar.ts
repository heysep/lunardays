/**
 * 양력↔음력 변환 — 한국천문연구원(KASI) 표준 음력 데이터 기반 컴팩트 테이블.
 *
 * 테이블 생성: korean-lunar-calendar(KASI 데이터) 패키지로 음력 1949~2050년의
 * - OFFS[i]  = 음력 (1949+i)년 1월 1일의 EPOCH(1949-01-29, 음력 1949년 설날) 기준 경과일
 * - INFOS[i] = (달 길이 비트마스크 << 4) | 윤달 번호
 *   비트 k(순서상 k번째 달, 윤달 포함)가 1이면 30일(대월), 0이면 29일(소월). 윤달 번호 0 = 평년.
 * KASI 공표 범위가 양력 2050-12-31에서 끝나므로 음력 2050년 말은 MAX_OFFSET으로 클램프.
 * 커버 범위: 양력 1950-01-01 ~ 2050-12-31.
 */

export interface LunarDate {
  year: number;
  month: number;
  day: number;
  isLeap: boolean;
}

export interface SolarDate {
  year: number;
  month: number;
  day: number;
}

const EPOCH_YEAR = 1949;
const EPOCH_UTC = Date.UTC(1949, 0, 29);
const MS_PER_DAY = 86400000;
/** 양력 2050-12-31의 EPOCH 기준 경과일 (KASI 데이터 끝) */
const MAX_OFFSET = 37226;
export const MIN_SOLAR_YEAR = 1950;
export const MAX_SOLAR_YEAR = 2050;

// prettier-ignore
const OFFS = [0,384,738,1093,1477,1832,2186,2570,2924,3308,3662,4016,4400,4755,5109,5493,5848,6202,6585,6940,7324,7678,8033,8417,8771,9125,9509,9863,10247,10601,10956,11340,11695,12049,12433,12787,13171,13525,13879,14264,14618,14973,15357,15711,16065,16448,16803,17187,17542,17896,18280,18634,18988,19372,19726,20081,20465,20819,21204,21558,21912,22296,22650,23004,23388,23743,24127,24481,24836,25220,25574,25928,26312,26666,27021,27405,27759,28143,28498,28852,29235,29590,29944,30328,30683,31067,31421,31775,32159,32513,32867,33251,33606,33961,34345,34699,35083,35437,35791,36175,36529,36884];
// prettier-ignore
const INFOS = [86711,21200,43728,87717,56096,55872,119955,54432,108888,43360,21856,43862,44368,27936,59988,59984,58528,51555,43440,87399,22176,46480,95525,29984,29264,91316,42160,76472,10960,22192,46742,55952,55584,111188,53840,107738,42336,11104,88790,27968,55952,121125,59680,53856,42339,42352,76648,46496,27968,60565,29840,26928,86644,21168,42416,87458,13984,111959,47680,46224,108853,43344,21200,42451,43728,88745,23840,55888,119973,54432,43344,86740,21856,43856,88738,27936,59990,59984,58528,51557,51632,21920,44371,46736,95531,29984,45648,91318,42160,19120,21941,22224,46736,111906,55584,119383,53840,42192,84693,11104,23376,55955];

interface MonthInfo {
  month: number;
  isLeap: boolean;
  len: number;
  /** 이 달 1일의 EPOCH 기준 경과일 */
  start: number;
}

/** 해당 음력 연도의 윤달 번호 (없으면 0) */
export function leapMonthOf(lunarYear: number): number {
  const i = lunarYear - EPOCH_YEAR;
  if (i < 0 || i >= INFOS.length) return 0;
  return INFOS[i] & 0xf;
}

function monthsOf(yearIndex: number): MonthInfo[] {
  const info = INFOS[yearIndex];
  const leap = info & 0xf;
  const mask = info >> 4;
  const count = leap === 0 ? 12 : 13;
  const out: MonthInfo[] = [];
  let start = OFFS[yearIndex];
  for (let k = 0; k < count; k++) {
    // 순서: 1월 … leap월 → 윤leap월 → leap+1월 … (윤달은 leap월 뒤에 삽입)
    let m: number;
    let lp = false;
    if (leap !== 0 && k >= leap) {
      if (k === leap) {
        m = leap;
        lp = true;
      } else {
        m = k;
      }
    } else {
      m = k + 1;
    }
    const len = (mask >> k) & 1 ? 30 : 29;
    out.push({ month: m, isLeap: lp, len, start });
    start += len;
  }
  return out;
}

function toOffset(s: SolarDate): number {
  return Math.round((Date.UTC(s.year, s.month - 1, s.day) - EPOCH_UTC) / MS_PER_DAY);
}

function fromOffset(off: number): SolarDate {
  const d = new Date(EPOCH_UTC + off * MS_PER_DAY);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** 유효한 양력 날짜인지 (달력상 존재 + 커버 범위 내) */
export function isValidSolar(s: SolarDate): boolean {
  if (!Number.isInteger(s.year) || !Number.isInteger(s.month) || !Number.isInteger(s.day)) return false;
  if (s.year < MIN_SOLAR_YEAR || s.year > MAX_SOLAR_YEAR) return false;
  if (s.month < 1 || s.month > 12 || s.day < 1) return false;
  const d = new Date(Date.UTC(s.year, s.month - 1, s.day));
  return d.getUTCMonth() === s.month - 1 && d.getUTCDate() === s.day;
}

/** 양력 → 음력. 범위 밖이면 null. */
export function solarToLunar(s: SolarDate): LunarDate | null {
  if (!isValidSolar(s)) return null;
  const off = toOffset(s);
  if (off < OFFS[0] || off > MAX_OFFSET) return null;
  let yi = OFFS.length - 1;
  while (yi > 0 && OFFS[yi] > off) yi--;
  for (const mo of monthsOf(yi)) {
    if (off < mo.start + mo.len) {
      return { year: EPOCH_YEAR + yi, month: mo.month, day: off - mo.start + 1, isLeap: mo.isLeap };
    }
  }
  return null;
}

/** 해당 음력 연/월의 일수 (달이 없으면 0) */
export function lunarMonthDays(lunarYear: number, month: number, isLeap: boolean): number {
  const yi = lunarYear - EPOCH_YEAR;
  if (yi < 0 || yi >= INFOS.length) return 0;
  const mo = monthsOf(yi).find((m) => m.month === month && m.isLeap === isLeap);
  return mo ? mo.len : 0;
}

/** 음력 → 양력. 존재하지 않는 날짜(윤달 없음, 30일 없음 등)나 범위 밖이면 null. */
export function lunarToSolar(l: LunarDate): SolarDate | null {
  const yi = l.year - EPOCH_YEAR;
  if (yi < 0 || yi >= INFOS.length) return null;
  if (!Number.isInteger(l.month) || !Number.isInteger(l.day)) return null;
  const mo = monthsOf(yi).find((m) => m.month === l.month && m.isLeap === l.isLeap);
  if (!mo || l.day < 1 || l.day > mo.len) return null;
  const off = mo.start + l.day - 1;
  if (off > MAX_OFFSET) return null;
  const s = fromOffset(off);
  return s.year < MIN_SOLAR_YEAR ? null : s;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function weekdayOf(s: SolarDate): string {
  return WEEKDAYS[new Date(Date.UTC(s.year, s.month - 1, s.day)).getUTCDay()];
}

export function formatSolar(s: SolarDate): string {
  return `${s.year}년 ${s.month}월 ${s.day}일 (${weekdayOf(s)})`;
}

export function formatLunar(l: LunarDate): string {
  return `음력 ${l.year}년 ${l.isLeap ? '윤' : ''}${l.month}월 ${l.day}일`;
}

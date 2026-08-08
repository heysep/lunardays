import { useEffect, useMemo, useState } from 'react';
import { BannerAd } from './ads/BannerAd';
import { RelatedApps } from './components/RelatedApps';
import { AD_GROUP_ID } from './ads/config';
import { bumpInterstitial } from './ads/interstitial';
import { ANNIV_KEY, APP_NAME } from './config';
import {
  formatLunar,
  formatSolar,
  isValidSolar,
  leapMonthOf,
  lunarToSolar,
  MAX_SOLAR_YEAR,
  MIN_SOLAR_YEAR,
  solarToLunar,
  type LunarDate,
  type SolarDate,
} from './core/lunar';
import { nextTerm, solarTermsOfYear, termOn, TERM_NOTES, type SolarTerm } from './core/astro';
import { formatDday, nextOccurrence, type Anniversary, type AnnivType, type Occurrence } from './core/anniversary';
import { todaySolar, useToday } from './core/useToday';
import {
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  MoonIcon,
  PlusIcon,
  SparkleIcon,
  SunIcon,
  SwapIcon,
  TrashIcon,
} from './components/icons';

// 보너스(음력 명절)는 순수 추가분이라 기존 import 줄을 건드리지 않고 따로 가져온다.
import { canShowRewarded, showRewarded } from './ads/rewarded';
import { upcomingFolkDays } from './core/anniversary';

/**
 * 보너스 해제 여부. 탭을 옮기면 TodayTab이 다시 마운트되므로 컴포넌트 state로 두면
 * 광고를 본 사실이 사라진다. 모듈 스코프에 둬서 앱이 살아 있는 동안 유지한다.
 */
let folkUnlocked = false;

type Tab = '오늘' | '변환' | '기념일';
type Direction = 'toLunar' | 'toSolar';

const TYPE_LABEL: Record<AnnivType, string> = { birthday: '생신', memorial: '제사', etc: '기타' };

function loadAnnivs(): Anniversary[] {
  try {
    const raw = localStorage.getItem(ANNIV_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a): a is Anniversary =>
        typeof a === 'object' &&
        a !== null &&
        typeof (a as Anniversary).id === 'string' &&
        typeof (a as Anniversary).name === 'string' &&
        Number.isInteger((a as Anniversary).month) &&
        (a as Anniversary).month >= 1 &&
        (a as Anniversary).month <= 12 &&
        Number.isInteger((a as Anniversary).day) &&
        (a as Anniversary).day >= 1 &&
        (a as Anniversary).day <= 30 &&
        typeof (a as Anniversary).isLeap === 'boolean'
    );
  } catch {
    return [];
  }
}

function saveAnnivs(list: Anniversary[]): void {
  try {
    localStorage.setItem(ANNIV_KEY, JSON.stringify(list));
  } catch {
    /* 저장 실패는 치명적이지 않음 */
  }
}

function fallbackCopy(text: string, done: () => void): void {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    done();
  } catch {
    /* 복사 미지원 환경 */
  }
}

function NumField({ label, value, onChange, max }: { label: string; value: string; onChange: (v: string) => void; max: number }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        className="field-input"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, String(max).length))}
      />
    </label>
  );
}

function termDateLabel(t: SolarTerm): string {
  return `${t.month}월 ${t.day}일`;
}

/** 그 해에 정확히 같은 음력 날짜가 없어 대체한 경우 이유를 밝힌다. */
function annivNote(occ: Occurrence): string {
  if (occ.fallback && occ.dayAdjusted) return ' (윤달이 없고 그 달이 29일까지라 대체)';
  if (occ.fallback) return ' (그 해에 윤달이 없어 평달 기준)';
  if (occ.dayAdjusted) return ' (그 달이 29일까지라 29일 기준)';
  return '';
}

/* ------------------------------- 오늘 탭 ------------------------------- */

function TodayTab({
  today,
  annivs,
  onGoAnniv,
}: {
  today: SolarDate;
  annivs: Anniversary[];
  onGoAnniv: () => void;
}) {
  const lunar = useMemo(() => solarToLunar(today), [today]);
  const todayTerm = useMemo(() => termOn(today.year, today.month, today.day), [today]);
  const upcoming = useMemo(() => nextTerm(today.year, today.month, today.day), [today]);
  const leap = useMemo(() => leapMonthOf(lunar?.year ?? today.year), [lunar, today.year]);

  const sortedAnnivs = useMemo(() => {
    const rows: { a: Anniversary; occ: Occurrence }[] = [];
    for (const a of annivs) {
      const occ = nextOccurrence(a, today);
      if (occ !== null) rows.push({ a, occ });
    }
    return rows.sort((x, z) => x.occ.dday - z.occ.dday);
  }, [annivs, today]);

  // 보너스: 앞으로 1년 치 음력 명절. 광고를 본 뒤 열린다(기존 화면은 그대로 무료).
  const [bonus, setBonus] = useState(folkUnlocked);
  const [bonusLoading, setBonusLoading] = useState(false);
  const unlockBonus = () => {
    if (bonus || bonusLoading) return;
    setBonusLoading(true);
    showRewarded({
      onReward: () => {
        folkUnlocked = true;
        setBonus(true);
      },
      onClose: () => setBonusLoading(false),
    });
  };
  const folkDays = useMemo(() => (bonus ? upcomingFolkDays(today) : []), [bonus, today]);

  const restTerms = useMemo(() => {
    const list: SolarTerm[] = [];
    for (const y of [today.year, today.year + 1]) {
      for (const t of solarTermsOfYear(y)) {
        const after =
          t.year > today.year ||
          t.month > today.month ||
          (t.month === today.month && t.day >= today.day);
        if (after && t.year <= MAX_SOLAR_YEAR && list.length < 6) list.push(t);
      }
    }
    return list;
  }, [today]);

  return (
    <>
      <section className="today-card">
        <span className="today-label">오늘</span>
        <span className="today-lunar">
          {lunar !== null ? `음력 ${lunar.isLeap ? '윤' : ''}${lunar.month}월 ${lunar.day}일` : '변환 범위 밖'}
        </span>
        <span className="today-solar">
          {formatSolar(today)}
          {lunar !== null && ` · 음력 ${lunar.year}년`}
        </span>
        {lunar === null ? null : todayTerm !== null ? (
          <span className="today-term">
            <SunIcon width={16} height={16} /> 오늘은 <b>{todayTerm.name}</b>이에요. {TERM_NOTES[todayTerm.name] ?? ''}
          </span>
        ) : (
          upcoming !== null && (
            <span className="today-term">
              <SunIcon width={16} height={16} /> 다음 절기는 <b>{upcoming.term.name}</b>,{' '}
              {termDateLabel(upcoming.term)}
              {upcoming.dday > 0 && ` (${formatDday(upcoming.dday)})`}
            </span>
          )
        )}
      </section>

      <section className="block">
        <h2 className="sec-title">
          <SparkleIcon width={18} height={18} /> 다가오는 기념일
        </h2>
        {sortedAnnivs.length === 0 ? (
          <button className="cta" onClick={onGoAnniv}>
            <span className="cta-body">
              <span className="cta-title">음력 생신·제사를 등록해 보세요</span>
              <span className="cta-sub">등록해 두면 열 때마다 남은 날짜를 알려 드려요</span>
            </span>
            <ChevronRightIcon width={20} height={20} />
          </button>
        ) : (
          <ul className="anniv-list">
            {sortedAnnivs.slice(0, 4).map(({ a, occ }) => (
              <li key={a.id} className="anniv-item">
                <div className="anniv-main">
                  <span className="anniv-name">
                    {a.name} <span className="anniv-type">{TYPE_LABEL[a.type] ?? '기타'}</span>
                  </span>
                  <span className="anniv-lunar">
                    음력 {a.isLeap ? '윤' : ''}
                    {a.month}월 {a.day}일{annivNote(occ)}
                  </span>
                  <span className="anniv-solar">{formatSolar(occ.solar)}</span>
                </div>
                <span className={`dday${occ.dday === 0 ? ' today' : ''}`}>{formatDday(occ.dday)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {lunar !== null && (
      <section className="block">
        <h2 className="sec-title">
          <SunIcon width={18} height={18} /> 다가오는 절기
        </h2>
        <ul className="term-list">
          {restTerms.map((t) => (
            <li key={`${t.year}-${t.longitude}`} className="term-item">
              <span className="term-date">{termDateLabel(t)}</span>
              <span className="term-body">
                <span className="term-name">
                  {t.name}
                  {t.year !== today.year && <span className="term-year">{t.year}년</span>}
                </span>
                <span className="term-note">{TERM_NOTES[t.name] ?? ''}</span>
              </span>
            </li>
          ))}
        </ul>
        {leap !== 0 && (
          <p className="leap-note">
            음력 {lunar.year}년에는 윤{leap}월이 있어요.
          </p>
        )}
      </section>
      )}

      {/* 보너스 — 토스 앱 밖에서는 canShowRewarded()가 false라 버튼 자체가 안 보인다 */}
      {lunar !== null && canShowRewarded() && !bonus && (
        <button type="button" className="bonus-cta" onClick={unlockBonus} disabled={bonusLoading}>
          {bonusLoading ? '광고 확인 중' : '광고 보고 앞으로 1년 음력 명절 날짜 보기'}
        </button>
      )}
      {bonus && folkDays.length > 0 && (
        <section className="block">
          <h2 className="sec-title">
            <MoonIcon width={18} height={18} /> 앞으로 1년 음력 명절
          </h2>
          <ul className="folk-list">
            {folkDays.map((f) => (
              <li key={`${f.name}-${f.solar.year}-${f.solar.month}-${f.solar.day}`} className="folk-item">
                <div className="folk-main">
                  <span className="folk-name">
                    {f.name} <span className="folk-lunar">{f.lunarLabel}</span>
                  </span>
                  <span className="folk-solar">{formatSolar(f.solar)}</span>
                  <span className="folk-note">{f.note}</span>
                </div>
                <span className={`dday${f.dday === 0 ? ' today' : ''}`}>{formatDday(f.dday)}</span>
              </li>
            ))}
          </ul>
          <p className="leap-note">
            음력 날짜가 고정된 날들이라 양력 날짜는 해마다 달라져요. 공휴일 여부와는 관계가 없어요.
          </p>
        </section>
      )}
    </>
  );
}

/* ------------------------------- 변환 탭 ------------------------------- */

function ConvertTab() {
  const [dir, setDir] = useState<Direction>('toLunar');
  const t = todaySolar();
  const [y, setY] = useState(String(t.year));
  const [m, setM] = useState(String(t.month));
  const [d, setD] = useState(String(t.day));
  const [isLeap, setIsLeap] = useState(false);
  const [copied, setCopied] = useState(false);

  const yn = Number(y), mn = Number(m), dn = Number(d);
  const filled = y !== '' && m !== '' && d !== '';

  let result: { title: string; sub: string; share: string; term: SolarTerm | null } | null = null;
  let error = '';
  if (filled) {
    if (dir === 'toLunar') {
      const s: SolarDate = { year: yn, month: mn, day: dn };
      if (!isValidSolar(s)) {
        error = '1950~2050년 사이의 올바른 양력 날짜를 입력해 주세요.';
      } else {
        const l = solarToLunar(s);
        if (l === null) error = '변환 범위를 벗어난 날짜예요.';
        else
          result = {
            title: formatLunar(l),
            sub: `${formatSolar(s)} 기준${l.isLeap ? ' · 윤달' : ''}`,
            share: `${formatSolar(s)}은 ${formatLunar(l)}이에요.`,
            term: termOn(s.year, s.month, s.day),
          };
      }
    } else {
      const l: LunarDate = { year: yn, month: mn, day: dn, isLeap };
      if (yn < MIN_SOLAR_YEAR || yn > MAX_SOLAR_YEAR) {
        error = '음력 연도는 1950~2050년만 지원해요.';
      } else {
        const s = lunarToSolar(l);
        if (s === null)
          error = isLeap
            ? `음력 ${yn}년에는 윤${mn}월이 없거나 해당 날짜가 없어요.`
            : '존재하지 않는 음력 날짜예요. 날짜를 확인해 주세요.';
        else
          result = {
            title: formatSolar(s),
            sub: `${formatLunar(l)} 기준`,
            share: `${formatLunar(l)}은 양력 ${formatSolar(s)}이에요.`,
            term: termOn(s.year, s.month, s.day),
          };
      }
    }
  }

  const leapHint = dir === 'toSolar' && filled && yn >= MIN_SOLAR_YEAR && yn <= MAX_SOLAR_YEAR ? leapMonthOf(yn) : 0;

  const copy = () => {
    if (result === null) return;
    const text = `${result.share}\n음력 달력에서 확인하기: intoss://${APP_NAME}`;
    const done = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    };
    try {
      navigator.clipboard
        .writeText(text)
        .then(done)
        .catch(() => fallbackCopy(text, done));
    } catch {
      fallbackCopy(text, done);
    }
  };

  return (
    <>
      <div className="dir-row" role="tablist" aria-label="변환 방향">
        <button role="tab" aria-selected={dir === 'toLunar'} className={`dir${dir === 'toLunar' ? ' on' : ''}`} onClick={() => { setDir('toLunar'); bumpInterstitial(3); }}>
          <CalendarIcon width={18} height={18} /> 양력 → 음력
        </button>
        <button role="tab" aria-selected={dir === 'toSolar'} className={`dir${dir === 'toSolar' ? ' on' : ''}`} onClick={() => { setDir('toSolar'); bumpInterstitial(3); }}>
          <MoonIcon width={18} height={18} /> 음력 → 양력
        </button>
      </div>

      <section className="panel">
        <p className="panel-hint">
          <SwapIcon width={16} height={16} /> {dir === 'toLunar' ? '양력 날짜를 입력하면 음력으로 바꿔 드려요' : '음력 날짜를 입력하면 양력으로 바꿔 드려요'}
        </p>
        <div className="date-row">
          <NumField label="연도" value={y} onChange={setY} max={2050} />
          <NumField label="월" value={m} onChange={setM} max={12} />
          <NumField label="일" value={d} onChange={setD} max={31} />
        </div>
        {dir === 'toSolar' && (
          <button className={`leap-toggle${isLeap ? ' on' : ''}`} onClick={() => setIsLeap((v) => !v)} aria-pressed={isLeap}>
            <span className="leap-box">{isLeap && <CheckIcon width={14} height={14} />}</span>
            윤달이에요
            {leapHint !== 0 && <span className="leap-hint">({yn}년 윤달: {leapHint}월)</span>}
          </button>
        )}

        {error !== '' && <p className="error-msg">{error}</p>}
        {result !== null && (
          <div className="result">
            <span className="result-big">{result.title}</span>
            <span className="result-sub">{result.sub}</span>
            {result.term !== null && (
              <span className="result-term">
                이 날은 {result.term.name}이에요
              </span>
            )}
            <button className="copy-btn" onClick={copy}>
              <CopyIcon width={16} height={16} /> {copied ? '복사됐어요' : '결과 복사하기'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}

/* ------------------------------ 기념일 탭 ------------------------------ */

function AnnivTab({
  list,
  setList,
  today,
}: {
  list: Anniversary[];
  setList: React.Dispatch<React.SetStateAction<Anniversary[]>>;
  today: SolarDate;
}) {
  const [name, setName] = useState('');
  const [m, setM] = useState('');
  const [d, setD] = useState('');
  const [isLeap, setIsLeap] = useState(false);
  const [type, setType] = useState<AnnivType>('birthday');
  const [formError, setFormError] = useState('');

  const add = () => {
    const mn = Number(m), dn = Number(d);
    if (name.trim() === '') return setFormError('이름을 입력해 주세요.');
    if (!Number.isInteger(mn) || mn < 1 || mn > 12 || !Number.isInteger(dn) || dn < 1 || dn > 30 || m === '' || d === '')
      return setFormError('음력 월(1~12)과 일(1~30)을 확인해 주세요.');
    setFormError('');
    setList((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: name.trim().slice(0, 20), month: mn, day: dn, isLeap, type },
    ]);
    setName('');
    setM('');
    setD('');
    setIsLeap(false);
  };

  const sorted = useMemo(
    () =>
      list
        .map((a) => ({ a, occ: nextOccurrence(a, today) }))
        .sort((x, z) => (x.occ?.dday ?? 9999) - (z.occ?.dday ?? 9999)),
    [list, today]
  );

  return (
    <>
      <section className="panel">
        <p className="panel-hint">
          <PlusIcon width={16} height={16} /> 음력 생신·제사를 저장하면 다음 날짜와 D-day를 계속 알려 드려요
        </p>
        <label className="field">
          <span className="field-label">이름</span>
          <input className="field-input" value={name} maxLength={20} placeholder="예: 어머니 생신" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="date-row">
          <NumField label="음력 월" value={m} onChange={setM} max={12} />
          <NumField label="음력 일" value={d} onChange={setD} max={30} />
        </div>
        <div className="type-row">
          {(Object.keys(TYPE_LABEL) as AnnivType[]).map((t) => (
            <button key={t} className={`chip${type === t ? ' on' : ''}`} onClick={() => setType(t)} aria-pressed={type === t}>
              {TYPE_LABEL[t]}
            </button>
          ))}
          <button className={`leap-toggle small${isLeap ? ' on' : ''}`} onClick={() => setIsLeap((v) => !v)} aria-pressed={isLeap}>
            <span className="leap-box">{isLeap && <CheckIcon width={14} height={14} />}</span>윤달
          </button>
        </div>
        {formError !== '' && <p className="error-msg">{formError}</p>}
        <button className="primary-btn" onClick={add}>
          <PlusIcon width={18} height={18} /> 기념일 추가
        </button>
      </section>

      {sorted.length === 0 ? (
        <p className="empty">아직 저장된 기념일이 없어요. 위에서 첫 기념일을 추가해 보세요.</p>
      ) : (
        <ul className="anniv-list">
          {sorted.map(({ a, occ }) => (
            <li key={a.id} className="anniv-item">
              <div className="anniv-main">
                <span className="anniv-name">
                  {a.name} <span className="anniv-type">{TYPE_LABEL[a.type] ?? '기타'}</span>
                </span>
                <span className="anniv-lunar">
                  음력 {a.isLeap ? '윤' : ''}{a.month}월 {a.day}일
                  {occ !== null && annivNote(occ)}
                </span>
                <span className="anniv-solar">
                  {occ !== null
                    ? `${occ.solar.year === today.year ? '올해' : '다가오는'} ${formatSolar(occ.solar)}`
                    : '다가오는 날짜를 찾지 못했어요'}
                </span>
              </div>
              {occ !== null && <span className={`dday${occ.dday === 0 ? ' today' : ''}`}>{formatDday(occ.dday)}</span>}
              <button className="icon-btn" aria-label={`${a.name} 삭제`} onClick={() => setList((prev) => prev.filter((x) => x.id !== a.id))}>
                <TrashIcon width={20} height={20} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* --------------------------------- App --------------------------------- */

export function App() {
  const [tab, setTab] = useState<Tab>('오늘');
  const [annivs, setAnnivs] = useState<Anniversary[]>(loadAnnivs);
  const today = useToday();

  useEffect(() => saveAnnivs(annivs), [annivs]);

  return (
    <div className="app">
      <header>
        <h1 className="hdr-title">
          <MoonIcon width={22} height={22} className="hdr-icon" /> 음력 달력
        </h1>
        <p className="hdr-sub">오늘 음력과 절기, 음력 기념일 D-day까지 한 번에</p>
      </header>

      <div className="tabs" role="tablist">
        {(['오늘', '변환', '기념일'] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={`tab${tab === t ? ' on' : ''}`}
            onClick={() => { setTab(t); bumpInterstitial(4); }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === '오늘' && <TodayTab today={today} annivs={annivs} onGoAnniv={() => setTab('기념일')} />}
      {tab === '변환' && <ConvertTab />}
      {tab === '기념일' && <AnnivTab list={annivs} setList={setAnnivs} today={today} />}

      <p className="disclaimer">
        한국천문연구원 표준 음력 데이터와 천문 계산을 기반으로 하며 1950~2050년을 지원해요. 결과는 참고용으로, 공식
        확인이 필요한 경우 한국천문연구원 월력요항을 확인해 주세요. 모든 데이터는 기기 안에만 저장돼요.
      </p>

      {/* 음력 날짜를 보는 이유로 이어진다 — 음력 생일 기준 나이, 음력 기념일 디데이 */}
      <RelatedApps apps={['mannaiclock', 'datecalc']} currentAppName={APP_NAME} />

      {/* 배너는 sticky라 마지막에 와야 화면 하단에 붙는다 */}
      <BannerAd adGroupId={AD_GROUP_ID} />
    </div>
  );
}

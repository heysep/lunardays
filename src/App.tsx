import { useEffect, useMemo, useState } from 'react';
import { BannerAd } from './ads/BannerAd';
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
import { formatDday, nextOccurrence, type Anniversary, type AnnivType } from './core/anniversary';
import { CalendarIcon, CheckIcon, CopyIcon, MoonIcon, PlusIcon, SwapIcon, TrashIcon } from './components/icons';

type Tab = '변환' | '기념일';
type Direction = 'toLunar' | 'toSolar';

const TYPE_LABEL: Record<AnnivType, string> = { birthday: '생신', memorial: '제사', etc: '기타' };

function todaySolar(): SolarDate {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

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

  let result: { title: string; sub: string; share: string } | null = null;
  let error = '';
  if (filled) {
    if (dir === 'toLunar') {
      const s: SolarDate = { year: yn, month: mn, day: dn };
      if (!isValidSolar(s)) {
        error = `1950~2050년 사이의 올바른 양력 날짜를 입력해 주세요.`;
      } else {
        const l = solarToLunar(s);
        if (l === null) error = '변환 범위를 벗어난 날짜예요.';
        else
          result = {
            title: formatLunar(l),
            sub: `${formatSolar(s)} 기준${l.isLeap ? ' · 윤달' : ''}`,
            share: `${formatSolar(s)}은 ${formatLunar(l)}이에요.`,
          };
      }
    } else {
      const l: LunarDate = { year: yn, month: mn, day: dn, isLeap };
      if (yn < MIN_SOLAR_YEAR || yn > MAX_SOLAR_YEAR) {
        error = `음력 연도는 1950~2050년만 지원해요.`;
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
            <button className="copy-btn" onClick={copy}>
              <CopyIcon width={16} height={16} /> {copied ? '복사됐어요' : '결과 복사하기'}
            </button>
          </div>
        )}
      </section>
    </>
  );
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

function AnnivTab() {
  const [list, setList] = useState<Anniversary[]>(loadAnnivs);
  const [name, setName] = useState('');
  const [m, setM] = useState('');
  const [d, setD] = useState('');
  const [isLeap, setIsLeap] = useState(false);
  const [type, setType] = useState<AnnivType>('birthday');
  const [formError, setFormError] = useState('');
  const today = useMemo(todaySolar, []);

  useEffect(() => saveAnnivs(list), [list]);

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
          <PlusIcon width={16} height={16} /> 음력 생신·제사를 저장하면 올해 양력 날짜와 D-day를 보여 드려요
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
                  {occ?.fallback === true && ' (올해는 윤달이 없어 평달 기준)'}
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

export function App() {
  const [tab, setTab] = useState<Tab>('변환');
  return (
    <div className="app">
      <header>
        <h1 className="hdr-title">
          <MoonIcon width={22} height={22} className="hdr-icon" /> 음력 달력
        </h1>
        <p className="hdr-sub">양력·음력 변환부터 음력 기념일 D-day까지</p>
      </header>

      <div className="tabs" role="tablist">
        {(['변환', '기념일'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`tab${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === '변환' ? <ConvertTab /> : <AnnivTab />}

      <BannerAd adGroupId={AD_GROUP_ID} />

      <p className="disclaimer">
        한국천문연구원 표준 음력 데이터를 기반으로 하며 1950~2050년을 지원해요. 결과는 참고용으로, 공식 확인이 필요한 경우 한국천문연구원
        월력요항을 확인해 주세요. 모든 데이터는 기기 안에만 저장돼요.
      </p>
    </div>
  );
}

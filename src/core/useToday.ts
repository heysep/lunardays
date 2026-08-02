/**
 * 오늘 날짜를 상태로 들고, 날이 바뀌면 자동으로 갱신한다.
 *
 * 토스 미니앱 WebView는 백그라운드로 내려가도 살아 있는 경우가 많다.
 * 23:50에 열어 두고 00:10에 다시 보면 어제 날짜의 음력·D-day가 그대로 남는데,
 * "다음 기념일까지 며칠"이 핵심인 앱에서는 그게 곧 오답이다.
 * 화면 복귀(visibilitychange/focus) 시점과 1분 주기로 날짜를 다시 확인한다.
 */
import { useEffect, useState } from 'react';
import type { SolarDate } from './lunar';

export function todaySolar(): SolarDate {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

const key = (s: SolarDate) => `${s.year}-${s.month}-${s.day}`;

export function useToday(): SolarDate {
  const [today, setToday] = useState<SolarDate>(todaySolar);

  useEffect(() => {
    const sync = () => {
      const now = todaySolar();
      setToday((prev) => (key(prev) === key(now) ? prev : now));
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', sync);
    const timer = window.setInterval(sync, 60000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', sync);
      window.clearInterval(timer);
    };
  }, []);

  return today;
}

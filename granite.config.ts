import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // src/config.ts APP_NAME과 문자 단위 동일. 딥링크 intoss://lunardays.
  appName: 'lunardays',
  brand: {
    displayName: '음력 달력',
    primaryColor: '#7A3EDB',
    // 콘솔에 아이콘 업로드 후 static.toss.im URL로 교체할 것 (로컬 경로 금지)
    icon: 'TODO://upload-to-console-first',
  },
  web: { host: 'localhost', port: 4723, commands: { dev: 'vite', build: 'vite build' } },
  permissions: [],
  outdir: 'dist',
});

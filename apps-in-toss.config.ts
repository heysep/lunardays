import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // src/config.ts APP_NAME과 문자 단위 동일. 딥링크 intoss://lunardays.
  appName: 'lunardays',

  brand: {
    displayName: '음력 달력',
    primaryColor: '#7A3EDB',
    icon: 'https://static.toss.im/appsintoss/61245/89fd8636-c5f8-41bb-99eb-aa478fe9bbf5.png',
  },

  permissions: [],
  webBundleDir: 'dist'
});

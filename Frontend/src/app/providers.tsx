"use client";
import "@ant-design/v5-patch-for-react-19";

import { Provider } from 'react-redux';
import { ConfigProvider, theme } from 'antd';
import store from '@/store/store';

// Same colors as the landing and sign-up pages, so the app feels like one product.
const brandTheme = {
  token: {
    colorPrimary: '#ff4d2e',
    colorInfo: '#ffd23f',
    borderRadius: 10,
    fontFamily: 'inherit',
  },
  components: {
    Menu: {
      darkItemBg: '#0a0b0d',
      darkSubMenuItemBg: '#0a0b0d',
      darkItemSelectedBg: '#ff4d2e',
      darkItemHoverBg: 'rgba(255, 77, 46, 0.12)',
    },
  },
};

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider theme={{ ...brandTheme, algorithm: theme.defaultAlgorithm }}>
      <Provider store={store}>{children}</Provider>
    </ConfigProvider>
  );
}

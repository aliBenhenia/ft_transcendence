"use client";
import "@ant-design/v5-patch-for-react-19";

import { Provider } from 'react-redux';
import { ConfigProvider, theme } from 'antd';
import store from '@/store/store';

// Same colors as the landing and sign-up pages, so the app feels like one product.
const brandTheme = {
  token: {
    colorPrimary: '#8b5cf6',
    colorInfo: '#06b6d4',
    borderRadius: 10,
    fontFamily: 'inherit',
  },
  components: {
    Menu: {
      darkItemBg: '#120e24',
      darkSubMenuItemBg: '#120e24',
      darkItemSelectedBg: '#7c3aed',
      darkItemHoverBg: 'rgba(139, 92, 246, 0.15)',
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

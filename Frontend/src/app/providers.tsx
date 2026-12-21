"use client";
import "@ant-design/v5-patch-for-react-19";

import { Provider } from 'react-redux';
import store from '@/store/store';

export default function Providers({ children }: { children: React.ReactNode }) {
  return <Provider store={store}>{children}</Provider>;
}

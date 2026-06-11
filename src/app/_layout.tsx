import AppTabs from '@/components/app-tabs';
import { SyncProvider } from '../context/SyncContext';

export default function RootLayout() {
  return (
    <SyncProvider>
      <AppTabs />
    </SyncProvider>
  );
}

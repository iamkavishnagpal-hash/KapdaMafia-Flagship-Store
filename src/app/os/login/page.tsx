import { Suspense } from 'react';
import { bellaDemoEnabled } from '@/lib/bella-os/demo';
import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';

export default function OsLoginPage() {
  const demoEnabled = bellaDemoEnabled();
  return (
    <Suspense>
      <LoginForm demoEnabled={demoEnabled} demoAutofill={demoEnabled && !process.env.BELLA_OS_DEMO_PASSWORD} />
    </Suspense>
  );
}

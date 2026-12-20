'use client';

import {
  Alert,
  Button,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AuthLayout from '@/components/AuthLayout';
import { EmailField, Form } from '@/components/form';
import { BusyButton, Loading } from '@/components/ui';
import { send } from '@/lib/client';

function VerifyEmail() {
  const { t } = useTranslation();
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'failed'>('idle');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const attempted = useRef(false);

  useEffect(() => {
    if (!token || attempted.current) return;
    // React runs effects twice in dev; a second POST would hit an already
    // consumed token and show a spurious failure.
    attempted.current = true;
    setState('working');

    send('/api/verify-email', 'POST', { token })
      .then(() => setState('done'))
      .catch((err: Error) => {
        setMessage(err.message);
        setState('failed');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const resend = async () => {
    setResendError(null);
    setResending(true);
    try {
      await send('/api/resend-verification', 'POST', { email });
      setResent(true);
    } catch (err) {
      setResendError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout title={t('verifyEmail.title')}>
      {state === 'working' && <Loading label={t('verifyEmail.checking')} />}

      {state === 'done' && (
        <Stack spacing={2}>
          <Alert severity="success">{t('verifyEmail.confirmed')}</Alert>
          <Button component={Link} href="/login" variant="contained" size="large">
            {t('verifyEmail.goToSignIn')}
          </Button>
        </Stack>
      )}

      {(state === 'failed' || state === 'idle') && (
        <Stack spacing={2}>
          {state === 'failed' && <Alert severity="error">{message}</Alert>}
          <Typography variant="body2" color="text.secondary">
            {t('verifyEmail.enterAddress')}
          </Typography>
          {resent && <Alert severity="info">{t('verifyEmail.resendNotice')}</Alert>}
          {resendError && <Alert severity="error">{resendError}</Alert>}
          <Form onSubmit={resend}>
            <Stack spacing={2}>
              <EmailField
                label={t('auth.email')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
                fullWidth
              />
              <BusyButton type="submit" variant="contained" size="large" busy={resending} busyLabel={t('auth.working')}>
                {t('verifyEmail.resend')}
              </BusyButton>
            </Stack>
          </Form>
        </Stack>
      )}
    </AuthLayout>
  );
}

export default function VerifyEmailPage() {
  // useSearchParams needs a suspense boundary for static prerendering.
  return (
    <Suspense fallback={null}>
      <VerifyEmail />
    </Suspense>
  );
}

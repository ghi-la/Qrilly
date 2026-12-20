'use client';

import {
  Alert,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmailField, Form } from '@/components/form';
import { PageTitle } from '@/components/ui';
import { send } from '@/lib/client';

function VerifyEmail() {
  const { t } = useTranslation();
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'failed'>('idle');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [resent, setResent] = useState(false);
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
    try {
      await send('/api/resend-verification', 'POST', { email });
      setResent(true);
    } catch (err) {
      setResendError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    }
  };

  return (
    <Container component="main" maxWidth="xs" sx={{ py: { xs: 6, md: 10 } }}>
      <PageTitle>{t('verifyEmail.title')}</PageTitle>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h5">{t('verifyEmail.title')}</Typography>

            {state === 'working' && <Typography variant="body2">{t('verifyEmail.checking')}</Typography>}
            {state === 'done' && (
              <>
                <Alert severity="success">{t('verifyEmail.confirmed')}</Alert>
                <Button component={Link} href="/login" variant="contained">
                  {t('verifyEmail.goToSignIn')}
                </Button>
              </>
            )}

            {(state === 'failed' || state === 'idle') && (
              <>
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
                    <Button type="submit" variant="outlined">
                      {t('verifyEmail.resend')}
                    </Button>
                  </Stack>
                </Form>
              </>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Container>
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

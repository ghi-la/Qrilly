'use client';

import { Alert, Button, Card, CardContent, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Form, PasswordField } from '@/components/form';
import { PageTitle } from '@/components/ui';
import { send } from '@/lib/client';

function ResetPassword() {
  const { t } = useTranslation();
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      await send('/api/reset-password', 'POST', { token, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Container component="main" maxWidth="xs" sx={{ py: { xs: 6, md: 10 } }}>
      <PageTitle>{t('resetPassword.title')}</PageTitle>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h5">{t('resetPassword.title')}</Typography>
            {error && <Alert severity="error">{error}</Alert>}
            {done ? (
              <>
                <Alert severity="success">{t('resetPassword.done')}</Alert>
                <Button component={Link} href="/login" variant="contained">
                  {t('resetPassword.goToSignIn')}
                </Button>
              </>
            ) : token ? (
              <Form onSubmit={submit}>
                <Stack spacing={2}>
                  <PasswordField
                    label={t('resetPassword.newPassword')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <Button type="submit" variant="contained" size="large" disabled={busy}>
                    {busy ? t('auth.working') : t('resetPassword.submit')}
                  </Button>
                </Stack>
              </Form>
            ) : (
              <Alert severity="error">{t('resetPassword.missingToken')}</Alert>
            )}
            {!done && (error || !token) && (
              <Button component={Link} href="/forgot-password" size="small">
                {t('resetPassword.requestNew')}
              </Button>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Container>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPassword />
    </Suspense>
  );
}

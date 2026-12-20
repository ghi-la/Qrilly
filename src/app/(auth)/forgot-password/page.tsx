'use client';

import { Alert, Button, Card, CardContent, Container, Link as MuiLink, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmailField, Form } from '@/components/form';
import { PageTitle } from '@/components/ui';
import { send } from '@/lib/client';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      await send('/api/forgot-password', 'POST', { email });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Container component="main" maxWidth="xs" sx={{ py: { xs: 6, md: 10 } }}>
      <PageTitle>{t('forgotPassword.title')}</PageTitle>
      <Card>
        <CardContent>
          <Form onSubmit={submit}>
            <Stack spacing={2}>
              <Typography variant="h5">{t('forgotPassword.title')}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t('forgotPassword.subtitle')}
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
              {sent && <Alert severity="success">{t('forgotPassword.sentNotice')}</Alert>}
              <EmailField
                label={t('auth.email')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
                fullWidth
              />
              <Button type="submit" variant="contained" size="large" disabled={busy}>
                {busy ? t('auth.working') : t('forgotPassword.send')}
              </Button>
              <Typography variant="body2" textAlign="center">
                <MuiLink component={Link} href="/login">
                  {t('forgotPassword.backToSignIn')}
                </MuiLink>
              </Typography>
            </Stack>
          </Form>
        </CardContent>
      </Card>
    </Container>
  );
}

'use client';

import { Alert, Button, Stack } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AuthLayout from '@/components/AuthLayout';
import { EmailField, Form } from '@/components/form';
import { BusyButton } from '@/components/ui';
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
    <AuthLayout title={t('forgotPassword.title')} subtitle={t('forgotPassword.subtitle')}>
      <Form onSubmit={submit}>
        <Stack spacing={2}>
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
          <BusyButton type="submit" variant="contained" size="large" busy={busy} busyLabel={t('auth.working')}>
            {t('forgotPassword.send')}
          </BusyButton>
          <Button component={Link} href="/login">
            {t('forgotPassword.backToSignIn')}
          </Button>
        </Stack>
      </Form>
    </AuthLayout>
  );
}

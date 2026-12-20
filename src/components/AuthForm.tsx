'use client';

import {
  Alert,
  Checkbox,
  FormControlLabel,
  Link as MuiLink,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { EmailField, Field, Form, PasswordField } from '@/components/form';
import AuthLayout from '@/components/AuthLayout';
import { BusyButton } from '@/components/ui';

/** Registering takes an invitation, which also fixes the email address. */
type Props = { mode: 'login'; invite?: never } | { mode: 'register'; invite: { token: string; email: string } };

export default function AuthForm({ mode, invite }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(invite?.email ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    mode !== 'login'
      ? null
      : searchParams.get('registered')
        ? t('auth.registeredNotice')
        : searchParams.get('passwordChanged')
          ? t('auth.passwordChangedNotice')
          : searchParams.get('expired')
            ? t('auth.sessionExpired')
            : null,
  );
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';

  const MESSAGES: Record<string, string> = {
    'email-not-verified': t('auth.emailNotVerified'),
    'too-many-attempts': t('auth.tooManyAttempts'),
  };

  const submit = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (isRegister) {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: invite?.token, name, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? t('auth.registrationFailed'));
        router.push('/login?registered=1');
        return;
      }

      const result = await signIn('credentials', {
        email,
        password,
        remember: String(remember),
        redirect: false,
      });

      if (result?.error) {
        setError(MESSAGES[result.code ?? ''] ?? t('auth.invalidCredentials'));
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title={isRegister ? t('auth.registerTitle') : t('auth.loginTitle')}
      tabTitle={isRegister ? t('auth.registerTitle') : t('auth.signIn')}
      subtitle={isRegister ? t('auth.registerSubtitle') : t('auth.loginSubtitle')}
    >
      <Form onSubmit={submit}>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity={searchParams.get('expired') ? 'info' : 'success'}>{notice}</Alert>}

          {isRegister && (
            <Field
              name="name"
              label={t('auth.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              fullWidth
            />
          )}

          <EmailField
            label={t('auth.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            slotProps={{ htmlInput: { readOnly: isRegister } }}
            helperText={isRegister ? t('auth.invitedEmailHelper') : undefined}
            required
            fullWidth
          />
          <PasswordField
            label={t('auth.password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />

          {!isRegister && (
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap columnGap={2}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    size="small"
                  />
                }
                label={t('auth.rememberMe')}
              />
              <MuiLink component={Link} href="/forgot-password" variant="body2" sx={{ py: 1.5 }}>
                {t('auth.forgotPassword')}
              </MuiLink>
            </Stack>
          )}

          {isRegister && (
            <Typography variant="body2" color="text.secondary">
              <Trans
                i18nKey="auth.agreeNote"
                components={{
                  terms: <MuiLink component={Link} href="/terms" />,
                  privacy: <MuiLink component={Link} href="/privacy" />,
                }}
              />
            </Typography>
          )}

          <BusyButton type="submit" variant="contained" size="large" busy={busy} busyLabel={t('auth.working')}>
            {isRegister ? t('auth.createAccount') : t('auth.signIn')}
          </BusyButton>

          <Typography variant="body2" color="text.secondary" textAlign="center">
            {isRegister ? (
              <>
                {t('auth.alreadyHaveAccount')}{' '}
                <MuiLink component={Link} href="/login">
                  {t('auth.signIn')}
                </MuiLink>
              </>
            ) : (
              t('auth.inviteOnlyBody')
            )}
          </Typography>
        </Stack>
      </Form>
    </AuthLayout>
  );
}

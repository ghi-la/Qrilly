'use client';

import { Alert, Button, Stack } from '@mui/material';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import AuthLayout from '@/components/AuthLayout';

/** What /register shows without a working invitation link. */
export default function InviteOnly() {
  const { t } = useTranslation();
  return (
    <AuthLayout title={t('auth.inviteOnlyTitle')}>
      <Stack spacing={2}>
        <Alert severity="info">{t('auth.inviteOnlyBody')}</Alert>
        <Button component={Link} href="/login" variant="contained" size="large">
          {t('auth.signIn')}
        </Button>
      </Stack>
    </AuthLayout>
  );
}

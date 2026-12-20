'use client';

import { Alert, Button, Card, CardContent, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import LegalLinks from '@/components/LegalLinks';
import { PageTitle } from '@/components/ui';

/** What /register shows without a working invitation link. */
export default function InviteOnly() {
  const { t } = useTranslation();
  return (
    <Container component="main" maxWidth="xs" sx={{ py: { xs: 6, md: 10 } }}>
      <PageTitle>{t('auth.inviteOnlyTitle')}</PageTitle>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h5">{t('auth.inviteOnlyTitle')}</Typography>
            <Alert severity="info">{t('auth.inviteOnlyBody')}</Alert>
            <Button component={Link} href="/login" variant="contained">
              {t('auth.signIn')}
            </Button>
          </Stack>
        </CardContent>
      </Card>
      <LegalLinks sx={{ mt: 3 }} />
    </Container>
  );
}

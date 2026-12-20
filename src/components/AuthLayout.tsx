'use client';

import { Box, Card, CardContent, Container, Stack, Typography } from '@mui/material';
import Image from 'next/image';
import type { ReactNode } from 'react';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import LegalLinks from '@/components/LegalLinks';
import { PageTitle } from '@/components/ui';

/** What every page outside the app itself shares: sign in, sign up, and the pages emails link to. */
export default function AuthLayout({
  title,
  tabTitle = title,
  subtitle,
  children,
}: {
  title: string;
  /** Names the browser tab, where the heading itself wouldn't say enough. */
  tabTitle?: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <Container component="main" maxWidth="xs" sx={{ py: { xs: 3, md: 8 } }}>
      <PageTitle>{tabTitle}</PageTitle>
      <Stack direction="row" justifyContent="flex-end">
        <LanguageSwitcher />
      </Stack>
      <Box sx={{ mb: 3, textAlign: 'center' }}>
        <Image src="/logo.png" alt="" width={48} height={48} priority />
        <Typography variant="h4" sx={{ mt: 1 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      <Card>
        <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>{children}</CardContent>
      </Card>
      <LegalLinks sx={{ mt: 3 }} />
    </Container>
  );
}

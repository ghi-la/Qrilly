'use client';

import {
  Box,
  Button,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import BoltIcon from '@mui/icons-material/Bolt';
import LockIcon from '@mui/icons-material/Lock';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import LegalLinks from '@/components/LegalLinks';
import { PageTitle } from '@/components/ui';

export default function LandingPage() {
  const { t } = useTranslation();

  const FEATURES = [
    {
      icon: <QrCode2Icon color="primary" />,
      title: t('landing.features.standards.title'),
      body: t('landing.features.standards.body'),
    },
    {
      icon: <BoltIcon color="primary" />,
      title: t('landing.features.presets.title'),
      body: t('landing.features.presets.body'),
    },
    {
      icon: <LockIcon color="primary" />,
      title: t('landing.features.encrypted.title'),
      body: t('landing.features.encrypted.body'),
    },
  ];

  return (
    <Container maxWidth="lg" sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <PageTitle>{t('landing.overline')}</PageTitle>
      <Stack component="header" direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Image src="/logo.png" alt="" width={32} height={32} priority />
          <Typography variant="h6" component="p" fontWeight={800}>
            Qrilly
          </Typography>
        </Stack>
        <LanguageSwitcher />
      </Stack>

      <Box component="main" sx={{ flex: 1, py: { xs: 6, md: 12 } }}>
        <Typography variant="overline" color="text.secondary">
          {t('landing.overline')}
        </Typography>
        <Typography variant="h1" sx={{ fontSize: { xs: '2.5rem', md: '4rem' }, lineHeight: 1.1, mt: 1, maxWidth: '16ch' }}>
          {t('landing.heading')}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: '1.125rem', lineHeight: 1.6, mt: 3, maxWidth: '60ch' }}>
          {t('landing.subheading')}
        </Typography>

        <Button
          component={Link}
          href="/login"
          variant="contained"
          size="large"
          sx={{ mt: 4, px: 4, width: { xs: '100%', sm: 'auto' } }}
        >
          {t('landing.signIn')}
        </Button>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          {t('auth.inviteOnlyBody')}
        </Typography>

        <Box
          component="ul"
          role="list"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            mt: { xs: 8, md: 12 },
            display: 'grid',
            gridTemplateColumns: { md: 'repeat(3, 1fr)' },
            gap: { xs: 4, md: 5 },
          }}
        >
          {FEATURES.map((feature) => (
            <Box component="li" key={feature.title} sx={{ borderTop: 2, borderColor: 'text.primary', pt: 2 }}>
              {feature.icon}
              <Typography variant="h6" sx={{ mt: 1 }}>
                {feature.title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: '60ch' }}>
                {feature.body}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
      <LegalLinks sx={{ py: 2 }} />
    </Container>
  );
}

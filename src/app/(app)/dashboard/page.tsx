'use client';

import { Alert, Button, Card, CardContent, Skeleton, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AddIcon from '@mui/icons-material/Add';
import DescriptionIcon from '@mui/icons-material/Description';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import InvoiceCard, { type InvoiceCardData } from '@/components/InvoiceCard';
import { fetcher } from '@/lib/client';
import { INVOICE_TTL_DAYS } from '@/lib/expiry';
import { isSwissIban } from '@/lib/qrbill';
import {
  EmptyState,
  ErrorNote,
  ItemList,
  LoadingRows,
  PageHeader,
  focusContent,
  linkCard,
  tabularNums,
} from '@/components/ui';

export default function DashboardPage() {
  const { t } = useTranslation();
  const { data: stats, error: statsError, mutate: mutateStats } = useSWR<{
    invoiceCount: number;
    unbilledEntries: { count: number; clientCount: number };
  }>('/api/stats', fetcher);
  const { data: presets } = useSWR<{ _id: string; iban: string; isDefault: boolean }[]>('/api/company-presets', fetcher);
  const needsIban = presets !== undefined && presets.length > 0 && !presets.some((p) => isSwissIban(p.iban));
  const {
    data: invoices,
    error,
    isLoading,
    mutate: mutateInvoices,
  } = useSWR<InvoiceCardData[]>('/api/invoices?limit=6', fetcher);

  const refresh = async () => {
    await Promise.all([mutateInvoices(), mutateStats()]);
    focusContent();
  };

  const cards = [
    {
      href: '/invoices',
      label: t('dashboard.availableInvoices'),
      value: stats?.invoiceCount,
      caption: t('dashboard.availableCaption', { days: INVOICE_TTL_DAYS }),
    },
    {
      href: '/entries',
      label: t('dashboard.unbilledWork'),
      value: stats?.unbilledEntries.count,
      caption: stats?.unbilledEntries.clientCount
        ? t('dashboard.clientsWaiting', { count: stats.unbilledEntries.clientCount })
        : t('dashboard.entriesLogged'),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        action={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button
              component={Link}
              href="/entries"
              variant="outlined"
              startIcon={<AccessTimeIcon />}
            >
              {t('dashboard.quickWorkLog')}
            </Button>
            <Button component={Link} href="/invoices/new" variant="contained" startIcon={<AddIcon />}>
              {t('dashboard.newInvoice')}
            </Button>
          </Stack>
        }
      />

      {needsIban && (
        <Alert
          severity="warning"
          sx={{ mb: 3 }}
          action={<Button component={Link} href="/settings#company-presets">{t('invoiceEditor.ibanMissingAction')}</Button>}
        >
          {t('invoiceEditor.ibanMissingTitle')}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 4 }}>
        {cards.map((card) => (
          <Grid size={6} key={card.href}>
            <Card
              component={Link}
              href={card.href}
              sx={{ display: 'block', height: '100%', textDecoration: 'none', ...linkCard }}
            >
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  {card.label}
                </Typography>
                {/* A dash if it can't be known: a zero would be a claim. */}
                <Typography variant="h4" component="p" sx={{ my: 0.5, ...tabularNums }}>
                  {card.value ?? (statsError ? '–' : <Skeleton width="2ch" />)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {card.caption}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Typography variant="h6" gutterBottom>
        {t('dashboard.recentInvoices')}
      </Typography>

      {isLoading ? (
        <LoadingRows />
      ) : error && !invoices ? (
        <ErrorNote error={error.message} onRetry={() => mutateInvoices()} />
      ) : (invoices ?? []).length === 0 ? (
        <EmptyState
          icon={<DescriptionIcon />}
          title={t('dashboard.noInvoicesYet')}
          description={t('dashboard.noInvoicesDescription', { days: INVOICE_TTL_DAYS })}
          action={
            <Button component={Link} href="/invoices/new" variant="outlined">
              {t('dashboard.newInvoice')}
            </Button>
          }
        />
      ) : (
        <ItemList>
          {(invoices ?? []).map((invoice) => (
            <li key={invoice._id}>
              <InvoiceCard invoice={invoice} onChanged={refresh} showDueDate={false} headingLevel="h3" />
            </li>
          ))}
        </ItemList>
      )}
    </>
  );
}

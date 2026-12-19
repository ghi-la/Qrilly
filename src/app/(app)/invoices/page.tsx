'use client';

import { Button, IconButton, MenuItem, Stack, TextField, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import InvoiceCard, { type InvoiceCardData } from '@/components/InvoiceCard';
import { fetcher } from '@/lib/client';
import { INVOICE_TTL_DAYS } from '@/lib/expiry';
import { EmptyState, Loading, PageHeader } from '@/components/ui';

type SortField = 'created' | 'client' | 'company' | 'amount' | 'number';

function compare(a: InvoiceCardData, b: InvoiceCardData, field: SortField): number {
  switch (field) {
    case 'client':
      return (a.debtor?.name ?? '').localeCompare(b.debtor?.name ?? '');
    case 'company':
      return (a.creditor?.name ?? '').localeCompare(b.creditor?.name ?? '');
    case 'amount':
      return (a.totals?.total ?? 0) - (b.totals?.total ?? 0);
    case 'number':
      return a.number.localeCompare(b.number, undefined, { numeric: true });
    case 'created':
    default:
      // Every invoice lives equally long, so expiry order is creation order.
      return new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
  }
}

export default function InvoicesPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('created');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const SORT_FIELDS: { value: SortField; label: string }[] = [
    { value: 'created', label: t('invoices.sortFields.created') },
    { value: 'client', label: t('invoices.sortFields.client') },
    { value: 'company', label: t('invoices.sortFields.company') },
    { value: 'amount', label: t('invoices.sortFields.amount') },
    { value: 'number', label: t('invoices.sortFields.number') },
  ];

  const { data, isLoading, mutate } = useSWR<InvoiceCardData[]>(
    search ? `/api/invoices?${new URLSearchParams({ q: search })}` : '/api/invoices',
    fetcher,
  );

  const sorted = useMemo(() => {
    const rows = [...(data ?? [])].sort((a, b) => compare(a, b, sortField));
    if (sortDir === 'desc') rows.reverse();
    return rows;
  }, [data, sortField, sortDir]);

  return (
    <>
      <PageHeader
        title={t('invoices.title')}
        subtitle={t('invoices.subtitle', { days: INVOICE_TTL_DAYS })}
        action={
          <Button component={Link} href="/invoices/new" variant="contained" startIcon={<AddIcon />}>
            {t('invoices.newInvoice')}
          </Button>
        }
      />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <TextField
          label={t('invoices.search')}
          placeholder={t('invoices.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          fullWidth
        />
        <Stack direction="row" spacing={1} sx={{ minWidth: { sm: 220 } }}>
          <TextField
            select
            label={t('invoices.sortBy')}
            value={sortField}
            onChange={(e) => setSortField(e.target.value as SortField)}
            fullWidth
          >
            {SORT_FIELDS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <Tooltip title={sortDir === 'asc' ? t('invoices.ascending') : t('invoices.descending')}>
            <IconButton
              onClick={() => setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'))}
              aria-label={t('invoices.toggleSortDirection')}
              sx={{ flexShrink: 0 }}
            >
              {sortDir === 'asc' ? <ArrowUpwardIcon /> : <ArrowDownwardIcon />}
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {isLoading ? (
        <Loading />
      ) : sorted.length === 0 ? (
        <EmptyState
          title={t('invoices.nothingHereTitle')}
          description={
            search
              ? t('invoices.noMatchDescription')
              : t('invoices.nothingHereDescription', { days: INVOICE_TTL_DAYS })
          }
          action={
            <Button component={Link} href="/invoices/new" variant="contained">
              {t('invoices.newInvoice')}
            </Button>
          }
        />
      ) : (
        <Stack spacing={1}>
          {sorted.map((invoice) => (
            <InvoiceCard key={invoice._id} invoice={invoice} onChanged={() => mutate()} />
          ))}
        </Stack>
      )}
    </>
  );
}

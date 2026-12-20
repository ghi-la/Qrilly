'use client';

import { Box, Button, IconButton, MenuItem, Stack, TextField, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DescriptionIcon from '@mui/icons-material/Description';
import SearchOffIcon from '@mui/icons-material/SearchOff';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import InvoiceCard, { type InvoiceCardData } from '@/components/InvoiceCard';
import { fetcher } from '@/lib/client';
import { INVOICE_TTL_DAYS } from '@/lib/expiry';
import { EmptyState, ErrorNote, ItemList, LoadingRows, PageHeader, focusContent } from '@/components/ui';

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

  const { data, error, isLoading, mutate } = useSWR<InvoiceCardData[]>('/api/invoices', fetcher);

  const sorted = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rows = (data ?? [])
      .filter((invoice) => `${invoice.number}\n${invoice.debtor?.name ?? ''}`.toLowerCase().includes(query))
      .toSorted((a, b) => compare(a, b, sortField));
    return sortDir === 'desc' ? rows.toReversed() : rows;
  }, [data, search, sortField, sortDir]);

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

      <Box component="search">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
          <TextField
            type="search"
            name="q"
            label={t('invoices.search')}
            placeholder={t('invoices.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            slotProps={{ htmlInput: { enterKeyHint: 'search', spellCheck: false } }}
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
                aria-label={`${t('invoices.toggleSortDirection')} (${sortDir === 'asc' ? t('invoices.ascending') : t('invoices.descending')})`}
                sx={{ flexShrink: 0 }}
              >
                {sortDir === 'asc' ? <ArrowUpwardIcon /> : <ArrowDownwardIcon />}
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {isLoading ? (
        <LoadingRows />
      ) : error && !data ? (
        <ErrorNote error={error.message} onRetry={() => mutate()} />
      ) : sorted.length === 0 ? (
        search.trim() ? (
          <EmptyState
            icon={<SearchOffIcon />}
            title={t('invoices.noMatchTitle')}
            description={t('invoices.noMatchDescription')}
            action={
              <Button variant="outlined" onClick={() => setSearch('')}>
                {t('invoices.clearSearch')}
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<DescriptionIcon />}
            title={t('invoices.nothingHereTitle')}
            description={t('invoices.nothingHereDescription', { days: INVOICE_TTL_DAYS })}
            action={
              <Button component={Link} href="/invoices/new" variant="outlined">
                {t('invoices.newInvoice')}
              </Button>
            }
          />
        )
      ) : (
        <ItemList>
          {sorted.map((invoice) => (
            <li key={invoice._id}>
              <InvoiceCard invoice={invoice} onChanged={() => mutate().then(focusContent)} />
            </li>
          ))}
        </ItemList>
      )}
    </>
  );
}

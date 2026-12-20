'use client';

import { Alert, Button, Stack } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DownloadIcon from '@mui/icons-material/Download';
import VisibilityIcon from '@mui/icons-material/Visibility';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import DeleteInvoiceDialog from '@/components/DeleteInvoiceDialog';
import ExpiryChip from '@/components/ExpiryChip';
import InvoiceEditor from '@/components/InvoiceEditor';
import { EmptyState, ErrorNote, Loading, PageHeader } from '@/components/ui';
import { fetcher } from '@/lib/client';
import { INVOICE_TTL_DAYS } from '@/lib/expiry';

export default function InvoicePage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: invoice, error } = useSWR(`/api/invoices/${id}`, fetcher);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // An old link to an expired invoice is an expected visit, not a failure.
  if (error?.status === 404) {
    return (
      <EmptyState
        wholePage
        title={t('invoices.goneTitle')}
        description={t('invoices.goneDescription', { days: INVOICE_TTL_DAYS })}
        action={
          <Button component={Link} href="/invoices" variant="contained">
            {t('invoices.backToInvoices')}
          </Button>
        }
      />
    );
  }
  if (error && !invoice) return <ErrorNote error={error.message} />;
  if (!invoice) return <Loading label={t('invoices.loadingInvoice')} />;

  return (
    <>
      <PageHeader
        title={t('invoices.invoiceWithNumber', { number: invoice.number })}
        subtitle={invoice.debtor?.name}
        action={<ExpiryChip expiresAt={invoice.expiresAt} />}
      />

      <Alert severity="info" sx={{ mb: 2 }}>
        {t('invoices.downloadNotice', { days: INVOICE_TTL_DAYS })}
      </Alert>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 3 }}>
        <Button variant="contained" startIcon={<DownloadIcon />} href={`/api/invoices/${id}/pdf`}>
          {t('invoices.downloadPdf')}
        </Button>
        <Button
          variant="outlined"
          startIcon={<VisibilityIcon />}
          href={`/api/invoices/${id}/pdf?inline=1`}
          target="_blank"
          rel="noopener"
        >
          {t('invoices.preview')}
        </Button>
        <Button
          variant="outlined"
          color="error"
          startIcon={<DeleteOutlineIcon />}
          onClick={() => setDeleteOpen(true)}
        >
          {t('invoices.delete')}
        </Button>
      </Stack>

      <InvoiceEditor invoiceId={id} />

      <DeleteInvoiceDialog
        open={deleteOpen}
        invoice={invoice}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => router.push('/invoices')}
      />
    </>
  );
}

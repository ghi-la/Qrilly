'use client';

import {
  Card,
  CardContent,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DownloadIcon from '@mui/icons-material/Download';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VisibilityIcon from '@mui/icons-material/Visibility';
import Link from 'next/link';
import { useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import DeleteInvoiceDialog from '@/components/DeleteInvoiceDialog';
import ExpiryChip from '@/components/ExpiryChip';
import { formatDate, formatMoney } from '@/lib/client';

export interface InvoiceCardData {
  _id: string;
  number: string;
  currency: 'CHF' | 'EUR';
  issueDate: string;
  dueDate: string;
  expiresAt: string;
  debtor: { name: string };
  creditor: { name: string };
  totals: { total: number };
  entryCount?: number;
}

export default function InvoiceCard({
  invoice,
  onChanged,
  showDueDate = true,
}: {
  invoice: InvoiceCardData;
  onChanged: () => void | Promise<unknown>;
  showDueDate?: boolean;
}) {
  const { t } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const openMenu = (event: MouseEvent<HTMLElement>) => {
    // The whole card is a link; the menu button must not follow it.
    event.preventDefault();
    event.stopPropagation();
    setAnchor(event.currentTarget);
  };
  const closeMenu = () => setAnchor(null);

  const amount = (
    <Typography variant="subtitle1" whiteSpace="nowrap">
      {formatMoney(invoice.totals?.total ?? 0, invoice.currency)}
    </Typography>
  );

  return (
    <>
      <Card component={Link} href={`/invoices/${invoice._id}`} sx={{ textDecoration: 'none' }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack spacing={1}>
            <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="flex-start">
              <Stack sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="subtitle1" noWrap>
                  {invoice.debtor?.name || t('invoiceCard.untitledClient')}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {invoice.number} - {t('invoiceCard.issued', { date: formatDate(invoice.issueDate) })}
                  {showDueDate && ` - ${t('invoiceCard.due', { date: formatDate(invoice.dueDate) })}`}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
                <Stack
                  direction="row"
                  spacing={1.5}
                  alignItems="center"
                  sx={{ display: { xs: 'none', sm: 'flex' } }}
                >
                  <ExpiryChip expiresAt={invoice.expiresAt} />
                  {amount}
                </Stack>
                <IconButton size="small" aria-label={t('invoiceCard.quickActions')} onClick={openMenu}>
                  <MoreVertIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Stack>

            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ display: { xs: 'flex', sm: 'none' } }}
            >
              <ExpiryChip expiresAt={invoice.expiresAt} />
              {amount}
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={closeMenu}>
        <MenuItem component="a" href={`/api/invoices/${invoice._id}/pdf`} onClick={closeMenu}>
          <ListItemIcon>
            <DownloadIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t('invoices.downloadPdf')}</ListItemText>
        </MenuItem>
        <MenuItem
          component="a"
          href={`/api/invoices/${invoice._id}/pdf?inline=1`}
          target="_blank"
          rel="noopener"
          onClick={closeMenu}
        >
          <ListItemIcon>
            <VisibilityIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t('invoices.preview')}</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            closeMenu();
            setDeleteOpen(true);
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon>
            <DeleteOutlineIcon fontSize="small" color="error" />
          </ListItemIcon>
          <ListItemText>{t('invoices.delete')}</ListItemText>
        </MenuItem>
      </Menu>

      <DeleteInvoiceDialog
        open={deleteOpen}
        invoice={invoice}
        onClose={() => setDeleteOpen(false)}
        onDeleted={onChanged}
      />
    </>
  );
}

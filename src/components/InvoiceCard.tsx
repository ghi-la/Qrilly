'use client';

import {
  Card,
  CardContent,
  IconButton,
  Link as MuiLink,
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
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import DeleteInvoiceDialog from '@/components/DeleteInvoiceDialog';
import ExpiryChip from '@/components/ExpiryChip';
import { useToast } from '@/components/Toast';
import { linkCard, tabularNums } from '@/components/ui';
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
  headingLevel = 'h2',
}: {
  invoice: InvoiceCardData;
  onChanged: () => void | Promise<unknown>;
  showDueDate?: boolean;
  headingLevel?: 'h2' | 'h3';
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const closeMenu = () => setAnchor(null);

  const amount = (
    <Typography variant="subtitle1" whiteSpace="nowrap" sx={{ ...tabularNums, minWidth: { sm: 120 }, textAlign: 'right' }}>
      {formatMoney(invoice.totals?.total ?? 0, invoice.currency)}
    </Typography>
  );

  return (
    <>
      {/* Only the title is the link, stretched over the card, so the menu button
          stays a separate control instead of sitting inside a link. */}
      <Card component="article" sx={{ position: 'relative', ...linkCard }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack spacing={1}>
            <Stack direction="row" spacing={1} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }}>
              <Stack sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="subtitle1" component={headingLevel} sx={{ overflowWrap: 'anywhere' }}>
                  <MuiLink
                    component={Link}
                    href={`/invoices/${invoice._id}`}
                    color="inherit"
                    underline="none"
                    sx={{ '&:focus-visible': { outline: 'none' }, '&::after': { content: '""', position: 'absolute', inset: 0 } }}
                  >
                    {invoice.debtor?.name || t('invoiceCard.untitledClient')}
                  </MuiLink>
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {invoice.number} · {t('invoiceCard.issued', { date: formatDate(invoice.issueDate) })}
                  {showDueDate && ` · ${t('invoiceCard.due', { date: formatDate(invoice.dueDate) })}`}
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
                <IconButton
                  aria-label={t('invoiceCard.quickActions', { number: invoice.number })}
                  aria-haspopup="menu"
                  aria-expanded={Boolean(anchor)}
                  onClick={(e) => setAnchor(e.currentTarget)}
                  sx={{ position: 'relative', zIndex: 1 }}
                >
                  <MoreVertIcon />
                </IconButton>
              </Stack>
            </Stack>

            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
              sx={{ display: { xs: 'flex', sm: 'none' } }}
            >
              <ExpiryChip expiresAt={invoice.expiresAt} />
              {amount}
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={closeMenu}>
        <MenuItem component="a" href={`/api/invoices/${invoice._id}/pdf`} download onClick={closeMenu}>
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
        onDeleted={() => {
          toast(t('invoices.deleted'));
          return onChanged();
        }}
      />
    </>
  );
}

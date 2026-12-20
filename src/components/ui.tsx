'use client';

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Names the browser tab after the page; the part that differs comes first.
 * React moves it into <head>. The root layout sets no title, as the first wins.
 */
export const PageTitle = ({ children }: { children: string }) => <title>{`${children} | Qrilly`}</title>;

const CONTENT_ID = 'content';

/** Where the skip link leads, and where focus goes when what had it is removed. */
export const focusContent = () => document.getElementById(CONTENT_ID)?.focus();

/** The page's one h1. Focusable from code only, and kept clear of the fixed app bar. */
const pageHeading = { component: 'h1', id: CONTENT_ID, tabIndex: -1, sx: { scrollMarginTop: 88 } } as const;

/** Items that belong together, announced as a list. Children are <li>. */
export function ItemList({ children, spacing = 1 }: { children: ReactNode; spacing?: number }) {
  return (
    // Safari drops list semantics along with the bullets unless the role is spelled out.
    <Stack component="ul" role="list" spacing={spacing} sx={{ listStyle: 'none', p: 0, m: 0 }}>
      {children}
    </Stack>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      justifyContent="space-between"
      sx={{ mb: 3 }}
    >
      <Box>
        <PageTitle>{title}</PageTitle>
        <Typography variant="h4" {...pageHeading}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {action}
    </Stack>
  );
}

export function EmptyState({
  title,
  description,
  action,
  wholePage = false,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  /** Set when this is all the page shows, so its title is the page's heading. */
  wholePage?: boolean;
}) {
  return (
    <Card>
      <CardContent sx={{ textAlign: 'center', py: 6 }}>
        {wholePage && <PageTitle>{title}</PageTitle>}
        <Typography variant="h6" gutterBottom {...(wholePage && pageHeading)}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: action ? 3 : 0 }}>
          {description}
        </Typography>
        {action}
      </CardContent>
    </Card>
  );
}

export function Loading({ label }: { label?: string }) {
  const { t } = useTranslation();
  const labelId = useId();
  return (
    <Stack alignItems="center" spacing={2} sx={{ py: 8 }}>
      <CircularProgress size={28} aria-labelledby={labelId} />
      <Typography id={labelId} variant="body2" color="text.secondary">
        {label ?? t('common.loading')}
      </Typography>
    </Stack>
  );
}

export function ErrorNote({ error }: { error?: string | null }) {
  if (!error) return null;
  return <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  /** Why the last attempt failed; the dialog stays open to show it. */
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <ErrorNote error={error} />
        <DialogContentText>{message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>{cancelLabel ?? t('common.cancel')}</Button>
        <Button
          color="error"
          variant="contained"
          onClick={onConfirm}
          disabled={busy}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {confirmLabel ?? t('common.delete')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

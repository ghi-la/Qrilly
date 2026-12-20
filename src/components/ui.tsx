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
  Skeleton,
  Stack,
  Typography,
  type ButtonProps,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import Link from 'next/link';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { visuallyHidden } from './form';

/**
 * Names the browser tab after the page; the part that differs comes first.
 * React moves it into <head>. The root layout sets no title, as the first wins.
 */
export const PageTitle = ({ children }: { children: string }) => <title>{`${children} | Qrilly`}</title>;

const CONTENT_ID = 'content';

/** Where the skip link leads, and where focus goes when what had it is removed. */
export const focusContent = () => document.getElementById(CONTENT_ID)?.focus();

/** Keeps what is scrolled to clear of the mobile app bar. */
export const SCROLL_MARGIN = 88;

/** The page's one h1. Focusable from code only. */
const pageHeading = { component: 'h1', id: CONTENT_ID, tabIndex: -1, sx: { scrollMarginTop: SCROLL_MARGIN } } as const;

/** Digits of equal width, so amounts line up and don't jitter as they change. */
export const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const;

/** A card that is one big link: shows that it can be clicked, and where the keyboard is. */
export const linkCard = {
  transition: 'border-color 200ms, background-color 200ms',
  '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
  '&:focus-visible, &:has(a:focus-visible)': { outline: '3px solid', outlineColor: 'secondary.main', outlineOffset: 2 },
} as const;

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
  back,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  /** The page one level up, for pages that aren't in the navigation themselves. */
  back?: { href: string; label: string };
}) {
  return (
    <Box sx={{ mb: 3 }}>
      {back && (
        <Button component={Link} href={back.href} size="small" startIcon={<ArrowBackIcon />} sx={{ ml: -0.5, mb: 1 }}>
          {back.label}
        </Button>
      )}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
      >
        <Box sx={{ minWidth: 0 }}>
          <PageTitle>{title}</PageTitle>
          <Typography variant="h4" {...pageHeading}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: '72ch' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {action && <Box sx={{ flexShrink: 0, '& > .MuiButton-root': { width: { xs: '100%', sm: 'auto' } } }}>{action}</Box>}
      </Stack>
    </Box>
  );
}

/** A titled block of a page. */
export function Section({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card component="section" id={id} sx={{ scrollMarginTop: SCROLL_MARGIN }}>
      <CardContent sx={{ p: { xs: 2, sm: 3 }, '&:last-child': { pb: { xs: 2, sm: 3 } } }}>
        <Typography variant="h6">{title}</Typography>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: '72ch' }}>
            {description}
          </Typography>
        )}
        <Box sx={{ mt: 2 }}>{children}</Box>
      </CardContent>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  wholePage = false,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  /** Decoration only: the title already says it. */
  icon?: ReactNode;
  /** Set when this is all the page shows, so its title is the page's heading. */
  wholePage?: boolean;
}) {
  return (
    <Card>
      <CardContent sx={{ textAlign: 'center', py: 6 }}>
        {wholePage && <PageTitle>{title}</PageTitle>}
        {icon && <Box sx={{ color: 'text.secondary', mb: 1, '& svg': { fontSize: 40 } }}>{icon}</Box>}
        <Typography variant="h6" gutterBottom {...(wholePage && pageHeading)}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: '48ch', mx: 'auto', mb: action ? 3 : 0 }}>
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

/** Stands in for rows about to load, at their size, so nothing jumps when they arrive. */
export function LoadingRows({ rows = 3, height = 74, label }: { rows?: number; height?: number; label?: string }) {
  const { t } = useTranslation();
  return (
    <Stack spacing={1}>
      <Box role="status" sx={visuallyHidden}>
        {label ?? t('common.loading')}
      </Box>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={height} />
      ))}
    </Stack>
  );
}

export function ErrorNote({ error, onRetry }: { error?: string | null; onRetry?: () => void }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <Alert
      severity="error"
      sx={{ mb: 2 }}
      action={onRetry && <Button color="inherit" onClick={onRetry}>{t('common.retry')}</Button>}
    >
      {error}
    </Alert>
  );
}

/** A button for something that takes a moment: shows so, and can't be pressed twice. */
export function BusyButton({
  busy,
  busyLabel,
  disabled,
  startIcon,
  children,
  ...props
}: ButtonProps & { busy: boolean; busyLabel?: string }) {
  return (
    <Button
      {...props}
      disabled={busy || disabled}
      startIcon={busy ? <CircularProgress size={16} color="inherit" aria-hidden /> : startIcon}
    >
      {(busy && busyLabel) || children}
    </Button>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  busy = false,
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
  const titleId = useId();
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <ErrorNote error={error} />
        <DialogContentText>{message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>{cancelLabel ?? t('common.cancel')}</Button>
        <BusyButton color="error" variant="contained" onClick={onConfirm} busy={busy}>
          {confirmLabel ?? t('common.delete')}
        </BusyButton>
      </DialogActions>
    </Dialog>
  );
}

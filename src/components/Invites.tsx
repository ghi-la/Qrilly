'use client';

import { Alert, Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { EmailField, Form } from '@/components/form';
import { useToast } from '@/components/Toast';
import { BusyButton, ConfirmDialog, ErrorNote, ItemList, Section, focusContent } from '@/components/ui';
import { fetcher, formatMoment, send } from '@/lib/client';

interface PendingInvite {
  _id: string;
  email: string;
  expiresAt: string;
}

/** Admin only: creates sign-up links to pass on, and withdraws unused ones. */
export default function Invites() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, error: loadError, mutate } = useSWR<PendingInvite[]>('/api/invites', fetcher);
  const [email, setEmail] = useState('');
  const [created, setCreated] = useState<{ email: string; url: string } | null>(null);
  const [copyResult, setCopyResult] = useState<'copied' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingWithdraw, setPendingWithdraw] = useState<PendingInvite | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>, fail: (message: string | null) => void) => {
    fail(null);
    setBusy(true);
    try {
      await action();
      await mutate();
    } catch (err) {
      fail(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setBusy(false);
    }
  };

  const invite = () =>
    run(async () => {
      setCreated(await send('/api/invites', 'POST', { email }));
      setCopyResult(null);
      setEmail('');
    }, setError);

  const withdraw = () =>
    run(async () => {
      if (!pendingWithdraw) return;
      await send(`/api/invites/${pendingWithdraw._id}`, 'DELETE');
      if (created?.email === pendingWithdraw.email) setCreated(null);
      setPendingWithdraw(null);
      toast(t('invites.withdrawn'));
      focusContent();
    }, setWithdrawError);

  const copy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.url);
      setCopyResult('copied');
    } catch {
      // Refused, or missing outside https. The link can still be selected by hand.
      setCopyResult('failed');
    }
  };

  return (
    <Section title={t('invites.title')} description={t('invites.description')}>
      <ErrorNote error={error ?? loadError?.message} />

      <Form
        onSubmit={invite}
        key={created?.url}
        sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'flex-start', gap: 2 }}
      >
        <EmailField
          label={t('invites.email')}
          name="invitee"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          fullWidth
        />
        <BusyButton type="submit" variant="outlined" busy={busy} sx={{ flexShrink: 0, minHeight: 40 }}>
          {t('invites.create')}
        </BusyButton>
      </Form>

      {created && (
        <Alert severity="success" sx={{ mt: 2, '& .MuiAlert-message': { flex: 1, minWidth: 0 } }}>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            {t('invites.created', { email: created.email })}
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              label={t('invites.link')}
              value={created.url}
              size="small"
              onFocus={(e) => e.target.select()}
              slotProps={{ htmlInput: { readOnly: true } }}
              sx={{ flex: 1 }}
            />
            <Button onClick={copy}>{t('invites.copy')}</Button>
          </Stack>
          <Box role="status">{copyResult && t(`invites.${copyResult}`)}</Box>
        </Alert>
      )}

      {data && data.length > 0 && (
        <Stack spacing={1} sx={{ mt: 3 }}>
          <Typography variant="subtitle2" component="h3">
            {t('invites.pending')}
          </Typography>
          <ItemList>
            {data.map((pending) => (
              <Stack component="li" key={pending._id} direction="row" alignItems="center" spacing={1}>
                <Stack sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {pending.email}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t('invites.expires', { date: formatMoment(pending.expiresAt) })}
                  </Typography>
                </Stack>
                <IconButton
                  onClick={() => {
                    setWithdrawError(null);
                    setPendingWithdraw(pending);
                  }}
                  disabled={busy}
                  aria-label={t('invites.withdraw', { email: pending.email })}
                >
                  <DeleteOutlineIcon />
                </IconButton>
              </Stack>
            ))}
          </ItemList>
        </Stack>
      )}

      <ConfirmDialog
        busy={busy}
        error={withdrawError}
        open={Boolean(pendingWithdraw)}
        title={t('invites.withdrawTitle')}
        message={t('invites.withdrawMessage', { email: pendingWithdraw?.email })}
        confirmLabel={t('invites.withdrawConfirm')}
        onClose={() => setPendingWithdraw(null)}
        onConfirm={withdraw}
      />
    </Section>
  );
}

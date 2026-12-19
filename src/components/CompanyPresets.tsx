'use client';

import { Avatar, Button, Card, CardContent, Chip, IconButton, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/Edit';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import CompanyPresetDialog, { type CompanyPresetRecord } from '@/components/CompanyPresetDialog';
import { ConfirmDialog, ErrorNote, Loading } from '@/components/ui';
import { fetcher, send } from '@/lib/client';
import { MAX_COMPANY_PRESETS } from '@/lib/companyPresets';
import { formatIban, isSwissIban } from '@/lib/qrbill';

/** The companies this user bills as - part of the account settings. */
export default function CompanyPresets() {
  const { t } = useTranslation();
  const { data, isLoading, mutate } = useSWR<CompanyPresetRecord[]>('/api/company-presets', fetcher);
  const [editing, setEditing] = useState<CompanyPresetRecord | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CompanyPresetRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);

  // "Add your IBAN" links elsewhere point at #company-presets. The browser
  // looks for it before this card has its content, so scroll once it does.
  useEffect(() => {
    if (!isLoading && window.location.hash === '#company-presets') card.current?.scrollIntoView();
  }, [isLoading]);

  const presets = data ?? [];
  const limitReached = presets.length >= MAX_COMPANY_PRESETS;

  const openDialog = (preset: CompanyPresetRecord | null) => {
    setEditing(preset);
    setOpen(true);
  };

  const remove = async () => {
    if (!pendingDelete?._id) return;
    setError(null);
    setDeleting(true);
    try {
      await send(`/api/company-presets/${pendingDelete._id}`, 'DELETE');
      void mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('companyPresets.couldNotBeDeleted'));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <Card ref={card} id="company-presets" sx={{ mt: 3, scrollMarginTop: 88 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          {t('companyPresets.title')}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t('companyPresets.description', { max: MAX_COMPANY_PRESETS })}
        </Typography>

        <ErrorNote error={error} />

        {isLoading ? (
          <Loading />
        ) : (
          <Stack spacing={1}>
            {presets.map((preset) => (
              <Card key={preset._id} variant="outlined">
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Avatar
                      src={preset.logoFileId ? `/api/files/${preset.logoFileId}` : undefined}
                      variant="rounded"
                      sx={{ bgcolor: 'action.hover', color: 'text.primary' }}
                    >
                      {preset.name.slice(0, 1).toUpperCase()}
                    </Avatar>
                    <Stack sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="subtitle1" noWrap>
                          {preset.name}
                        </Typography>
                        {preset.isDefault && presets.length > 1 && (
                          <Chip size="small" label={t('companyPresets.default')} color="primary" />
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {preset.creditor?.name} -{' '}
                        {isSwissIban(preset.iban) ? formatIban(preset.iban) : t('companyPresets.ibanMissing')}
                      </Typography>
                    </Stack>
                    <IconButton onClick={() => openDialog(preset)} aria-label={t('companyPresets.edit')}>
                      <EditIcon />
                    </IconButton>
                    {/* The last one stays: every account has at least one. */}
                    {presets.length > 1 && (
                      <IconButton onClick={() => setPendingDelete(preset)} aria-label={t('companyPresets.delete')}>
                        <DeleteOutlineIcon />
                      </IconButton>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        )}

        <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 2 }}>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => openDialog(null)}
            disabled={isLoading || limitReached}
            sx={{ flexShrink: 0 }}
          >
            {t('companyPresets.add')}
          </Button>
          {limitReached && (
            <Typography variant="caption" color="text.secondary">
              {t('companyPresets.limitReached', { max: MAX_COMPANY_PRESETS })}
            </Typography>
          )}
        </Stack>
      </CardContent>

      <CompanyPresetDialog open={open} preset={editing} onClose={() => setOpen(false)} onSaved={() => mutate()} />
      <ConfirmDialog
        busy={deleting}
        open={Boolean(pendingDelete)}
        title={t('companyPresets.deleteConfirmTitle')}
        message={t('companyPresets.deleteConfirmMessage')}
        onClose={() => setPendingDelete(null)}
        onConfirm={remove}
      />
    </Card>
  );
}

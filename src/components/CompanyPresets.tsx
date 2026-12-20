'use client';

import { Avatar, Button, Card, CardContent, Chip, IconButton, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/Edit';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import CompanyPresetDialog, { type CompanyPresetRecord } from '@/components/CompanyPresetDialog';
import { ConfirmDialog, ErrorNote, ItemList, LoadingRows, Section, focusContent } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { fetcher, send } from '@/lib/client';
import { MAX_COMPANY_PRESETS } from '@/lib/companyPresets';
import { formatIban, isSwissIban } from '@/lib/qrbill';

/** The companies this user bills as - part of the account settings. */
export default function CompanyPresets() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, error: loadError, isLoading, mutate } = useSWR<CompanyPresetRecord[]>('/api/company-presets', fetcher);
  const [editing, setEditing] = useState<CompanyPresetRecord | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CompanyPresetRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  // "Add your IBAN" links elsewhere point at #company-presets. The browser
  // looks for it before this has its content, so scroll once it does.
  useEffect(() => {
    if (!isLoading && window.location.hash === '#company-presets') {
      document.getElementById('company-presets')?.scrollIntoView();
    }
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
      setPendingDelete(null);
      toast(t('companyPresets.deleted'));
      await mutate();
      focusContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('companyPresets.couldNotBeDeleted'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Section
      id="company-presets"
      title={t('companyPresets.title')}
      description={t('companyPresets.description', { max: MAX_COMPANY_PRESETS })}
    >
      <ErrorNote error={loadError?.message} onRetry={() => mutate()} />

      {isLoading ? (
        <LoadingRows rows={2} height={72} />
      ) : (
        <ItemList>
          {presets.map((preset) => (
            <Card component="li" key={preset._id} variant="outlined">
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack direction="row" spacing={{ xs: 1, sm: 2 }} alignItems="center">
                  <Avatar
                    alt=""
                    src={preset.logoFileId ? `/api/files/${preset.logoFileId}` : undefined}
                    variant="rounded"
                    sx={{ bgcolor: 'action.hover', color: 'text.primary' }}
                  >
                    {preset.name.slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Stack sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" columnGap={1} alignItems="center" flexWrap="wrap">
                      <Typography variant="subtitle1" component="h3" sx={{ minWidth: 0 }}>
                        {preset.name}
                      </Typography>
                      {preset.isDefault && presets.length > 1 && (
                        <Chip size="small" label={t('companyPresets.default')} color="primary" />
                      )}
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {preset.creditor?.name} ·{' '}
                      {isSwissIban(preset.iban) ? formatIban(preset.iban) : t('companyPresets.ibanMissing')}
                    </Typography>
                  </Stack>
                  <IconButton onClick={() => openDialog(preset)} aria-label={t('companyPresets.edit', { name: preset.name })}>
                    <EditIcon />
                  </IconButton>
                  {/* The last one stays: every account has at least one. */}
                  {presets.length > 1 && (
                    <IconButton
                      onClick={() => {
                        setError(null);
                        setPendingDelete(preset);
                      }}
                      aria-label={t('companyPresets.delete', { name: preset.name })}
                    >
                      <DeleteOutlineIcon />
                    </IconButton>
                  )}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </ItemList>
      )}

      <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={() => openDialog(null)}
          disabled={isLoading || limitReached}
        >
          {t('companyPresets.add')}
        </Button>
        {limitReached && (
          <Typography variant="caption" color="text.secondary">
            {t('companyPresets.limitReached', { max: MAX_COMPANY_PRESETS })}
          </Typography>
        )}
      </Stack>

      <CompanyPresetDialog open={open} preset={editing} onClose={() => setOpen(false)} onSaved={() => mutate()} />
      <ConfirmDialog
        busy={deleting}
        error={error}
        open={Boolean(pendingDelete)}
        title={t('companyPresets.deleteConfirmTitle')}
        message={t('companyPresets.deleteConfirmMessage')}
        onClose={() => setPendingDelete(null)}
        onConfirm={remove}
      />
    </Section>
  );
}

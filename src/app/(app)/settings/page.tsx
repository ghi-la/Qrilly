'use client';

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import Grid from '@mui/material/Grid2';
import { signOut } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { fetcher, send } from '@/lib/client';
import { isSupportedLanguage, switchLanguage } from '@/lib/i18n';
import { QR_LANGUAGES, type QrLanguage } from '@/lib/qrbill';
import { Form, PasswordField } from '@/components/form';
import CompanyPresets from '@/components/CompanyPresets';
import Invites from '@/components/Invites';
import LegalLinks from '@/components/LegalLinks';
import { BusyButton, ErrorNote, LoadingRows, PageHeader, Section } from '@/components/ui';

const LANGUAGE_NAMES: Record<QrLanguage, string> = {
  DE: 'Deutsch',
  FR: 'Français',
  IT: 'Italiano',
  EN: 'English',
};

export default function SettingsPage() {
  const { t } = useTranslation();
  const { data, error: loadError, isLoading, mutate } = useSWR<{ language: QrLanguage; isAdmin: boolean }>('/api/settings', fetcher);
  const [language, setLanguage] = useState<QrLanguage>('EN');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) setLanguage(data.language);
  }, [data]);

  const save = async () => {
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      await send('/api/settings', 'PATCH', { language });
      void mutate();
      const uiLang = language.toLowerCase();
      if (isSupportedLanguage(uiLang)) switchLanguage(uiLang);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('settings.couldNotBeSaved'));
    } finally {
      setBusy(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const changePassword = async () => {
    setPasswordError(null);
    setPasswordBusy(true);
    try {
      await send('/api/account/password', 'PATCH', { currentPassword, newPassword });
      // Every session - this one included - is void now, so sign in again.
      await signOut({ callbackUrl: '/login?passwordChanged=1' });
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : t('settings.couldNotBeSaved'));
    } finally {
      setPasswordBusy(false);
    }
  };

  const deleteAccount = async () => {
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await send('/api/account', 'DELETE', { password: deletePassword });
      await signOut({ callbackUrl: '/' });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <Stack spacing={3}>
        {loadError && !data ? (
          <ErrorNote error={loadError.message} onRetry={() => mutate()} />
        ) : isLoading ? (
          <LoadingRows rows={1} height={236} />
        ) : (
          <Section title={t('settings.languageHeading')} description={t('settings.languageDescription')}>
            <ErrorNote error={error} />
            <Form onSubmit={save}>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    name="language"
                    label={t('settings.languageLabel')}
                    value={language}
                    onChange={(e) => {
                      setLanguage(e.target.value as QrLanguage);
                      setSaved(false);
                    }}
                    fullWidth
                  >
                    {QR_LANGUAGES.map((code) => (
                      <MenuItem key={code} value={code}>
                        {LANGUAGE_NAMES[code]}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
              <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 3 }}>
                <BusyButton type="submit" variant="contained" busy={busy} busyLabel={t('settings.saving')}>
                  {t('settings.save')}
                </BusyButton>
                {/* Always there, so that filling it in is announced. */}
                <Typography variant="body2" color="success.main" role="status">
                  {saved && t('settings.saved')}
                </Typography>
              </Stack>
            </Form>
          </Section>
        )}

        <CompanyPresets />

        {data?.isAdmin && <Invites />}

        <Section title={t('settings.accountHeading')}>
          <Form onSubmit={changePassword}>
            <Stack spacing={2} sx={{ maxWidth: 420 }}>
              <Typography variant="subtitle2" component="h3">{t('settings.passwordHeading')}</Typography>
              <ErrorNote error={passwordError} />
              <PasswordField
                label={t('settings.currentPassword')}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
              <PasswordField
                label={t('settings.newPassword')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
              <BusyButton type="submit" variant="outlined" busy={passwordBusy} sx={{ alignSelf: 'flex-start' }}>
                {t('settings.changePassword')}
              </BusyButton>
            </Stack>
          </Form>

          <Divider sx={{ my: 3 }} />

          <Typography variant="subtitle2" component="h3">
            {t('settings.exportHeading')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>
            {t('settings.exportDescription')}
          </Typography>
          <Button variant="outlined" startIcon={<DownloadIcon />} href="/api/account/export" download>
            {t('settings.exportButton')}
          </Button>

          <Divider sx={{ my: 3 }} />

          <Typography variant="subtitle2" component="h3" color="error">
            {t('settings.deleteHeading')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>
            {t('settings.deleteDescription')}
          </Typography>
          <Button variant="outlined" color="error" onClick={() => setDeleteOpen(true)}>
            {t('settings.deleteButton')}
          </Button>
        </Section>
      </Stack>

      <LegalLinks sx={{ mt: 4 }} />

      <Dialog open={deleteOpen} onClose={() => !deleteBusy && setDeleteOpen(false)} maxWidth="xs" fullWidth>
        <Form onSubmit={deleteAccount} sx={{ display: 'contents' }}>
          <DialogTitle>{t('settings.deleteConfirmTitle')}</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>{t('settings.deleteConfirmMessage')}</DialogContentText>
            <ErrorNote error={deleteError} />
            {/* Room for the field's floating label. */}
            <Box sx={{ pt: 1 }}>
              <PasswordField
                label={t('auth.password')}
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
                autoFocus
              />
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteOpen(false)} disabled={deleteBusy}>
              {t('common.cancel')}
            </Button>
            <BusyButton type="submit" color="error" variant="contained" busy={deleteBusy}>
              {t('settings.deleteConfirmLabel')}
            </BusyButton>
          </DialogActions>
        </Form>
      </Dialog>
    </>
  );
}

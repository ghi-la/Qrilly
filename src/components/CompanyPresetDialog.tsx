'use client';

import {
  Avatar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { fetcher, ibanChars, send } from '@/lib/client';
import { AddressFields, DecimalField, EmailField, Field, Form } from './form';
import { useToast } from './Toast';
import { BusyButton, ErrorNote } from './ui';
import { useCloseGuard } from './UnsavedChanges';
import {
  CURRENCIES,
  QR_LANGUAGES,
  formatIban,
  isQrIban,
  isSwissIban,
  normalizeIban,
  type QrLanguage,
} from '@/lib/qrbill';
import { UNIT_SUGGESTIONS, VAT_RATES } from '@/lib/totals';

interface PresetLineGroup {
  name: string;
  unit: string;
  unitPrice: number;
  vatRate: number;
}

export interface CompanyPresetRecord {
  _id?: string;
  name: string;
  isDefault: boolean;
  creditor: {
    name: string;
    email: string;
    address: {
      street: string;
      buildingNumber: string;
      zip: string;
      city: string;
      country: string;
    };
  };
  iban: string;
  vatNumber: string;
  phone: string;
  website: string;
  logoFileId: string | null;
  referenceType: 'QRR' | 'SCOR' | 'NON';
  currency: 'CHF' | 'EUR';
  qrLanguage: 'DE' | 'FR' | 'IT' | 'EN';
  invoicePrefix: string;
  nextNumber: number;
  paymentTermDays: number;
  defaultVatRate: number;
  vatIncluded: boolean;
  roundTo5Cents: boolean;
  footerNote: string;
  lineGroups: PresetLineGroup[];
}

const blankCompanyPreset = (): CompanyPresetRecord => ({
  name: '',
  isDefault: false,
  creditor: {
    name: '',
    email: '',
    address: { street: '', buildingNumber: '', zip: '', city: '', country: 'CH' },
  },
  iban: '',
  vatNumber: '',
  phone: '',
  website: '',
  logoFileId: null,
  referenceType: 'NON',
  currency: 'CHF',
  qrLanguage: 'EN',
  invoicePrefix: `${new Date().getFullYear()}-`,
  nextNumber: 1,
  paymentTermDays: 30,
  defaultVatRate: 8.1,
  vatIncluded: false,
  roundTo5Cents: false,
  footerNote: '',
  lineGroups: [],
});

export default function CompanyPresetDialog({
  open,
  preset,
  onClose,
  onSaved,
}: {
  open: boolean;
  preset: CompanyPresetRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('md'));
  const [form, setForm] = useState<CompanyPresetRecord>(blankCompanyPreset);
  const [initial, setInitial] = useState(form);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  // A new preset starts in the app's language; editing an existing one never
  // touches its already-chosen language.
  const { data: settings } = useSWR<{ language: QrLanguage }>('/api/settings', fetcher);

  useEffect(() => {
    if (open) {
      const start = preset
        ? { ...blankCompanyPreset(), ...preset }
        : { ...blankCompanyPreset(), qrLanguage: settings?.language ?? 'EN' };
      setForm(start);
      setInitial(start);
      setError(null);
    }
  }, [open, preset, settings]);

  const { requestClose, discardDialog } = useCloseGuard(JSON.stringify(form) !== JSON.stringify(initial), onClose);

  const update = (patch: Partial<CompanyPresetRecord>) => setForm((current) => ({ ...current, ...patch }));

  // Every invoice created from this preset starts with one group per entry
  // here, each pre-filled with its own unit, price and VAT rate - an "Extra"
  // group (no unit/price/VAT, just a description and amount) is always
  // offered on top, so it's not something a preset needs to define.
  // These read the array from the functional setState updater rather than
  // the `form` closure - with the closure, several fast keystrokes fired
  // before a re-render each computed their patch against the same stale
  // array, so quick typing silently dropped or corrupted edits.
  const addLineGroup = () =>
    setForm((current) => ({
      ...current,
      lineGroups: [
        ...current.lineGroups,
        { name: '', unit: 'pcs', unitPrice: 0, vatRate: current.defaultVatRate },
      ],
    }));

  const updateLineGroup = (index: number, patch: Partial<PresetLineGroup>) =>
    setForm((current) => ({
      ...current,
      lineGroups: current.lineGroups.map((group, i) => (i === index ? { ...group, ...patch } : group)),
    }));

  const removeLineGroup = (index: number) =>
    setForm((current) => ({
      ...current,
      lineGroups: current.lineGroups.filter((_, i) => i !== index),
    }));

  const updateAddress = (patch: Partial<CompanyPresetRecord['creditor']['address']>) =>
    setForm((current) => ({
      ...current,
      creditor: { ...current.creditor, address: { ...current.creditor.address, ...patch } },
    }));

  // A QRR reference only exists for a QR-IBAN, so the reference type is kept
  // in sync with the account as it's typed rather than silently rewritten on
  // save, which left an intentional QRR choice reverted with no explanation.
  const updateIban = (value: string) =>
    setForm((current) => {
      const nextQrIban = isQrIban(value);
      return {
        ...current,
        iban: value,
        referenceType: nextQrIban
          ? 'QRR'
          : current.referenceType === 'QRR'
            ? 'NON'
            : current.referenceType,
      };
    });

  const ibanValid = !form.iban || isSwissIban(form.iban);
  const qrIban = isQrIban(form.iban);

  const uploadLogo = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/files', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      update({ logoFileId: data._id });
    } catch (err) {
      setError((err instanceof Error && err.message) || t('companyPresetDialog.logoUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      // The reference type is kept valid for the IBAN as both are edited
      // (see updateIban), so what's in the form is already what should save.
      const payload = { ...form, iban: normalizeIban(form.iban) };
      delete (payload as { _id?: string })._id;

      if (preset?._id) await send(`/api/company-presets/${preset._id}`, 'PATCH', payload);
      else await send('/api/company-presets', 'POST', payload);

      toast(t('companyPresets.saved'));
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('companyPresetDialog.couldNotBeSaved'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : requestClose} fullWidth maxWidth="md" fullScreen={fullScreen}>
      <Form onSubmit={save} sx={{ display: 'contents' }}>
        <DialogTitle>{preset?._id ? t('companyPresetDialog.editTitle') : t('companyPresetDialog.newTitle')}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={3}>
            <ErrorNote error={error} />

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 8 }}>
                <Field
                  name="presetName"
                  label={t('companyPresetDialog.presetName')}
                  value={form.name}
                  onChange={(e) => update({ name: e.target.value })}
                  helperText={t('companyPresetDialog.presetNameHelper')}
                  required
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={form.isDefault}
                      // The default moves by choosing another preset, not by leaving none.
                      disabled={preset?.isDefault}
                      onChange={(e) => update({ isDefault: e.target.checked })}
                    />
                  }
                  label={t('companyPresetDialog.useByDefault')}
                />
              </Grid>

              <Grid size={12}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Avatar
                    alt=""
                    src={form.logoFileId ? `/api/files/${form.logoFileId}` : undefined}
                    variant="rounded"
                    sx={{ width: 64, height: 64, bgcolor: 'action.hover' }}
                  >
                    {form.name.slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Box>
                    <BusyButton size="small" variant="outlined" busy={uploading} onClick={() => logoInput.current?.click()}>
                      {t('companyPresetDialog.uploadLogo')}
                    </BusyButton>
                    <input
                        ref={logoInput}
                        hidden
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadLogo(file);
                          // So picking the same file again still counts as a change.
                          e.target.value = '';
                        }}
                      />
                    {form.logoFileId && (
                      <Button size="small" onClick={() => update({ logoFileId: null })} sx={{ ml: 1 }}>
                        {t('companyPresetDialog.removeLogo')}
                      </Button>
                    )}
                    <Typography variant="caption" display="block" color="text.secondary">
                      {t('companyPresetDialog.logoHint')}
                    </Typography>
                  </Box>
                </Stack>
              </Grid>
            </Grid>

            <Typography variant="h6" component="h3" sx={{ borderTop: 1, borderColor: 'divider', pt: 3 }}>
              {t('companyPresetDialog.creditorSection')}
            </Typography>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Field
                  name="organization"
                  autoComplete="organization"
                  label={t('companyPresetDialog.businessOrPerson')}
                  value={form.creditor.name}
                  onChange={(e) =>
                    update({ creditor: { ...form.creditor, name: e.target.value } })
                  }
                  required
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <EmailField
                  autoComplete="email"
                  label={t('companyPresetDialog.email')}
                  value={form.creditor.email}
                  onChange={(e) => update({ creditor: { ...form.creditor, email: e.target.value } })}
                  helperText={t('companyPresetDialog.emailHelper')}
                  fullWidth
                />
              </Grid>
              <Grid size={12}>
                <AddressFields value={form.creditor.address} onChange={updateAddress} required own />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Field
                  label={t('companyPresetDialog.ibanLabel')}
                  value={form.iban}
                  onChange={(e) => updateIban(ibanChars(e.target.value))}
                  name="iban"
                  customError={ibanValid ? '' : t('companyPresetDialog.ibanInvalid')}
                  helperText={
                    form.iban
                      ? qrIban
                        ? t('companyPresetDialog.ibanHintQr', { iban: formatIban(form.iban) })
                        : formatIban(form.iban)
                      : t('companyPresetDialog.ibanHintDefault')
                  }
                  slotProps={{ htmlInput: { spellCheck: false, autoCorrect: 'off' } }}
                  required
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Field
                  label={t('companyPresetDialog.vatNumber')}
                  value={form.vatNumber}
                  onChange={(e) => update({ vatNumber: e.target.value })}
                  placeholder="CHE-123.456.789 MWST"
                  fullWidth
                />
              </Grid>
            </Grid>

            <Typography variant="h6" component="h3" sx={{ borderTop: 1, borderColor: 'divider', pt: 3 }}>
              {t('companyPresetDialog.invoiceDefaultsSection')}
            </Typography>

            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 3 }}>
                <Field
                  select
                  label={t('companyPresetDialog.referenceType')}
                  value={form.referenceType}
                  onChange={(e) => update({ referenceType: e.target.value as CompanyPresetRecord['referenceType'] })}
                  disabled={qrIban}
                  helperText={
                    qrIban
                      ? t('companyPresetDialog.referenceTypeHintQrIban')
                      : !ibanValid || !form.iban
                        ? undefined
                        : t('companyPresetDialog.referenceTypeHintOther')
                  }
                  fullWidth
                >
                  <MenuItem value="QRR" disabled={!qrIban}>
                    {t('companyPresetDialog.referenceQrr')}
                  </MenuItem>
                  <MenuItem value="SCOR" disabled={qrIban}>
                    {t('companyPresetDialog.referenceScor')}
                  </MenuItem>
                  <MenuItem value="NON" disabled={qrIban}>
                    {t('companyPresetDialog.referenceNone')}
                  </MenuItem>
                </Field>
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <Field
                  select
                  label={t('companyPresetDialog.currency')}
                  value={form.currency}
                  onChange={(e) => update({ currency: e.target.value as 'CHF' | 'EUR' })}
                  fullWidth
                >
                  {CURRENCIES.map((currency) => (
                    <MenuItem key={currency} value={currency}>
                      {currency}
                    </MenuItem>
                  ))}
                </Field>
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <Field
                  select
                  label={t('companyPresetDialog.language')}
                  value={form.qrLanguage}
                  onChange={(e) => update({ qrLanguage: e.target.value as CompanyPresetRecord['qrLanguage'] })}
                  helperText={t('companyPresetDialog.languageHelper')}
                  fullWidth
                >
                  {QR_LANGUAGES.map((language) => (
                    <MenuItem key={language} value={language}>
                      {language}
                    </MenuItem>
                  ))}
                </Field>
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <Field
                  select
                  label={t('companyPresetDialog.defaultVat')}
                  value={form.defaultVatRate}
                  onChange={(e) => update({ defaultVatRate: Number(e.target.value) })}
                  fullWidth
                >
                  {VAT_RATES.map((rate) => (
                    <MenuItem key={rate} value={rate}>
                      {rate}%
                    </MenuItem>
                  ))}
                </Field>
              </Grid>

              <Grid size={{ xs: 6, md: 4 }}>
                <Field
                  label={t('companyPresetDialog.numberPrefix')}
                  value={form.invoicePrefix}
                  onChange={(e) => update({ invoicePrefix: e.target.value })}
                  helperText={t('companyPresetDialog.numberPrefixHelper', {
                    next: `${form.invoicePrefix}${String(form.nextNumber).padStart(4, '0')}`,
                  })}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, md: 4 }}>
                <Field
                  label={t('companyPresetDialog.nextNumber')}
                  type="number"
                  slotProps={{ htmlInput: { min: 1, step: 1 } }}
                  required
                  value={form.nextNumber}
                  onChange={(e) => update({ nextNumber: Number(e.target.value) })}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Field
                  label={t('companyPresetDialog.paymentTermDays')}
                  type="number"
                  slotProps={{ htmlInput: { min: 0, max: 365, step: 1 } }}
                  required
                  value={form.paymentTermDays}
                  onChange={(e) => update({ paymentTermDays: Number(e.target.value) })}
                  fullWidth
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={form.vatIncluded}
                      onChange={(e) => update({ vatIncluded: e.target.checked })}
                    />
                  }
                  label={t('companyPresetDialog.pricesIncludeVat')}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={form.roundTo5Cents}
                      onChange={(e) => update({ roundTo5Cents: e.target.checked })}
                    />
                  }
                  label={t('companyPresetDialog.roundTotals')}
                />
              </Grid>

              <Grid size={12}>
                <Field
                  label={t('companyPresetDialog.footerNote')}
                  value={form.footerNote}
                  onChange={(e) => update({ footerNote: e.target.value })}
                  multiline
                  minRows={2}
                  helperText={t('companyPresetDialog.footerNoteHelper')}
                  fullWidth
                />
              </Grid>
            </Grid>

            <Typography variant="h6" component="h3" sx={{ borderTop: 1, borderColor: 'divider', pt: 3 }}>
              {t('companyPresetDialog.lineItemGroupsSection')}
            </Typography>

            <Stack spacing={1.5}>
              <Typography variant="body2" color="text.secondary">
                {t('companyPresetDialog.lineItemGroupsIntro')}
              </Typography>

              <Stack spacing={1.5}>
                {form.lineGroups.map((group, index) => (
                  <Paper key={index} variant="outlined" sx={{ p: 1.5 }}>
                    <Grid container spacing={1.5} alignItems="center">
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <Field
                          label={t('companyPresetDialog.groupName')}
                          placeholder={t('companyPresetDialog.groupNamePlaceholder')}
                          value={group.name}
                          required
                          onChange={(e) => updateLineGroup(index, { name: e.target.value })}
                          fullWidth
                        />
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2 }}>
                        <Field
                          select
                          label={t('companyPresetDialog.unit')}
                          value={group.unit}
                          onChange={(e) => updateLineGroup(index, { unit: e.target.value })}
                          fullWidth
                        >
                          {[...new Set([group.unit, ...UNIT_SUGGESTIONS])]
                            .filter(Boolean)
                            .map((unit) => (
                              <MenuItem key={unit} value={unit}>
                                {unit}
                              </MenuItem>
                            ))}
                        </Field>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2 }}>
                        <DecimalField
                          label={t('companyPresetDialog.unitPrice')}
                          value={group.unitPrice}
                          onChange={(value) => updateLineGroup(index, { unitPrice: value })}
                          fullWidth
                        />
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2 }}>
                        <Field
                          select
                          label={t('companyPresetDialog.vat')}
                          value={group.vatRate}
                          onChange={(e) => updateLineGroup(index, { vatRate: Number(e.target.value) })}
                          fullWidth
                        >
                          {[...new Set([group.vatRate, ...VAT_RATES])]
                            .sort((a, b) => a - b)
                            .map((rate) => (
                              <MenuItem key={rate} value={rate}>
                                {rate}%
                              </MenuItem>
                            ))}
                        </Field>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2 }} sx={{ textAlign: 'right' }}>
                        <IconButton onClick={() => removeLineGroup(index)} aria-label={t('invoiceEditor.removeGroup', { name: group.name || index + 1 })}>
                          <DeleteOutlineIcon />
                        </IconButton>
                      </Grid>
                    </Grid>
                  </Paper>
                ))}
              </Stack>

              <Button
                startIcon={<AddIcon />}
                variant="outlined"
                onClick={addLineGroup}
                sx={{ alignSelf: 'flex-start' }}
              >
                {t('companyPresetDialog.addGroup')}
              </Button>
            </Stack>

          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={requestClose} disabled={busy}>{t('common.cancel')}</Button>
          <BusyButton type="submit" variant="contained" busy={busy} busyLabel={t('common.saving')} disabled={uploading}>
            {t('companyPresetDialog.save')}
          </BusyButton>
        </DialogActions>
      </Form>
      {discardDialog}
    </Dialog>
  );
}

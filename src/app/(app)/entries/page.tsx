'use client';

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Card,
  CardContent,
  Checkbox,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import EditIcon from '@mui/icons-material/Edit';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { DecimalField, Field, Form } from '@/components/form';
import { useToast } from '@/components/Toast';
import {
  BusyButton,
  ConfirmDialog,
  EmptyState,
  ErrorNote,
  ItemList,
  LoadingRows,
  PageHeader,
  SCROLL_MARGIN,
  focusContent,
  tabularNums,
} from '@/components/ui';
import { dayFromToday, fetcher, formatDate, send, toDateInput } from '@/lib/client';

interface PresetLineGroup {
  name: string;
  unit: string;
  unitPrice: number;
  vatRate: number;
}

interface PresetOption {
  _id: string;
  name: string;
  isDefault: boolean;
  lineGroups: PresetLineGroup[];
}

interface ClientOption {
  _id: string;
  name: string;
}

interface InvoiceOption {
  _id: string;
  number: string;
}

interface Entry {
  _id: string;
  presetId: string;
  clientId: string;
  groupName: string;
  unit: string;
  quantity: number;
  note: string;
  entryDate: string;
  billed: boolean;
  invoiceId: string | null;
}

const blankEntryForm = () => ({
  presetId: '',
  clientId: '',
  groupName: '',
  quantity: 0,
  note: '',
  entryDate: dayFromToday(),
});

/** "2026-09" from an entry date, so entries can be batched up one month at a time. */
const monthKeyOf = (entry: Entry) => entry.entryDate.slice(0, 7);

// Spelled out, unlike the numeric dd.mm.yyyy dates elsewhere (formatDate's
// fixed de-CH locale) - this one is a real word ("September" vs "settembre"),
// so it follows the active UI language rather than staying fixed.
const MONTH_LOCALE: Record<string, string> = { en: 'en-GB', it: 'it-CH' };

function monthLabelOf(key: string, uiLanguage: string) {
  return new Intl.DateTimeFormat(MONTH_LOCALE[uiLanguage] ?? 'en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(key));
}

/** Most recent month first, so this month's work is always what you see first. */
function groupByMonth(entries: Entry[], uiLanguage: string) {
  return [...Map.groupBy(entries, monthKeyOf)]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, monthEntries]) => ({ key, label: monthLabelOf(key, uiLanguage), entries: monthEntries }));
}

/** Each invoice gets its own "View invoice" once, not once per entry it billed. */
const groupByInvoice = (entries: Entry[]) => [...Map.groupBy(entries, (entry) => entry.invoiceId ?? 'unknown')];

export default function EntriesPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const router = useRouter();
  const { data: presets, error: presetsError, mutate: mutatePresets } = useSWR<PresetOption[]>('/api/company-presets', fetcher);
  const { data: clients, error: clientsError, mutate: mutateClients } = useSWR<ClientOption[]>('/api/clients', fetcher);
  const { data: invoices } = useSWR<InvoiceOption[]>('/api/invoices', fetcher);
  const { data: entries, error: entriesError, mutate } = useSWR<Entry[]>('/api/entries', fetcher);
  // Entries are shown by the names of their preset and client, so it takes all three.
  const loaded = presets && clients && entries;
  const loadError =
    (!presets && presetsError) || (!clients && clientsError) || (!entries && entriesError) || undefined;
  const reload = () => Promise.all([mutatePresets(), mutateClients(), mutate()]);

  const [entryForm, setEntryForm] = useState(blankEntryForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const [entryError, setEntryError] = useState<string | null>(null);
  const [entryBusy, setEntryBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // A new entry starts on the default preset, so the common case needs no setup.
  useEffect(() => {
    if (!presets || entryForm.presetId) return;
    const preset = presets.find((p) => p.isDefault) ?? presets[0];
    if (preset) setEntryForm((f) => ({ ...f, presetId: preset._id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presets]);

  const selectedPreset = presets?.find((p) => p._id === entryForm.presetId);
  const groupOptions = selectedPreset?.lineGroups ?? [];
  const selectedGroup = groupOptions.find((g) => g.name === entryForm.groupName);

  const resetToAddMore = () =>
    setEntryForm((f) => ({
      ...f,
      groupName: '',
      quantity: 0,
      note: '',
      entryDate: dayFromToday(),
    }));

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  const submitEntry = async () => {
    setEntryError(null);
    setEntryBusy(true);
    try {
      const payload = {
        presetId: entryForm.presetId,
        clientId: entryForm.clientId,
        groupName: entryForm.groupName,
        quantity: Number(entryForm.quantity) || 0,
        note: entryForm.note,
        entryDate: entryForm.entryDate,
      };
      if (editingId) await send(`/api/entries/${editingId}`, 'PATCH', payload);
      else await send('/api/entries', 'POST', payload);
      toast(editingId ? t('entries.updated') : t('entries.added'));
      setEditingId(null);
      resetToAddMore();
      void mutate();
    } catch (err) {
      setEntryError(err instanceof Error ? err.message : t('entries.entryCouldNotBeSaved'));
    } finally {
      setEntryBusy(false);
    }
  };

  const startEdit = (entry: Entry) => {
    setEditingId(entry._id);
    setEntryForm({
      presetId: entry.presetId,
      clientId: entry.clientId,
      groupName: entry.groupName,
      quantity: entry.quantity,
      note: entry.note,
      entryDate: toDateInput(entry.entryDate),
    });
    setEntryError(null);
    // The form is at the top of the page, possibly far from the entry's button.
    formHeading.current?.focus();
  };

  const cancelEdit = () => {
    setEditingId(null);
    resetToAddMore();
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await send(`/api/entries/${pendingDelete._id}`, 'DELETE');
      setPendingDelete(null);
      toast(t('entries.deleted'));
      await mutate();
      focusContent();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelect = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleSelectAll = (ids: string[]) =>
    setSelected((current) => {
      const allSelected = ids.every((id) => current.has(id));
      const next = new Set(current);
      ids.forEach((id) => (allSelected ? next.delete(id) : next.add(id)));
      return next;
    });

  const createInvoiceFrom = (ids: string[]) => {
    setNavigating(true);
    router.push(`/invoices/new?fromEntries=${ids.join(',')}`);
  };

  const groups = useMemo(
    () =>
      [...Map.groupBy(entries ?? [], (entry) => `${entry.presetId}:${entry.clientId}`)]
        .map(([key, group]) => ({
          key,
          presetName: presets?.find((p) => p._id === group[0].presetId)?.name ?? t('entries.deletedPreset'),
          clientName: clients?.find((c) => c._id === group[0].clientId)?.name ?? t('entries.deletedClient'),
          unbilled: group.filter((entry) => !entry.billed),
          billed: group.filter((entry) => entry.billed),
        }))
        .sort((a, b) => a.clientName.localeCompare(b.clientName)),
    [entries, presets, clients, t],
  );

  /** Tells entries apart by name, for controls that otherwise look identical. */
  const entryName = (entry: Entry) => `${entry.groupName}, ${formatDate(entry.entryDate)}`;

  return (
    <>
      <PageHeader title={t('entries.title')} subtitle={t('entries.subtitle')} />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography ref={formHeading} tabIndex={-1} variant="h6" sx={{ mb: 2, scrollMarginTop: SCROLL_MARGIN }}>
            {editingId ? t('entries.editEntry') : t('entries.logWork')}
          </Typography>
          <ErrorNote error={entryError} />

          {!presets || !clients ? (
            !loadError && <LoadingRows rows={3} height={40} />
          ) : presets.length === 0 ? (
            <Alert
              severity="info"
              action={<Button component={Link} href="/settings#company-presets">{t('entries.needsPresetAction')}</Button>}
            >
              {t('entries.needsPresetTitle')}
            </Alert>
          ) : clients.length === 0 ? (
            <Alert
              severity="info"
              action={<Button component={Link} href="/clients">{t('entries.needsClientAction')}</Button>}
            >
              {t('entries.needsClientTitle')}
            </Alert>
          ) : (
            <Form onSubmit={submitEntry}>
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <Field
                    select
                    name="preset"
                    label={t('entries.preset')}
                    value={entryForm.presetId}
                    onChange={(e) =>
                      setEntryForm((f) => ({ ...f, presetId: e.target.value, groupName: '' }))
                    }
                    required
                    fullWidth
                  >
                    {presets.map((preset) => (
                      <MenuItem key={preset._id} value={preset._id}>
                        {preset.name}
                      </MenuItem>
                    ))}
                  </Field>
                  <Field
                    select
                    name="client"
                    label={t('entries.client')}
                    value={entryForm.clientId}
                    onChange={(e) => setEntryForm((f) => ({ ...f, clientId: e.target.value }))}
                    required
                    fullWidth
                  >
                    {clients.map((client) => (
                      <MenuItem key={client._id} value={client._id}>
                        {client.name}
                      </MenuItem>
                    ))}
                  </Field>
                </Stack>

                {groupOptions.length === 0 ? (
                  <Alert
                    severity="warning"
                    action={<Button component={Link} href="/settings#company-presets">{t('entries.needsLineGroupsAction')}</Button>}
                  >
                    {t('entries.needsLineGroupsTitle')}
                  </Alert>
                ) : (
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <Field
                      select
                      name="group"
                      label={t('entries.group')}
                      value={entryForm.groupName}
                      onChange={(e) => setEntryForm((f) => ({ ...f, groupName: e.target.value }))}
                      required
                      fullWidth
                    >
                      {groupOptions.map((group) => (
                        <MenuItem key={group.name} value={group.name}>
                          {group.name}
                        </MenuItem>
                      ))}
                    </Field>
                    <DecimalField
                      label={t('entries.quantity')}
                      value={entryForm.quantity}
                      onChange={(value) => setEntryForm((f) => ({ ...f, quantity: value }))}
                      name="quantity"
                      required
                      customError={entryForm.quantity > 0 ? '' : t('entries.quantityInvalid')}
                      helperText={
                        selectedGroup ? t('entries.unitHelper', { unit: selectedGroup.unit || '—' }) : undefined
                      }
                      fullWidth
                    />
                  </Stack>
                )}

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <Field
                    name="note"
                    label={t('entries.note')}
                    value={entryForm.note}
                    onChange={(e) => setEntryForm((f) => ({ ...f, note: e.target.value }))}
                    fullWidth
                  />
                  <Field
                    name="date"
                    required
                    label={t('entries.date')}
                    type="date"
                    value={entryForm.entryDate}
                    onChange={(e) => setEntryForm((f) => ({ ...f, entryDate: e.target.value }))}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={{ minWidth: { sm: 180 } }}
                  />
                </Stack>

                <Stack direction="row" spacing={1} justifyContent="flex-end">
                  {editingId && <Button onClick={cancelEdit}>{t('common.cancel')}</Button>}
                  <BusyButton
                    type="submit"
                    variant="contained"
                    busy={entryBusy}
                    busyLabel={t('common.saving')}
                    disabled={groupOptions.length === 0}
                  >
                    {editingId ? t('entries.save') : t('entries.add')}
                  </BusyButton>
                </Stack>
              </Stack>
            </Form>
          )}
        </CardContent>
      </Card>

      {loadError ? (
        <ErrorNote error={loadError.message} onRetry={reload} />
      ) : !loaded ? (
        <LoadingRows rows={2} height={220} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<AccessTimeIcon />}
          title={t('entries.nothingLoggedTitle')}
          description={t('entries.nothingLoggedDescription')}
        />
      ) : (
        <Stack spacing={2}>
          {groups.map((group) => {
            const ids = group.unbilled.map((e) => e._id);
            const selectedIds = ids.filter((id) => selected.has(id));
            const allSelected = ids.length > 0 && selectedIds.length === ids.length;

            return (
              <Card component="section" key={group.key}>
                <CardContent>
                  <Stack sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle1" component="h2" sx={{ overflowWrap: 'anywhere' }}>
                      {group.clientName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {group.presetName}
                    </Typography>
                  </Stack>

                  {group.unbilled.length > 0 ? (
                    <>
                      <Stack spacing={2.5} sx={{ mt: 2 }}>
                        {groupByMonth(group.unbilled, i18n.language).map((month) => {
                          const monthIds = month.entries.map((e) => e._id);
                          const monthSelectedCount = monthIds.filter((id) => selected.has(id)).length;
                          const monthAllSelected =
                            monthIds.length > 0 && monthSelectedCount === monthIds.length;

                          return (
                            <Stack key={month.key} spacing={1}>
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                              >
                                <Typography
                                  id={`${group.key}-${month.key}`}
                                  variant="subtitle2"
                                  component="h3"
                                  color="text.secondary"
                                >
                                  {month.label}
                                </Typography>
                                <Button
                                  size="small"
                                  onClick={() => toggleSelectAll(monthIds)}
                                  aria-describedby={`${group.key}-${month.key}`}
                                >
                                  {monthAllSelected ? t('entries.deselect') : t('entries.select')} (
                                  {month.entries.length})
                                </Button>
                              </Stack>
                              <ItemList spacing={1.5}>
                                {month.entries.map((entry) => (
                                  <Stack
                                    component="li"
                                    direction="row"
                                    spacing={0.5}
                                    alignItems="flex-start"
                                    key={entry._id}
                                    sx={{ '&:not(:last-child)': { pb: 1.5, borderBottom: 1, borderColor: 'divider' } }}
                                  >
                                    <Checkbox
                                      checked={selected.has(entry._id)}
                                      onChange={() => toggleSelect(entry._id)}
                                      slotProps={{ input: { 'aria-label': t('entries.selectEntry', { entry: entryName(entry) }) } }}
                                      sx={{ mt: -0.25 }}
                                    />
                                    <Stack sx={{ flex: 1, minWidth: 0 }} spacing={0.25}>
                                      <Stack
                                        direction="row"
                                        spacing={1}
                                        alignItems="baseline"
                                        flexWrap="wrap"
                                        useFlexGap
                                      >
                                        <Typography variant="body2" fontWeight={600}>
                                          {entry.groupName}
                                        </Typography>
                                        <Typography variant="body2" sx={tabularNums}>
                                          {entry.quantity} {entry.unit}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" sx={tabularNums}>
                                          {formatDate(entry.entryDate)}
                                        </Typography>
                                      </Stack>
                                      {entry.note && (
                                        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                                          {entry.note}
                                        </Typography>
                                      )}
                                    </Stack>
                                    <Stack direction="row" spacing={{ xs: 0, sm: 1 }} sx={{ flexShrink: 0 }}>
                                      <IconButton
                                        size="small"
                                        onClick={() => startEdit(entry)}
                                        aria-label={t('entries.editEntryAction', { entry: entryName(entry) })}
                                      >
                                        <EditIcon fontSize="small" />
                                      </IconButton>
                                      <IconButton
                                        size="small"
                                        onClick={() => {
                                          setDeleteError(null);
                                          setPendingDelete(entry);
                                        }}
                                        aria-label={t('entries.deleteEntryAction', { entry: entryName(entry) })}
                                      >
                                        <DeleteOutlineIcon fontSize="small" />
                                      </IconButton>
                                    </Stack>
                                  </Stack>
                                ))}
                              </ItemList>
                            </Stack>
                          );
                        })}
                      </Stack>

                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        justifyContent="space-between"
                        alignItems={{ xs: 'stretch', sm: 'center' }}
                        sx={{ mt: 2 }}
                      >
                        <Button size="small" onClick={() => toggleSelectAll(ids)}>
                          {allSelected ? t('entries.deselectAll') : t('entries.selectAll')}
                        </Button>
                        <BusyButton
                          variant="contained"
                          busy={navigating}
                          disabled={selectedIds.length === 0}
                          onClick={() => createInvoiceFrom(selectedIds)}
                        >
                          {selectedIds.length > 0
                            ? t('entries.createInvoiceWithCount', { count: selectedIds.length })
                            : t('entries.createInvoice')}
                        </BusyButton>
                      </Stack>
                    </>
                  ) : null}

                  {group.billed.length > 0 && (
                    <Accordion sx={{ mt: 2 }}>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Typography variant="body2" component="span" color="text.secondary">
                          {t('entries.billedWithCount', { count: group.billed.length })}
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        <Stack spacing={2} divider={<Divider flexItem />}>
                          {groupByInvoice(group.billed).map(([invoiceId, invoiceEntries]) => {
                            const invoice = invoices?.find((i) => i._id === invoiceId);
                            return (
                              <Stack key={invoiceId} spacing={1}>
                                <Stack
                                  direction="row"
                                  spacing={1}
                                  justifyContent="space-between"
                                  alignItems="center"
                                >
                                  <Typography variant="body2" fontWeight={600} noWrap>
                                    {invoice
                                      ? t('entries.invoiceWithNumber', { number: invoice.number })
                                      : t('entries.invoiceFallback')}
                                  </Typography>
                                  <Button
                                    size="small"
                                    component={Link}
                                    href={`/invoices/${invoiceId}`}
                                    sx={{ flexShrink: 0 }}
                                  >
                                    {t('entries.viewInvoice')}
                                  </Button>
                                </Stack>
                                <Stack spacing={1} sx={{ pl: 1 }}>
                                  {invoiceEntries.map((entry) => (
                                    <Stack key={entry._id} sx={{ minWidth: 0 }}>
                                      <Typography variant="body2">
                                        {entry.groupName} · {entry.quantity} {entry.unit}
                                      </Typography>
                                      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                                        {formatDate(entry.entryDate)}
                                        {entry.note ? ` · ${entry.note}` : ''}
                                      </Typography>
                                    </Stack>
                                  ))}
                                </Stack>
                              </Stack>
                            );
                          })}
                        </Stack>
                      </AccordionDetails>
                    </Accordion>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}

      <ConfirmDialog
        busy={deleting}
        error={deleteError}
        open={Boolean(pendingDelete)}
        title={t('entries.deleteConfirmTitle')}
        message={t('entries.deleteConfirmMessage')}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}

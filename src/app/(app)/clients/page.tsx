'use client';

import { Button, Card, CardContent, IconButton, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/Edit';
import PeopleIcon from '@mui/icons-material/People';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import ClientDialog, { type ClientRecord } from '@/components/ClientDialog';
import { ConfirmDialog, EmptyState, ErrorNote, ItemList, LoadingRows, PageHeader, focusContent } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { fetcher, send } from '@/lib/client';

export default function ClientsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, error, isLoading, mutate } = useSWR<ClientRecord[]>('/api/clients', fetcher);
  const [editing, setEditing] = useState<ClientRecord | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ClientRecord | null>(null);

  const remove = async () => {
    if (!pendingDelete?._id) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await send(`/api/clients/${pendingDelete._id}`, 'DELETE');
      setPendingDelete(null);
      toast(t('clients.deleted'));
      await mutate();
      focusContent();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t('clients.title')}
        subtitle={t('clients.subtitle')}
        action={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            {t('clients.newClient')}
          </Button>
        }
      />

      {isLoading ? (
        <LoadingRows height={82} />
      ) : error && !data ? (
        <ErrorNote error={error.message} onRetry={() => mutate()} />
      ) : (data ?? []).length === 0 ? (
        <EmptyState
          icon={<PeopleIcon />}
          title={t('clients.noClientsSavedTitle')}
          description={t('clients.noClientsSavedDescription')}
          action={
            <Button
              variant="outlined"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              {t('clients.addClient')}
            </Button>
          }
        />
      ) : (
        <ItemList>
          {(data ?? []).map((client) => (
            <Card component="li" key={client._id}>
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Stack sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle1" component="h2" sx={{ overflowWrap: 'anywhere' }}>
                      {client.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                      {[
                        client.email,
                        [client.address?.zip, client.address?.city].filter(Boolean).join(' '),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </Stack>
                  <IconButton
                    onClick={() => {
                      setEditing(client);
                      setOpen(true);
                    }}
                    aria-label={t('clients.editClient', { name: client.name })}
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    onClick={() => {
                      setDeleteError(null);
                      setPendingDelete(client);
                    }}
                    aria-label={t('clients.deleteClient', { name: client.name })}
                  >
                    <DeleteOutlineIcon />
                  </IconButton>
                </Stack>
              </CardContent>
            </Card>
          ))}
        </ItemList>
      )}

      <ClientDialog
        open={open}
        client={editing}
        onClose={() => setOpen(false)}
        onSaved={() => mutate()}
      />
      <ConfirmDialog
        busy={deleting}
        error={deleteError}
        open={Boolean(pendingDelete)}
        title={t('clients.deleteConfirmTitle')}
        message={t('clients.deleteConfirmMessage')}
        onClose={() => setPendingDelete(null)}
        onConfirm={remove}
      />
    </>
  );
}

'use client';

import { Accordion, AccordionDetails, AccordionSummary, Box, Button, Stack, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { visuallyHidden } from './form';
import { SCROLL_MARGIN, tabularNums } from './ui';

/** A column heading over the line items. */
export function ColumnLabel({ children }: { children: ReactNode }) {
  return (
    <Typography variant="caption" color="text.secondary" fontWeight={600}>
      {children}
    </Typography>
  );
}

export function TotalsRow({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <Stack
      direction="row"
      justifyContent="space-between"
      flexWrap="wrap"
      useFlexGap
      columnGap={2}
      sx={emphasize ? { borderTop: 1, borderColor: 'divider', pt: 1 } : undefined}
    >
      <Typography
        component="dt"
        variant={emphasize ? 'subtitle1' : 'body2'}
        color={emphasize ? 'text.primary' : 'text.secondary'}
        fontWeight={emphasize ? 700 : 400}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        variant={emphasize ? 'subtitle1' : 'body2'}
        fontWeight={emphasize ? 700 : 500}
        sx={{ ...tabularNums, m: 0 }}
      >
        {value}
      </Typography>
    </Stack>
  );
}

// The page behaves like a single-page wizard: each section collapses to a
// one-line summary once the user moves on, and re-expanding it (its header,
// or the section itself) is how they go back to change it. Only one section
// is open at a time. Each is a form of its own, so Enter moves on to the next
// one rather than creating the invoice halfway through.
export type StepId = 'settings' | 'client' | 'dates' | 'items' | 'message';
export const STEP_ORDER: StepId[] = ['settings', 'client', 'dates', 'items', 'message'];
export const nextStep = (id: StepId): StepId | null => STEP_ORDER[STEP_ORDER.indexOf(id) + 1] ?? null;

export const headerId = (id: StepId) => `step-${id}`;

export function Step({
  id,
  title,
  summary,
  active,
  onToggle,
  children,
}: {
  id: StepId;
  title: string;
  summary?: string;
  active: boolean;
  onToggle: (expanded: boolean) => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const number = STEP_ORDER.indexOf(id) + 1;
  return (
    <Accordion
      data-step={id}
      expanded={active}
      onChange={(_e, expanded) => onToggle(expanded)}
      slotProps={{ heading: { component: 'h2' } }}
    >
      <AccordionSummary
        id={headerId(id)}
        aria-controls={`${headerId(id)}-content`}
        expandIcon={<ExpandMoreIcon />}
        sx={{ scrollMarginTop: SCROLL_MARGIN, minHeight: 60, '& .MuiAccordionSummary-content': { minWidth: 0 } }}
      >
        <Box
          component="span"
          aria-hidden
          sx={{
            flexShrink: 0,
            width: 28,
            height: 28,
            mr: 1.5,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            alignSelf: { xs: 'flex-start', sm: 'center' },
            border: 1,
            borderColor: active ? 'primary.main' : 'divider',
            bgcolor: active ? 'primary.main' : undefined,
            color: active ? 'primary.contrastText' : 'text.secondary',
            fontSize: '0.875rem',
            fontWeight: 600,
          }}
        >
          {number}
        </Box>
        <Stack
          component="span"
          direction={{ xs: 'column', sm: 'row' }}
          spacing={{ xs: 0.25, sm: 2 }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          sx={{ width: '100%', minWidth: 0, pr: 1 }}
        >
          <Typography variant="h6" component="span" sx={{ flexShrink: { sm: 0 } }}>
            <Box component="span" sx={visuallyHidden}>
              {t('invoiceEditor.stepOf', { number, total: STEP_ORDER.length })}{' '}
            </Box>
            {title}
          </Typography>
          {!active && summary && (
            <Typography
              variant="body2"
              component="span"
              color="text.secondary"
              noWrap
              sx={{ minWidth: 0, width: '100%' }}
            >
              {summary}
            </Typography>
          )}
        </Stack>
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
}

export function ContinueButton() {
  const { t } = useTranslation();
  return (
    <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
      <Button type="submit" variant="outlined">
        {t('common.continue')}
      </Button>
    </Stack>
  );
}

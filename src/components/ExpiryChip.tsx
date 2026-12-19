'use client';

import { Chip } from '@mui/material';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long an invoice can still be downloaded, ticking down once a minute. */
export default function ExpiryChip({ expiresAt }: { expiresAt: string }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE);
    return () => clearInterval(timer);
  }, []);

  const left = new Date(expiresAt).getTime() - now;
  // Rounded down, so it never promises more time than there is.
  const label =
    left <= 0
      ? t('invoices.expired')
      : left < HOUR
        ? t('invoices.minutesLeft', { count: Math.max(1, Math.floor(left / MINUTE)) })
        : left < DAY
          ? t('invoices.hoursLeft', { count: Math.floor(left / HOUR) })
          : t('invoices.daysLeft', { count: Math.floor(left / DAY) });

  return (
    <Chip
      size="small"
      icon={<ScheduleIcon />}
      label={label}
      color={left <= 0 ? 'error' : left < DAY ? 'warning' : 'default'}
    />
  );
}

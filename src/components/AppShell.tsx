'use client';

import {
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Divider,
  Drawer,
  Fab,
  IconButton,
  Link as MuiLink,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Toolbar,
  Tooltip,
  Typography,
  useColorScheme,
  useMediaQuery,
} from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AddIcon from '@mui/icons-material/Add';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import DescriptionIcon from '@mui/icons-material/Description';
import LightModeIcon from '@mui/icons-material/LightMode';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import PeopleIcon from '@mui/icons-material/People';
import SettingsIcon from '@mui/icons-material/Settings';
import SpaceDashboardIcon from '@mui/icons-material/SpaceDashboard';
import Image from 'next/image';
import Link from 'next/link';
import { visuallyHidden } from './form';
import NavigationProgress from './NavigationProgress';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { fetcher } from '@/lib/client';
import { isSupportedLanguage, switchLanguage } from '@/lib/i18n';
import type { QrLanguage } from '@/lib/qrbill';

export const SIDEBAR_WIDTH = 232;
// Height of the mobile bottom navigation bar - also used to keep other fixed
// bottom elements (InvoiceEditor's save bar) from sitting under it. In rem, so it grows with
// the text inside it.
export const BOTTOM_BAR_HEIGHT = '3.5rem';

export default function AppShell({
  children,
  userName,
}: {
  children: React.ReactNode;
  userName: string;
}) {
  const pathname = usePathname();
  const { colorScheme, setMode } = useColorScheme();
  const otherScheme = colorScheme === 'dark' ? 'light' : 'dark';
  // Going back to what the system uses means following it again, rather than
  // pinning that choice against later changes.
  const systemScheme = useMediaQuery('(prefers-color-scheme: dark)') ? 'dark' : 'light';
  const toggleScheme = () => setMode(otherScheme === systemScheme ? 'system' : otherScheme);
  const { t, i18n } = useTranslation();
  const schemeLabel = otherScheme === 'dark' ? t('nav.darkMode') : t('nav.lightMode');
  const [open, setOpen] = useState(false);

  // The signed-in user's saved language is authoritative - once it loads, it
  // overrides whatever the pre-login guess (localStorage/browser) picked.
  const { data: settings } = useSWR<{ language: QrLanguage }>('/api/settings', fetcher);
  useEffect(() => {
    if (!settings?.language) return;
    const lang = settings.language.toLowerCase();
    if (isSupportedLanguage(lang) && lang !== i18n.language) switchLanguage(lang);
  }, [settings, i18n.language]);

  // The full set of destinations, shown in the drawer at every breakpoint.
  const NAV = [
    { href: '/dashboard', label: t('nav.dashboard'), icon: <SpaceDashboardIcon /> },
    { href: '/entries', label: t('nav.entries'), icon: <AccessTimeIcon /> },
    { href: '/invoices', label: t('nav.invoices'), icon: <DescriptionIcon /> },
    { href: '/clients', label: t('nav.clients'), icon: <PeopleIcon /> },
    { href: '/settings', label: t('nav.settings'), icon: <SettingsIcon /> },
  ];

  // The handful most likely to be reached for on a phone, pinned to a bottom
  // navigation bar the way a native mobile app would - the rest stay one tap
  // away behind the menu button.
  const PRIMARY_NAV = [
    { href: '/dashboard', label: t('nav.dashboard'), icon: <SpaceDashboardIcon /> },
    { href: '/invoices', label: t('nav.invoices'), icon: <DescriptionIcon /> },
    { href: '/clients', label: t('nav.clients'), icon: <PeopleIcon /> },
    { href: '/settings', label: t('nav.settings'), icon: <SettingsIcon /> },
  ];
  const activePrimary = PRIMARY_NAV.find((item) => pathname.startsWith(item.href))?.href;

  // InvoiceEditor renders its own fixed save bar at the screen bottom on
  // these routes - the quick-add FAB would float on top of it, so it's
  // hidden there rather than fighting for the same space.
  const hasFixedEditorFooter = pathname.startsWith('/invoices/');

  const nav = (
    <Box component="nav" aria-label={t('nav.main')} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ px: 2, gap: 1 }}>
        <Image src="/logo.png" alt="" width={28} height={28} priority />
        <Typography variant="h6" component="p" color="primary" fontWeight={800}>
          Qrilly
        </Typography>
      </Toolbar>
      <Divider />
      <List sx={{ flex: 1, px: 1, py: 1 }}>
        {NAV.map((item) => (
          <ListItem key={item.href} disablePadding sx={{ mb: 0.5 }}>
            <ListItemButton
              component={Link}
              href={item.href}
              selected={pathname === item.href || pathname.startsWith(`${item.href}/`)}
              aria-current={pathname === item.href ? 'page' : undefined}
              onClick={() => setOpen(false)}
              sx={{ borderRadius: 2 }}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
      <Divider />
      <Box sx={{ px: 1, py: 1 }}>
        <ListItemButton component="button" onClick={() => signOut({ callbackUrl: '/' })} sx={{ borderRadius: 2, width: '100%' }}>
          <ListItemIcon sx={{ minWidth: 40 }}>
            <LogoutIcon />
          </ListItemIcon>
          <ListItemText primary={t('nav.signOut')} secondary={userName} />
        </ListItemButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', bgcolor: 'background.default' }}>
      <MuiLink
        href="#content"
        sx={{
          position: 'fixed',
          top: 8,
          left: 8,
          zIndex: (theme) => theme.zIndex.tooltip,
          px: 2,
          py: 1,
          borderRadius: 2,
          bgcolor: 'background.paper',
          '&:not(:focus)': visuallyHidden,
        }}
      >
        {t('nav.skipToContent')}
      </MuiLink>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          width: { md: `calc(100% - ${SIDEBAR_WIDTH}px)` },
          ml: { md: `${SIDEBAR_WIDTH}px` },
        }}
      >
        <Toolbar>
          <IconButton
            edge="start"
            onClick={() => setOpen(true)}
            sx={{ mr: 1, display: { md: 'none' } }}
            aria-label={t('nav.openNavigation')}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1 }}>
            {NAV.find((item) => pathname.startsWith(item.href))?.label ?? t('nav.brandFallback')}
          </Typography>
          <Tooltip title={schemeLabel}>
            <IconButton onClick={toggleScheme} aria-label={schemeLabel}>
              {otherScheme === 'dark' ? <DarkModeIcon /> : <LightModeIcon />}
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Box sx={{ width: { md: SIDEBAR_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={open}
          onClose={() => setOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, boxSizing: 'border-box' },
          }}
        >
          {nav}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, boxSizing: 'border-box' },
          }}
        >
          {nav}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          width: { md: `calc(100% - ${SIDEBAR_WIDTH}px)` },
          px: { xs: 2, sm: 3 },
          pt: { xs: 10, sm: 11 },
          pb: { xs: `calc(${BOTTOM_BAR_HEIGHT} + 24px)`, md: 6 },
        }}
      >
        {children}
      </Box>
      <NavigationProgress />

      <Paper
        component="nav"
        aria-label={t('nav.shortcuts')}
        elevation={3}
        sx={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          display: { xs: 'block', md: 'none' },
          zIndex: (theme) => theme.zIndex.appBar,
        }}
      >
        <BottomNavigation
          showLabels
          value={activePrimary}
          sx={{ height: 'auto', minHeight: BOTTOM_BAR_HEIGHT }}
        >
          {PRIMARY_NAV.map((item) => (
            <BottomNavigationAction
              key={item.href}
              component={Link}
              href={item.href}
              value={item.href}
              aria-current={pathname === item.href ? 'page' : undefined}
              sx={{ minWidth: 0 }}
              label={item.label}
              icon={item.icon}
            />
          ))}
        </BottomNavigation>
      {!hasFixedEditorFooter && (
        <Fab
          color="secondary"
          component={Link}
          href="/entries"
          aria-label={t('dashboard.quickWorkLog')}
          sx={{
            position: 'absolute',
            bottom: 'calc(100% - 20px)',
            left: '50%',
            transform: 'translateX(-50%)',
          }}
        >
          <AddIcon />
        </Fab>
      )}
      </Paper>
    </Box>
  );
}

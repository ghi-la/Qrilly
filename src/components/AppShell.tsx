'use client';

import {
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Divider,
  Drawer,
  IconButton,
  Link as MuiLink,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useColorScheme,
  useMediaQuery,
} from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import DescriptionIcon from '@mui/icons-material/Description';
import LightModeIcon from '@mui/icons-material/LightMode';
import LogoutIcon from '@mui/icons-material/Logout';
import PeopleIcon from '@mui/icons-material/People';
import SettingsIcon from '@mui/icons-material/Settings';
import SpaceDashboardIcon from '@mui/icons-material/SpaceDashboard';
import Image from 'next/image';
import Link from 'next/link';
import { visuallyHidden } from './form';
import NavigationProgress from './NavigationProgress';
import { ToastProvider } from './Toast';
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
/** Lines of text and rows get hard to follow across a very wide screen. */
export const CONTENT_MAX_WIDTH = 1120;

const Brand = () => (
  <Stack direction="row" spacing={1} alignItems="center">
    <Image src="/logo.png" alt="" width={28} height={28} priority />
    <Typography variant="h6" component="p" fontWeight={800}>
      Qrilly
    </Typography>
  </Stack>
);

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
  const schemeIcon = otherScheme === 'dark' ? <DarkModeIcon /> : <LightModeIcon />;
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null);
  const leave = () => signOut({ callbackUrl: '/' });

  // The signed-in user's saved language is authoritative - once it loads, it
  // overrides whatever the pre-login guess (localStorage/browser) picked.
  const { data: settings } = useSWR<{ language: QrLanguage }>('/api/settings', fetcher);
  useEffect(() => {
    if (!settings?.language) return;
    const lang = settings.language.toLowerCase();
    if (isSupportedLanguage(lang) && lang !== i18n.language) switchLanguage(lang);
  }, [settings, i18n.language]);

  // The same five everywhere: a sidebar on wide screens, a bar at the bottom on
  // phones, so nothing is hidden behind a menu.
  const NAV = [
    { href: '/dashboard', label: t('nav.dashboard'), icon: <SpaceDashboardIcon /> },
    { href: '/entries', label: t('nav.entries'), icon: <AccessTimeIcon /> },
    { href: '/invoices', label: t('nav.invoices'), icon: <DescriptionIcon /> },
    { href: '/clients', label: t('nav.clients'), icon: <PeopleIcon /> },
    { href: '/settings', label: t('nav.settings'), icon: <SettingsIcon /> },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const sidebar = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box component="nav" aria-label={t('nav.main')} sx={{ flex: 1 }}>
        <Toolbar sx={{ px: 2 }}>
          <Brand />
        </Toolbar>
        <List sx={{ px: 1, py: 1 }}>
          {NAV.map((item) => {
            const active = isActive(item.href);
            return (
              <ListItem key={item.href} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  component={Link}
                  href={item.href}
                  selected={active}
                  aria-current={pathname === item.href ? 'page' : undefined}
                  sx={{ borderRadius: 1, color: active ? 'primary.main' : 'text.primary' }}
                >
                  <ListItemIcon sx={{ minWidth: 40, color: active ? 'inherit' : undefined }}>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} slotProps={{ primary: { fontWeight: active ? 600 : 400 } }} />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      </Box>
      <Divider />
      <Box sx={{ px: 1, py: 1 }}>
        <ListItemButton component="button" onClick={toggleScheme} sx={{ borderRadius: 1, width: '100%' }}>
          <ListItemIcon sx={{ minWidth: 40 }}>{schemeIcon}</ListItemIcon>
          <ListItemText primary={schemeLabel} />
        </ListItemButton>
        <ListItemButton component="button" onClick={leave} sx={{ borderRadius: 1, width: '100%' }}>
          <ListItemIcon sx={{ minWidth: 40 }}>
            <LogoutIcon />
          </ListItemIcon>
          <ListItemText
            primary={t('nav.signOut')}
            secondary={userName}
            slotProps={{ secondary: { noWrap: true, title: userName } }}
          />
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
      {/* Only on phones: wide screens have all of this in the sidebar. */}
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{ display: { md: 'none' }, borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar sx={{ gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Brand />
          </Box>
          <Tooltip title={schemeLabel}>
            <IconButton onClick={toggleScheme} aria-label={schemeLabel}>
              {schemeIcon}
            </IconButton>
          </Tooltip>
          <IconButton
            edge="end"
            onClick={(e) => setAccountAnchor(e.currentTarget)}
            aria-label={t('nav.account')}
            aria-haspopup="menu"
            aria-expanded={Boolean(accountAnchor)}
          >
            <AccountCircleIcon />
          </IconButton>
          <Menu anchorEl={accountAnchor} open={Boolean(accountAnchor)} onClose={() => setAccountAnchor(null)}>
            <MenuItem onClick={leave}>
              <ListItemIcon>
                <LogoutIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary={t('nav.signOut')} secondary={userName} />
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, boxSizing: 'border-box' },
        }}
      >
        {sidebar}
      </Drawer>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          px: { xs: 2, sm: 3, lg: 5 },
          pt: { xs: 10, sm: 11, md: 5 },
          pb: { xs: `calc(${BOTTOM_BAR_HEIGHT} + 24px)`, md: 6 },
        }}
      >
        <Box sx={{ maxWidth: CONTENT_MAX_WIDTH, mx: 'auto' }}>
          <ToastProvider>{children}</ToastProvider>
        </Box>
      </Box>
      <NavigationProgress />

      <Paper
        component="nav"
        aria-label={t('nav.main')}
        square
        elevation={0}
        sx={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          display: { md: 'none' },
          borderTop: 1,
          borderColor: 'divider',
          zIndex: (theme) => theme.zIndex.appBar,
        }}
      >
        <BottomNavigation
          showLabels
          value={NAV.find((item) => isActive(item.href))?.href ?? false}
          sx={{ height: 'auto', minHeight: BOTTOM_BAR_HEIGHT }}
        >
          {NAV.map((item) => (
            <BottomNavigationAction
              key={item.href}
              component={Link}
              href={item.href}
              value={item.href}
              aria-current={pathname === item.href ? 'page' : undefined}
              label={item.label}
              icon={item.icon}
              sx={{
                // As wide as their labels need, at one size whether selected or
                // not, so all five fit a 320px screen in every language.
                flex: '1 1 auto',
                minWidth: 44,
                px: 0.25,
                whiteSpace: 'nowrap',
                '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected': {
                  fontSize: '0.75rem',
                  lineHeight: 1.3,
                },
                '&.Mui-selected': { fontWeight: 700 },
              }}
            />
          ))}
        </BottomNavigation>
      </Paper>
    </Box>
  );
}

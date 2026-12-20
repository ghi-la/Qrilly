'use client';

import type {} from '@mui/material/themeCssVarsAugmentation';
import { createTheme } from '@mui/material/styles';

/**
 * One theme holding both colour schemes as CSS variables, so switching (or
 * following the system) is pure CSS and the first paint is already right.
 */
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-color-scheme' },
  colorSchemes: {
    light: {
      palette: {
        // Button text stays readable (WCAG AA) on every colour below.
        contrastThreshold: 4.5,
        primary: { main: '#B0293A' },
        secondary: { main: '#1F5673' },
        success: { main: '#2F7A57' },
        warning: { main: '#D98C5F' },
        background: { default: '#F7F5F3', paper: '#FFFFFF' },
        divider: 'rgba(20,22,27,0.12)',
      },
    },
    dark: {
      palette: {
        contrastThreshold: 4.5,
        primary: { main: '#F07A88' },
        secondary: { main: '#7DB6D3' },
        success: { main: '#6CC09A' },
        warning: { main: '#D98C5F' },
        background: { default: '#15161A', paper: '#1C1E23' },
        divider: 'rgba(255,255,255,0.12)',
      },
    },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: 'var(--font-body), system-ui, sans-serif',
    h1: { fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.02em' },
    h2: { fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.02em' },
    h3: { fontFamily: 'var(--font-display)', fontWeight: 600, letterSpacing: '-0.02em' },
    h4: { fontFamily: 'var(--font-display)', fontWeight: 600, letterSpacing: '-0.01em' },
    h5: { fontFamily: 'var(--font-display)', fontWeight: 600 },
    h6: { fontFamily: 'var(--font-display)', fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
    overline: { letterSpacing: '0.14em', fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        'h1, h2, h3': { textWrap: 'balance' },
        p: { textWrap: 'pretty' },
        body: { overflowWrap: 'break-word' },
        // Fades stay; panels no longer slide across the screen.
        '@media (prefers-reduced-motion: reduce)': {
          '.MuiDrawer-paper, .MuiCollapse-root': { transition: 'none !important' },
        },
      },
    },
    MuiTypography: {
      // `variant` is how text looks. These map the sizes this app uses to what
      // the text is: a page title, a section title, or plain text.
      defaultProps: {
        variantMapping: { h4: 'h1', h5: 'h1', h6: 'h2', subtitle1: 'p', subtitle2: 'p', overline: 'p', caption: 'p' },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          '&.Mui-focusVisible': { outline: `3px solid ${t.vars.palette.primary.main}`, outlineOffset: 2 },
          // These fill a clipped container, which would cut an outer ring off.
          '&.MuiListItemButton-root, &.MuiMenuItem-root, &.MuiAccordionSummary-root': { outlineOffset: -3 },
        }),
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: ({ theme: t }) => ({ border: `1px solid ${t.vars.palette.divider}`, borderRadius: 14 }),
      },
    },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiSelect: { defaultProps: { size: 'small' } },
    MuiOutlinedInput: {
      styleOverrides: {
        // MUI's default is too faint to find the field by (WCAG wants 3:1).
        notchedOutline: ({ theme: t }) => ({
          borderColor: '#85817C',
          ...t.applyStyles('dark', { borderColor: '#85888F' }),
        }),
      },
    },
    MuiTableCell: { styleOverrides: { head: { fontWeight: 700, whiteSpace: 'nowrap' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
  },
});

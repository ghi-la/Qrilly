'use client';

import type {} from '@mui/material/themeCssVarsAugmentation';
import { createTheme } from '@mui/material/styles';

// Fingers need bigger targets than a mouse does: 44px, as both Apple and WCAG ask.
const TOUCH = '@media (pointer: coarse)';
const TOUCH_TARGET = 44;

/**
 * One theme holding both colour schemes as CSS variables, so switching (or
 * following the system) is pure CSS and the first paint is already right.
 *
 * Navy is for actions and red only ever means danger. The brand's own red stays
 * in the logo: as the action colour it made "Save" and "Delete" look the same.
 */
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-color-scheme' },
  colorSchemes: {
    light: {
      palette: {
        // Button text stays readable (WCAG AA) on every colour below.
        contrastThreshold: 4.5,
        primary: { main: '#1E3A5F' },
        secondary: { main: '#2563EB' },
        success: { main: '#047857' },
        warning: { main: '#B45309' },
        error: { main: '#C81E1E' },
        text: { primary: '#0F172A', secondary: '#475569' },
        background: { default: '#F8FAFC', paper: '#FFFFFF' },
        divider: '#DDE3EA',
      },
    },
    dark: {
      palette: {
        contrastThreshold: 4.5,
        primary: { main: '#9DBFEA' },
        secondary: { main: '#7FB0FF' },
        success: { main: '#4ADE9F' },
        warning: { main: '#FBBF4D' },
        error: { main: '#FB8585' },
        text: { primary: '#F1F5F9', secondary: '#A9B6C8' },
        background: { default: '#0F1520', paper: '#171F2C' },
        divider: '#2C3747',
      },
    },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: 'var(--font-body), system-ui, sans-serif',
    h1: { fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.02em' },
    h2: { fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.02em' },
    h3: { fontFamily: 'var(--font-display)', fontWeight: 600, letterSpacing: '-0.02em' },
    h4: { fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.02em', fontSize: '1.75rem', lineHeight: 1.25 },
    h5: { fontFamily: 'var(--font-display)', fontWeight: 600 },
    h6: { fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.4 },
    subtitle1: { fontWeight: 600, lineHeight: 1.5 },
    subtitle2: { fontWeight: 600 },
    body2: { lineHeight: 1.5 },
    caption: { lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 600 },
    overline: { letterSpacing: '0.08em', fontWeight: 600 },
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
          touchAction: 'manipulation',
          '&.Mui-focusVisible': { outline: `3px solid ${t.vars.palette.secondary.main}`, outlineOffset: 2 },
          // These fill a clipped container, which would cut an outer ring off.
          '&.MuiListItemButton-root, &.MuiMenuItem-root, &.MuiAccordionSummary-root': { outlineOffset: -3 },
        }),
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { [TOUCH]: { minHeight: TOUCH_TARGET } } },
    },
    MuiIconButton: {
      styleOverrides: { root: { [TOUCH]: { minWidth: TOUCH_TARGET, minHeight: TOUCH_TARGET } } },
    },
    MuiCheckbox: {
      styleOverrides: { root: { [TOUCH]: { minWidth: TOUCH_TARGET, minHeight: TOUCH_TARGET } } },
    },
    MuiRadio: {
      styleOverrides: { root: { [TOUCH]: { minWidth: TOUCH_TARGET, minHeight: TOUCH_TARGET } } },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
    },
    MuiAccordion: {
      // Flat and outlined like the cards they sit between.
      defaultProps: { variant: 'outlined', disableGutters: true },
      styleOverrides: {
        root: ({ theme: t }) => ({
          '&, &:first-of-type, &:last-of-type': { borderRadius: t.vars.shape.borderRadius },
          '&::before': { display: 'none' },
        }),
      },
    },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiSelect: { defaultProps: { size: 'small' } },
    MuiInputLabel: {
      styleOverrides: {
        // Follows the taller fields below.
        sizeSmall: {
          '&.MuiInputLabel-outlined:not(.MuiInputLabel-shrink)': { [TOUCH]: { transform: 'translate(14px, 11px) scale(1)' } },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          '&.MuiInputBase-sizeSmall.MuiInputBase-multiline': { [TOUCH]: { paddingTop: 10.5, paddingBottom: 10.5 } },
        },
        input: {
          '&.MuiInputBase-inputSizeSmall:not(.MuiInputBase-inputMultiline)': {
            [TOUCH]: { paddingTop: 10.5, paddingBottom: 10.5 },
          },
        },
        // MUI's default is too faint to find the field by (WCAG wants 3:1).
        notchedOutline: ({ theme: t }) => ({
          borderColor: '#7C8799',
          ...t.applyStyles('dark', { borderColor: '#7A879B' }),
        }),
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
  },
});

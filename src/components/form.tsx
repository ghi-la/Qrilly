'use client';

import { Box, IconButton, InputAdornment, TextField, type BoxProps, type TextFieldProps } from '@mui/material';
import Grid from '@mui/material/Grid2';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { createContext, useContext, useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { digitsOnly, houseNumberChars, parseDecimal, withoutDigits } from '@/lib/client';

/*
 * Forms here use the browser's own validation (required, type, pattern) and only
 * replace how it looks: a message under the field, in the app's language, shown
 * once the user leaves the field or submits - never while they are still typing.
 * Submit buttons stay enabled; submitting an incomplete form leads to the first
 * field that needs attention instead of leaving the user to guess.
 */

type Control = HTMLInputElement | HTMLTextAreaElement;

export const visuallyHidden = {
  position: 'absolute',
  clipPath: 'inset(50%)',
  overflow: 'hidden',
  width: '1px',
  height: '1px',
  m: '-1px',
  p: 0,
  border: 0,
  whiteSpace: 'nowrap',
} as const;

/**
 * Checks every field in `root` (a form, or something containing several).
 * If one is invalid, shows all messages, focuses the first and returns false.
 * `reveal` gets a chance to make that field visible first.
 */
export function validate(root: HTMLElement, reveal?: (field: HTMLElement) => void): boolean {
  const forms = root instanceof HTMLFormElement ? [root] : [...root.querySelectorAll('form')];
  // Every form is checked, not just up to the first failure: the check is also
  // what makes each field show its message.
  const results = forms.map((form) => form.checkValidity());
  if (results.every(Boolean)) return true;

  const field = root.querySelector<Control>('input:invalid, textarea:invalid');
  if (field) {
    reveal?.(field);
    // MUI's select keeps its value in a hidden input next to the visible control.
    const combobox = field.parentElement?.querySelector<HTMLElement>('[role="combobox"]');
    (combobox ?? field).focus();
  }
  return false;
}

const AnnounceContext = createContext<(text: string) => void>(() => {});

/** A form that validates as described above and calls `onSubmit` only when valid. */
export function Form({
  onSubmit,
  children,
  ...props
}: Omit<BoxProps<'form'>, 'onSubmit' | 'component'> & { onSubmit: () => void }) {
  const [announcement, setAnnouncement] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (validate(event.currentTarget)) onSubmit();
  };

  return (
    <Box component="form" noValidate onSubmit={submit} {...props}>
      <AnnounceContext.Provider value={setAnnouncement}>{children}</AnnounceContext.Provider>
      {/* Inside the form, so it also works in a dialog, where the rest of the page is inert. */}
      <Box aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>
    </Box>
  );
}

export type FieldProps = TextFieldProps & {
  /** Says what `pattern` expects. */
  patternMessage?: string;
  /** A problem only the caller can see, e.g. one that depends on another field. */
  customError?: string;
};

/** MUI's TextField, showing native validation messages at the right moment. */
export function Field({
  patternMessage,
  customError = '',
  error,
  helperText,
  onBlur,
  onChange,
  ...props
}: FieldProps) {
  const { t } = useTranslation();
  const announce = useContext(AnnounceContext);
  const root = useRef<HTMLDivElement>(null);
  const edited = useRef(false);
  const typing = useRef(false);
  const lastValue = useRef(props.value);
  const [message, setMessage] = useState('');

  const control = () => root.current?.querySelector<Control>('input, textarea') ?? null;

  const problem = (): string => {
    const field = control();
    if (!field || !field.willValidate || field.validity.valid) return '';
    const { validity } = field;
    if (validity.customError) return field.validationMessage;
    if (validity.valueMissing) return t('form.required');
    if (validity.patternMismatch && patternMessage) return patternMessage;
    if (validity.typeMismatch && field.type === 'email') return t('form.email');
    return field.validationMessage;
  };

  useEffect(() => {
    control()?.setCustomValidity(customError);
    const replaced = lastValue.current !== props.value && !typing.current;
    lastValue.current = props.value;
    typing.current = false;
    if (replaced) {
      // Filled in or reset from outside, so nothing the user typed is in it.
      edited.current = false;
      setMessage('');
    } else if (message) {
      // Once shown, a message follows the value and goes as soon as it's fixed.
      setMessage(problem());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.value, props.required, customError]);

  return (
    <TextField
      {...props}
      ref={root}
      error={Boolean(message) || error}
      helperText={message || helperText}
      onInvalidCapture={() => setMessage(problem())}
      onChange={(event) => {
        edited.current = true;
        typing.current = true;
        onChange?.(event);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        if (!edited.current) return;
        const found = problem();
        setMessage(found);
        announce(found && `${typeof props.label === 'string' ? `${props.label}: ` : ''}${found}`);
      }}
    />
  );
}

/** An email address field; `autoComplete="username"` is what password managers look for. */
export function EmailField(props: FieldProps) {
  return (
    <Field
      type="email"
      name="email"
      {...props}
      slotProps={{ ...props.slotProps, htmlInput: { spellCheck: false, ...props.slotProps?.htmlInput } }}
    />
  );
}

/** A password field with a button to check what was typed. */
export function PasswordField({ autoComplete, ...props }: FieldProps & { autoComplete: 'current-password' | 'new-password' }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const isNew = autoComplete === 'new-password';

  return (
    <Field
      name={autoComplete}
      autoComplete={autoComplete}
      required
      fullWidth
      helperText={isNew ? t('auth.passwordHelper') : undefined}
      patternMessage={t('auth.passwordHelper')}
      {...props}
      type={shown ? 'text' : 'password'}
      slotProps={{
        htmlInput: {
          pattern: isNew ? '.{8,}' : undefined,
          spellCheck: false,
          autoCapitalize: 'none',
          autoCorrect: 'off',
        },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                edge="end"
                onClick={() => setShown((current) => !current)}
                aria-label={t('form.showPassword')}
                aria-pressed={shown}
              >
                {shown ? <VisibilityOffIcon /> : <VisibilityIcon />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

/**
 * A number field that types like a text field. Binding a TextField's value
 * straight to a number forces every keystroke to round-trip through
 * Number(...) and back to a string - so a decimal point typed after "199"
 * evaluates to plain 199, redisplays as "199" with the point gone, and the
 * next digit lands on the truncated integer instead of after a decimal.
 * This keeps its own local text while the value already represents what's
 * typed, and only snaps back to the committed number when it changes for a
 * reason other than this field's own onChange (loading a different record,
 * a sibling control changing a shared setting, etc).
 */
export function DecimalField({
  value,
  onChange,
  slotProps,
  ...props
}: Omit<FieldProps, 'value' | 'onChange' | 'type'> & {
  value: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    if (parseDecimal(text) !== value) setText(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Field
      // Selecting the "0" it starts with makes the first keystroke replace it,
      // rather than turning "0" into "50".
      onFocus={(e) => e.target.select()}
      {...props}
      value={text}
      onChange={(e) => {
        // "," and "." are the same decimal separator here; always display it
        // as "." regardless of which one was typed.
        const raw = e.target.value.replace(',', '.');
        setText(raw);
        onChange(parseDecimal(raw));
      }}
      slotProps={{
        ...slotProps,
        htmlInput: { inputMode: 'decimal', ...slotProps?.htmlInput },
      }}
    />
  );
}

export interface SwissAddress {
  street: string;
  buildingNumber: string;
  zip: string;
  city: string;
}

/**
 * Street, number, ZIP and city. `own` marks the user's own address, which the
 * browser may fill in; for a client's it would offer the wrong person's.
 */
export function AddressFields({
  value,
  onChange,
  required = false,
  own = false,
}: {
  value: SwissAddress;
  onChange: (patch: Partial<SwissAddress>) => void;
  /** Whether ZIP and city, which the QR-bill needs, must be filled in. */
  required?: boolean;
  own?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 8, sm: 5 }}>
        <Field
          label={t('address.street')}
          name="street"
          autoComplete={own ? 'address-line1' : undefined}
          value={value.street}
          onChange={(e) => onChange({ street: e.target.value })}
          fullWidth
        />
      </Grid>
      <Grid size={{ xs: 4, sm: 2 }}>
        <Field
          label={t('address.buildingNumber')}
          name="buildingNumber"
          value={value.buildingNumber}
          onChange={(e) => onChange({ buildingNumber: houseNumberChars(e.target.value) })}
          fullWidth
        />
      </Grid>
      <Grid size={{ xs: 4, sm: 2 }}>
        <Field
          label={t('address.zip')}
          name="zip"
          autoComplete={own ? 'postal-code' : undefined}
          value={value.zip}
          onChange={(e) => onChange({ zip: digitsOnly(e.target.value, 4) })}
          patternMessage={t('address.zipInvalid')}
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 4, pattern: '\\d{4}' } }}
          required={required}
          fullWidth
        />
      </Grid>
      <Grid size={{ xs: 8, sm: 3 }}>
        <Field
          label={t('address.city')}
          name="city"
          autoComplete={own ? 'address-level2' : undefined}
          value={value.city}
          onChange={(e) => onChange({ city: withoutDigits(e.target.value) })}
          required={required}
          fullWidth
        />
      </Grid>
    </Grid>
  );
}

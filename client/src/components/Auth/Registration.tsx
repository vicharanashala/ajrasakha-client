import { useForm } from 'react-hook-form';
import { AtSign, Lock, Mail, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import React, { useContext, useState } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import { ThemeContext, Spinner, Button, isDark } from '@librechat/client';
import { useNavigate, useOutletContext, useLocation } from 'react-router-dom';
import { useRegisterUserMutation } from 'librechat-data-provider/react-query';
import { loginPage } from 'librechat-data-provider';
import type { TRegisterUser, TError } from 'librechat-data-provider';
import type { TLoginLayoutContext } from '~/common';
import { useLocalize, TranslationKeys } from '~/hooks';
import { cn } from '~/utils';
import { AuthNotice, ErrorMessage } from './ErrorMessage';
import PasswordToggleButton from './PasswordToggleButton';
import {
  AuthFieldError,
  AuthLabel,
  AUTH_BUTTON_CLASS,
  AUTH_FIELD_ENTER_CLASS,
  authFieldEnterStyle,
  authInputClass,
} from './AuthField';

/** Hint text shown inside each registration field. */
const FIELD_PLACEHOLDERS: Record<string, TranslationKeys> = {
  name: 'com_auth_placeholder_full_name',
  username: 'com_auth_placeholder_username',
  email: 'com_auth_placeholder_email',
  password: 'com_auth_placeholder_new_password',
  confirm_password: 'com_auth_placeholder_confirm_password',
};

/** Order the registration fields appear in, used to stagger their entrance. */
const FIELD_ORDER = ['name', 'username', 'email', 'password', 'confirm_password'];

/** Icon shown beside each registration field's label. */
const FIELD_ICONS: Record<string, LucideIcon> = {
  name: User,
  username: AtSign,
  email: Mail,
  password: Lock,
  confirm_password: Lock,
};

const Registration: React.FC = () => {
  const navigate = useNavigate();
  const localize = useLocalize();
  const { theme } = useContext(ThemeContext);
  const { startupConfig, startupConfigError, isFetching } = useOutletContext<TLoginLayoutContext>();

  const {
    watch,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TRegisterUser>({ mode: 'onChange' });
  const password = watch('password');

  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [countdown, setCountdown] = useState<number>(3);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  // Tracks which password fields are shown as plain text, keyed by field id
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const token = queryParams.get('token');
  const validTheme = isDark(theme) ? 'dark' : 'light';

  // only require captcha if we have a siteKey
  const requireCaptcha = Boolean(startupConfig?.turnstile?.siteKey);

  const registerUser = useRegisterUserMutation({
    onMutate: () => {
      setIsSubmitting(true);
    },
    onSuccess: () => {
      setIsSubmitting(false);
      setCountdown(3);
      const timer = setInterval(() => {
        setCountdown((prevCountdown) => {
          if (prevCountdown <= 1) {
            clearInterval(timer);
            navigate('/c/new', { replace: true });
            return 0;
          } else {
            return prevCountdown - 1;
          }
        });
      }, 1000);
    },
    onError: (error: unknown) => {
      setIsSubmitting(false);
      if ((error as TError).response?.data?.message) {
        setErrorMessage((error as TError).response?.data?.message ?? '');
      }
    },
  });

  // Toggles plain text visibility for the given password field.
  const togglePasswordVisibility = (id: string) =>
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }));

  // Renders one registration field: visible label with icon, input, show/hide toggle and error.
  const renderInput = (id: string, label: TranslationKeys, type: string, validation: object) => {
    const isPasswordField = type === 'password';
    const isVisible = isPasswordField && !!visiblePasswords[id];
    const hasError = !!errors[id];
    return (
      <div
        className={cn('mb-4', AUTH_FIELD_ENTER_CLASS)}
        style={authFieldEnterStyle(FIELD_ORDER.indexOf(id))}
      >
        <AuthLabel htmlFor={id} Icon={FIELD_ICONS[id] ?? User}>
          {localize(label)}
        </AuthLabel>
        <div className="relative">
          <input
            id={id}
            type={isVisible ? 'text' : type}
            autoComplete={id}
            aria-label={localize(label)}
            {...register(
              id as 'name' | 'email' | 'username' | 'password' | 'confirm_password',
              validation,
            )}
            aria-invalid={hasError}
            aria-describedby={hasError ? `${id}-error` : undefined}
            className={authInputClass(hasError, isPasswordField)}
            placeholder={localize(FIELD_PLACEHOLDERS[id])}
            data-testid={id}
          />
          {isPasswordField && (
            <PasswordToggleButton
              isVisible={isVisible}
              onToggle={() => togglePasswordVisibility(id)}
            />
          )}
        </div>
        <AuthFieldError
          id={`${id}-error`}
          message={hasError ? String(errors[id]?.message ?? '') : undefined}
        />
      </div>
    );
  };

  return (
    <>
      {errorMessage && (
        <ErrorMessage
          title={
            errorMessage === 'Email already in use'
              ? localize('com_auth_error_email_in_use')
              : localize('com_auth_error_register_title')
          }
        >
          {errorMessage === 'Email already in use'
            ? localize('com_auth_error_create')
            : errorMessage}
        </ErrorMessage>
      )}
      {registerUser.isSuccess && countdown > 0 && (
        <AuthNotice
          tone="success"
          title={localize(
            startupConfig?.emailEnabled
              ? 'com_auth_registration_success_generic'
              : 'com_auth_registration_success_insecure',
          )}
        >
          {localize('com_auth_email_verification_redirecting', { 0: countdown.toString() })}
        </AuthNotice>
      )}
      {!startupConfigError && !isFetching && (
        <>
          <form
            className="mt-6"
            aria-label="Registration form"
            method="POST"
            onSubmit={handleSubmit((data: TRegisterUser) =>
              registerUser.mutate({ ...data, token: token ?? undefined }),
            )}
          >
            {/* Two fields per row from sm up; phones keep one field per row for easy reading. */}
            <div className="grid gap-x-4 sm:grid-cols-2">
              {renderInput('name', 'com_auth_full_name', 'text', {
                required: localize('com_auth_name_required'),
                minLength: {
                  value: 3,
                  message: localize('com_auth_name_min_length'),
                },
                maxLength: {
                  value: 80,
                  message: localize('com_auth_name_max_length'),
                },
              })}
              {renderInput('username', 'com_auth_username', 'text', {
                minLength: {
                  value: 2,
                  message: localize('com_auth_username_min_length'),
                },
                maxLength: {
                  value: 80,
                  message: localize('com_auth_username_max_length'),
                },
              })}
            </div>
            {renderInput('email', 'com_auth_email', 'email', {
              required: localize('com_auth_email_required'),
              minLength: {
                value: 1,
                message: localize('com_auth_email_min_length'),
              },
              maxLength: {
                value: 120,
                message: localize('com_auth_email_max_length'),
              },
              pattern: {
                value: /\S+@\S+\.\S+/,
                message: localize('com_auth_email_pattern'),
              },
            })}
            <div className="grid gap-x-4 sm:grid-cols-2">
              {renderInput('password', 'com_auth_password', 'password', {
                required: localize('com_auth_password_required'),
                minLength: {
                  value: startupConfig?.minPasswordLength || 8,
                  message: localize('com_auth_password_min_length'),
                },
                maxLength: {
                  value: 128,
                  message: localize('com_auth_password_max_length'),
                },
              })}
              {renderInput('confirm_password', 'com_auth_password_confirm', 'password', {
                validate: (value: string) =>
                  value === password || localize('com_auth_password_not_match'),
              })}
            </div>

            {startupConfig?.turnstile?.siteKey && (
              <div className="my-4 flex justify-center">
                <Turnstile
                  siteKey={startupConfig.turnstile.siteKey}
                  options={{
                    ...startupConfig.turnstile.options,
                    theme: validTheme,
                  }}
                  onSuccess={(token) => setTurnstileToken(token)}
                  onError={() => setTurnstileToken(null)}
                  onExpire={() => setTurnstileToken(null)}
                />
              </div>
            )}

            <div className="mt-6">
              <Button
                disabled={
                  Object.keys(errors).length > 0 ||
                  isSubmitting ||
                  (requireCaptcha && !turnstileToken)
                }
                type="submit"
                aria-label="Submit registration"
                variant="submit"
                className={AUTH_BUTTON_CLASS}
              >
                {isSubmitting ? <Spinner /> : localize('com_auth_continue')}
              </Button>
            </div>
          </form>

          {/* order-last keeps this line below the "Or" divider and social buttons the layout adds. */}
          <p className="order-last my-4 text-center text-sm font-light text-gray-700 dark:text-white">
            {localize('com_auth_already_have_account')}{' '}
            <a
              href={loginPage()}
              aria-label="Login"
              className="inline-flex p-1 text-sm font-medium text-green-600 transition-colors hover:text-green-700 dark:text-green-400 dark:hover:text-green-300"
            >
              {localize('com_auth_login')}
            </a>
          </p>
        </>
      )}
    </>
  );
};

export default Registration;

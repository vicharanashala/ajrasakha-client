import React, { useState, useEffect, useContext } from 'react';
import { Lock, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Turnstile } from '@marsidev/react-turnstile';
import { ThemeContext, Spinner, Button, isDark } from '@librechat/client';
import type { TLoginUser, TStartupConfig } from 'librechat-data-provider';
import type { TAuthContext } from '~/common';
import {
  useResendVerificationEmail,
  useGetStartupConfig,
  useRequestVerificationMutation,
} from '~/data-provider';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';
import PasswordToggleButton from './PasswordToggleButton';
import { AuthNotice, AUTH_NOTICE_ACTION_CLASS } from './ErrorMessage';
import {
  AuthFieldError,
  AuthLabel,
  AUTH_BUTTON_CLASS,
  AUTH_FIELD_ENTER_CLASS,
  authFieldEnterStyle,
  authInputClass,
} from './AuthField';

type TLoginFormProps = {
  onSubmit: (data: TLoginUser) => void;
  startupConfig: TStartupConfig;
  error: Pick<TAuthContext, 'error'>['error'];
  setError: Pick<TAuthContext, 'setError'>['setError'];
};

const LoginForm: React.FC<TLoginFormProps> = ({ onSubmit, startupConfig, error, setError }) => {
  const localize = useLocalize();
  const { theme } = useContext(ThemeContext);
  const {
    register,
    getValues,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TLoginUser>();
  const [showResendLink, setShowResendLink] = useState<boolean>(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [showRequestVerification, setShowRequestVerification] = useState<boolean>(false);
  const [verificationRequestSent, setVerificationRequestSent] = useState<boolean>(false);
  // Controls whether the password field is shown as plain text
  const [isPasswordVisible, setIsPasswordVisible] = useState<boolean>(false);

  const { data: config } = useGetStartupConfig();
  const useUsernameLogin = config?.ldap?.username;
  const validTheme = isDark(theme) ? 'dark' : 'light';
  const requireCaptcha = Boolean(startupConfig.turnstile?.siteKey);

  const requestVerificationMutation = useRequestVerificationMutation({
    onMutate: () => {
      setError(undefined);
      setShowRequestVerification(false);
    },
    onSuccess: () => {
      setVerificationRequestSent(true);
    },
    onError: (error) => {
      console.error('Failed to send verification request:', error);
      setError('Failed to send verification request. Please try again.');
    },
  });

  useEffect(() => {
    if (error && error.includes('422') && !showResendLink) {
      setShowResendLink(true);
    }
    if (
      error &&
      error === 'ERR_ADMIN_VERIFICATION_PENDING' &&
      !showRequestVerification &&
      !verificationRequestSent
    ) {
      setShowRequestVerification(true);
    }
  }, [error, showResendLink, showRequestVerification, verificationRequestSent]);

  const resendLinkMutation = useResendVerificationEmail({
    onMutate: () => {
      setError(undefined);
      setShowResendLink(false);
    },
  });

  if (!startupConfig) {
    return null;
  }

  // Shows a field's validation message, linked to its input through aria-describedby.
  const renderError = (fieldName: string) => {
    const errorMessage = errors[fieldName]?.message;
    return (
      <AuthFieldError
        id={`${fieldName}-error`}
        message={errorMessage ? String(errorMessage) : undefined}
      />
    );
  };

  const handleResendEmail = () => {
    const email = getValues('email');
    if (!email) {
      return setShowResendLink(false);
    }
    resendLinkMutation.mutate({ email });
  };

  const handleRequestVerification = () => {
    const email = getValues('email');
    if (!email) {
      return setShowRequestVerification(false);
    }
    requestVerificationMutation.mutate({ identifier: email });
  };

  return (
    <>
      {showResendLink && (
        <AuthNotice
          tone="success"
          icon={Mail}
          actions={
            <button
              type="button"
              className={AUTH_NOTICE_ACTION_CLASS}
              onClick={handleResendEmail}
              disabled={resendLinkMutation.isLoading}
            >
              {localize('com_auth_email_resend_link')}
            </button>
          }
        >
          {localize('com_auth_email_verification_resend_prompt')}
        </AuthNotice>
      )}
      {showRequestVerification && (
        <AuthNotice
          tone="warning"
          title={localize('com_auth_verification_pending_title')}
          actions={
            <button
              type="button"
              className={AUTH_NOTICE_ACTION_CLASS}
              onClick={handleRequestVerification}
              disabled={requestVerificationMutation.isPending}
            >
              {requestVerificationMutation.isPending
                ? localize('com_auth_requesting_verification')
                : localize('com_auth_request_verification')}
            </button>
          }
        >
          {localize('com_auth_verification_pending_desc')}
        </AuthNotice>
      )}
      {verificationRequestSent && (
        <AuthNotice tone="success">{localize('com_auth_verification_request_sent')}</AuthNotice>
      )}
      <form
        className="mt-6"
        aria-label="Login form"
        method="POST"
        onSubmit={handleSubmit((data) => onSubmit(data))}
      >
        <div className={cn('mb-4', AUTH_FIELD_ENTER_CLASS)} style={authFieldEnterStyle(0)}>
          <AuthLabel htmlFor="email" Icon={Mail}>
            {useUsernameLogin
              ? localize('com_auth_username').replace(/ \(.*$/, '')
              : localize('com_auth_email_address')}
          </AuthLabel>
          <input
            type="text"
            id="email"
            autoComplete={useUsernameLogin ? 'username' : 'email'}
            aria-label={localize('com_auth_email')}
            {...register('email', {
              required: localize('com_auth_email_required'),
              maxLength: { value: 120, message: localize('com_auth_email_max_length') },
              pattern: {
                value: useUsernameLogin ? /\S+/ : /\S+@\S+\.\S+/,
                message: localize('com_auth_email_pattern'),
              },
            })}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className={authInputClass(!!errors.email)}
            placeholder={
              useUsernameLogin
                ? localize('com_auth_placeholder_username')
                : localize('com_auth_placeholder_email')
            }
          />
          {renderError('email')}
        </div>
        <div className={cn('mb-2', AUTH_FIELD_ENTER_CLASS)} style={authFieldEnterStyle(1)}>
          <AuthLabel htmlFor="password" Icon={Lock}>
            {localize('com_auth_password')}
          </AuthLabel>
          <div className="relative">
            <input
              type={isPasswordVisible ? 'text' : 'password'}
              id="password"
              autoComplete="current-password"
              aria-label={localize('com_auth_password')}
              {...register('password', {
                required: localize('com_auth_password_required'),
                minLength: {
                  value: startupConfig?.minPasswordLength || 8,
                  message: localize('com_auth_password_min_length'),
                },
                maxLength: { value: 128, message: localize('com_auth_password_max_length') },
              })}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              className={authInputClass(!!errors.password, true)}
              placeholder={localize('com_auth_placeholder_password')}
            />
            <PasswordToggleButton
              isVisible={isPasswordVisible}
              onToggle={() => setIsPasswordVisible((prev) => !prev)}
            />
          </div>
          {renderError('password')}
        </div>
        {startupConfig.passwordResetEnabled && (
          <a
            href="/forgot-password"
            className="inline-flex p-1 text-sm font-medium text-green-600 underline decoration-transparent transition-all duration-200 hover:text-green-700 hover:decoration-green-700 focus:text-green-700 focus:decoration-green-700 dark:text-green-500 dark:hover:text-green-400 dark:hover:decoration-green-400 dark:focus:text-green-400 dark:focus:decoration-green-400"
          >
            {localize('com_auth_password_forgot')}
          </a>
        )}

        {requireCaptcha && (
          <div className="my-4 flex justify-center">
            <Turnstile
              siteKey={startupConfig.turnstile!.siteKey}
              options={{
                ...startupConfig.turnstile!.options,
                theme: validTheme,
              }}
              onSuccess={setTurnstileToken}
              onError={() => setTurnstileToken(null)}
              onExpire={() => setTurnstileToken(null)}
            />
          </div>
        )}

        <div className="mt-6">
          <Button
            aria-label={localize('com_auth_continue')}
            data-testid="login-button"
            type="submit"
            disabled={(requireCaptcha && !turnstileToken) || isSubmitting}
            variant="submit"
            className={AUTH_BUTTON_CLASS}
          >
            {isSubmitting ? <Spinner /> : localize('com_auth_continue')}
          </Button>
        </div>
      </form>
    </>
  );
};

export default LoginForm;

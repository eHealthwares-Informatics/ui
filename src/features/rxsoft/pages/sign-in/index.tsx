import { zodResolver } from '@hookform/resolvers/zod';
import { Button, TextInput, PasswordInput, Stack, Box, Text, Checkbox, Group } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { Link } from '@tanstack/react-router';
import { Lock, User, ShieldCheck, Building2, KeyRound, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import z from 'zod';
import { resolvePostLoginTarget } from '@/features/shared/module-landing/post-login-target';
import { getRememberMe } from '@/lib/auth-tokens';
import { getApiErrorMessage } from '@/lib/get-api-error-message';
import { identityApi } from '@/lib/identity-api';
import { useAuthStore } from '@/stores/auth-store';
import { OnboardOrganisation } from './onboard-organisation';
import { TryPlatformModal } from './try-platform-modal';

// "or try our platform" is on by default; set VITE_ENABLE_DEMO_LOGIN=false to
// hide it in deployments that do not want the shared demo accounts exposed.
const DEMO_LOGIN_ENABLED = import.meta.env.VITE_ENABLE_DEMO_LOGIN !== 'false';

const signInSchema = z.object({
  username: z.string().min(1, 'Please enter your email, username or phone'),
  password: z.string().optional(),
  otp: z.string().optional(),
});

type SignInValues = z.infer<typeof signInSchema>;

// Footer
function Footer({ isMobile }: { isMobile: boolean }) {
  return (
    <Box
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        textAlign: 'center',
        padding: isMobile ? '12px' : '16px',
        color: '#94A3B8',
        fontSize: isMobile ? '12px' : '14px',
      }}
    >
      © {new Date().getFullYear()} eHealthwares. All rights reserved.
    </Box>
  );
}

export function RxSignIn({ redirectTo }: { redirectTo?: string }) {
  const login = useAuthStore((state) => state.login);
  const loading = useAuthStore((state) => state.loading);
  const error = useAuthStore((state) => state.error);
  const [socialBusy, setSocialBusy] = useState<null | 'google' | 'facebook'>(null);
  const isMobile = useMediaQuery('(max-width: 768px)');
  const isSmallMobile = useMediaQuery('(max-width: 480px)');
  const [mode, setMode] = useState<'signin' | 'onboard'>('signin');
  const [demoOpen, setDemoOpen] = useState(false);
  // "Remember me" — persisted preference; controls whether tokens survive a
  // browser restart (localStorage) or are session-only (sessionStorage).
  const [remember, setRemember] = useState(getRememberMe);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      username: 'admin',
      password: 'test',
      otp: '',
    },
  });

  // Phone + OTP sign-in: mirrors the storefront's "Send OTP" affordance. The
  // phone resolves to an existing staff account, so the account's own roles
  // decide what the user sees after sign-in.
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);

  const handleSendOtp = async () => {
    const phone = getValues('username')?.trim();
    if (!phone) {
      useAuthStore.setState({ error: 'Enter your phone number first.' });
      return;
    }
    setOtpSending(true);
    useAuthStore.setState({ error: null });
    try {
      const response = await identityApi.post<{ code?: string }>('/auth/console/request-otp', {
        phone,
        channel: 'sms',
      });
      setOtpSent(true);
      setDevCode(response.data.code ?? null);
      // A code replaces the password for this sign-in attempt.
      setValue('password', '');
    } catch (err) {
      useAuthStore.setState({ error: getApiErrorMessage(err) });
    } finally {
      setOtpSending(false);
    }
  };

  /** Google popup sign-in: browser gets the token, the identity service
   * verifies it, links (or auto-registers) the account by verified email. */
  const handleSocial = async (provider: 'google' | 'facebook') => {
    if (socialBusy) return;
    setSocialBusy(provider);
    try {
      if (provider === 'google') {
        const { googleLogin } = await import('@/lib/social-auth');
        const accessToken = await googleLogin();
        if (!accessToken) {
          console.warn('Google sign-in cancelled by user');
          return;
        }
        await useAuthStore.getState().loginWithOAuth('google', { accessToken });
      } else {
        const { facebookLogin } = await import('@/lib/social-auth');
        const accessToken = await facebookLogin();
        if (!accessToken) {
          console.warn('Facebook sign-in cancelled by user');
          return;
        }
        await useAuthStore.getState().loginWithOAuth('facebook', { accessToken });
      }
      const authState = useAuthStore.getState();
      if (authState.user) {
        window.location.href = resolvePostLoginTarget(
          redirectTo,
          authState.modules.map((module) => module.id)
        );
      }
    } catch (err) {
      console.error(`${provider} sign-in error:`, err);
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      useAuthStore.setState({ error: msg, loading: false });
      setTimeout(() => useAuthStore.setState({ error: null }), 5000);
    } finally {
      setSocialBusy(null);
    }
  };

  const onSubmit = async (values: SignInValues) => {
    const usingOtp = Boolean(values.otp && values.otp.length === 6);
    if (!values.password && !usingOtp) {
      useAuthStore.setState({
        error: otpSent
          ? 'Enter the 6-digit code sent to your phone.'
          : 'Enter your password, or request a one-time code.',
      });
      return;
    }

    try {
      if (usingOtp && !values.password) {
        await useAuthStore.getState().loginWithOtp(values.username, values.otp ?? '', remember);
      } else {
        await login(values.username, values.password ?? '', remember);
      }

      const authState = useAuthStore.getState();

      if (authState.user) {
        // Post-login landing: explicit redirect wins; a single available
        // module goes straight to its dashboard; otherwise the module
        // chooser grid (default page after login).
        const targetUrl = resolvePostLoginTarget(
          redirectTo,
          authState.modules.map((m) => m.id)
        );
        window.location.href = targetUrl;
      }
    } catch (err) {
      console.error('Login error:', err);
    }
  };

  return (
    <Box
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        background: 'linear-gradient(135deg, #F0FDFA 0%, #E0F2FE 50%, #F0F9FF 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background hexagons decoration */}
      <Box
        style={{
          position: 'absolute',
          top: '-150px',
          left: '-150px',
          opacity: 0.06,
        }}
      >
        <svg width="500" height="500" viewBox="0 0 500 500">
          <polygon points="250,10 430,110 430,310 250,410 70,310 70,110" fill="#0D9488" />
          <polygon points="250,60 380,130 380,270 250,340 120,270 120,130" fill="#14B8A6" />
        </svg>
      </Box>

      {/* Left/Top side - Branding */}
      <Box
        style={{
          flex: isMobile ? 'none' : '1.2',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: isMobile ? '40px 24px 24px' : '60px 80px',
          order: isMobile ? 1 : 0,
        }}
      >
        {/* Main eHealthWares Logo */}
        <Box mb={isMobile ? 'md' : 'lg'} style={{ textAlign: 'center' }}>
          <img
            src="/assets/logo.png"
            alt="eHealthWares"
            style={{
              maxWidth: isMobile ? '240px' : '380px',
              height: 'auto',
            }}
          />
        </Box>

        {!isMobile && (
          <>
            <Text
              size="lg"
              style={{
                color: '#475569',
                textAlign: 'center',
                maxWidth: '480px',
                lineHeight: 1.6,
                marginBottom: '32px',
              }}
            >
              An integrated digital healthcare platform that connects patients, providers and
              healthcare stakeholders to deliver smarter, safer and better care.
            </Text>

            {/* Feature hexagons row */}
            <Group gap="xl" justify="center" style={{ flexWrap: 'wrap' }}>
              {[
                { label: 'Secure', sublabel: '& Reliable', color: '#10B981', bgColor: '#D1FAE5' },
                {
                  label: 'Seamless',
                  sublabel: 'Connectivity',
                  color: '#3B82F6',
                  bgColor: '#DBEAFE',
                },
                { label: 'Smart', sublabel: 'Insights', color: '#8B5CF6', bgColor: '#EDE9FE' },
                { label: 'Better', sublabel: 'Outcomes', color: '#F59E0B', bgColor: '#FEF3C7' },
              ].map((item) => (
                <Box key={item.label} style={{ textAlign: 'center', width: '90px' }}>
                  <Box
                    style={{
                      width: 64,
                      height: 64,
                      margin: '0 auto 8px',
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg width="64" height="64" viewBox="0 0 64 64">
                      <polygon
                        points="32,2 58,17 58,47 32,62 6,47 6,17"
                        fill={item.bgColor}
                        stroke={item.color}
                        strokeWidth="2"
                      />
                    </svg>
                    <img
                      src="/assets/hexagon-logo.png"
                      alt={item.label}
                      style={{
                        position: 'absolute',
                        width: '32px',
                        height: '32px',
                        objectFit: 'contain',
                      }}
                    />
                  </Box>
                  <Text size="12px" fw={600} style={{ color: '#374151', lineHeight: 1.2 }}>
                    {item.label}
                  </Text>
                  <Text size="11px" style={{ color: '#94A3B8', lineHeight: 1.2 }}>
                    {item.sublabel}
                  </Text>
                </Box>
              ))}
            </Group>
          </>
        )}

        {/* Mobile: Show description and feature hexagons in compact form */}
        {isMobile && (
          <Text
            size="sm"
            style={{
              color: '#475569',
              textAlign: 'center',
              maxWidth: '320px',
              lineHeight: 1.5,
              marginBottom: '16px',
            }}
          >
            An integrated digital healthcare platform that connects patients, providers and
            healthcare stakeholders.
          </Text>
        )}
      </Box>

      {/* Right/Bottom side - Sign in form */}
      <Box
        style={{
          flex: isMobile ? 'none' : '1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isMobile ? '0 16px 80px' : '40px',
          order: isMobile ? 0 : 0,
        }}
      >
        <Box
          style={{
            width: '100%',
            maxWidth: '420px',
            background: 'white',
            borderRadius: isMobile ? '16px 16px 0 0' : '16px',
            padding: isMobile ? (isSmallMobile ? '24px' : '32px') : '40px',
            boxShadow: isMobile
              ? '0 -4px 20px rgba(0, 0, 0, 0.08)'
              : '0 10px 40px rgba(0, 0, 0, 0.08)',
            marginTop: isMobile ? '-20px' : '0',
          }}
        >
          {/* Welcome header */}
          <Group mb="lg">
            <Box
              style={{
                width: isMobile ? 48 : 56,
                height: isMobile ? 48 : 56,
                flexShrink: 0,
              }}
            >
              <img
                src="/assets/hexagon-logo.png"
                alt="eHealthWares"
                style={{
                  width: isMobile ? '48px' : '56px',
                  height: isMobile ? '48px' : '56px',
                  objectFit: 'contain',
                }}
              />
            </Box>
            <Box>
              <Text fw={600} size={isMobile ? 'lg' : 'xl'} style={{ color: '#0F172A' }}>
                Welcome back
              </Text>
              <Text size="sm" style={{ color: '#64748B' }}>
                Sign in to your account to continue
              </Text>
            </Box>
          </Group>

          {mode === 'signin' ? (
            <form data-testid="sign-in-form" onSubmit={handleSubmit(onSubmit)}>
              <Stack gap={isMobile ? 'sm' : 'md'}>
                {/* Username / email field */}
                <Box>
                  <Text fw={500} size="sm" mb={6} style={{ color: '#374151' }}>
                    Email, username or phone
                  </Text>
                  <TextInput
                    data-testid="sign-in-username"
                    placeholder="Enter your email, username or phone"
                    leftSection={<User size={18} color="#9CA3AF" />}
                    rightSectionWidth={94}
                    rightSection={
                      <Text
                        data-testid="sign-in-send-otp"
                        size="xs"
                        fw={600}
                        style={{
                          color: otpSending ? '#9CA3AF' : '#3B82F6',
                          cursor: otpSending ? 'default' : 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                        onClick={otpSending ? undefined : handleSendOtp}
                      >
                        {otpSending ? 'Sending…' : 'Send OTP'}
                      </Text>
                    }
                    {...register('username')}
                    error={errors.username?.message}
                    styles={{
                      input: {
                        height: 48,
                        borderRadius: '8px',
                        border: '1px solid #E5E7EB',
                        '&:focus': {
                          borderColor: '#3B82F6',
                        },
                      },
                    }}
                  />
                </Box>

                {/* One-time code (appears after Send OTP) */}
                {otpSent && (
                  <Box>
                    <Text fw={500} size="sm" mb={6} style={{ color: '#374151' }}>
                      Verification code
                    </Text>
                    <TextInput
                      data-testid="sign-in-otp"
                      placeholder="6-digit code"
                      inputMode="numeric"
                      maxLength={6}
                      leftSection={<KeyRound size={18} color="#9CA3AF" />}
                      {...register('otp')}
                      error={errors.otp?.message}
                      styles={{
                        input: {
                          height: 48,
                          borderRadius: '8px',
                          border: '1px solid #E5E7EB',
                          letterSpacing: 4,
                        },
                      }}
                    />
                    {devCode && (
                      <Text
                        data-testid="sign-in-otp-dev-code"
                        size="xs"
                        mt={4}
                        style={{ color: '#64748B' }}
                      >
                        Dev mode code: {devCode}
                      </Text>
                    )}
                  </Box>
                )}

                {/* Password field */}
                <Box>
                  <Text fw={500} size="sm" mb={6} style={{ color: '#374151' }}>
                    {otpSent ? 'Password (optional)' : 'Password'}
                  </Text>
                  <PasswordInput
                    data-testid="sign-in-password"
                    placeholder={
                      otpSent ? 'Leave empty to sign in with the code' : 'Enter your password'
                    }
                    leftSection={<Lock size={18} color="#9CA3AF" />}
                    {...register('password')}
                    error={errors.password?.message}
                    styles={{
                      input: {
                        height: 48,
                        borderRadius: '8px',
                        border: '1px solid #E5E7EB',
                        '&:focus': {
                          borderColor: '#3B82F6',
                        },
                      },
                    }}
                  />
                </Box>

                {/* Remember me & Forgot password */}
                <Group justify="space-between">
                  <Checkbox
                    label="Remember me"
                    size="sm"
                    data-testid="sign-in-remember-me"
                    checked={remember}
                    onChange={(event) => setRemember(event.currentTarget.checked)}
                    styles={{
                      label: { color: '#6B7280' },
                    }}
                  />
                  <Text
                    size="sm"
                    style={{ color: '#3B82F6', cursor: 'pointer' }}
                    component="a"
                    href="#"
                  >
                    Forgot password?
                  </Text>
                </Group>

                {/* Error message */}
                {error && (
                  <Text data-testid="sign-in-error" size="sm" style={{ color: '#DC2626' }}>
                    {error}
                  </Text>
                )}

                {/* Sign in button */}
                <Button
                  data-testid="sign-in-submit"
                  type="submit"
                  loading={loading}
                  fullWidth
                  size="lg"
                  style={{
                    height: 48,
                    borderRadius: '8px',
                    backgroundColor: '#3B82F6',
                    fontSize: '16px',
                    fontWeight: 600,
                  }}
                >
                  <Lock size={18} style={{ marginRight: 8 }} />
                  Sign In
                </Button>

                {/* Clinician sign-up — standalone full-width CTA above the fold */}
                <Button
                  component={Link}
                  to="/clinician-signup"
                  variant="outline"
                  color="teal"
                  fullWidth
                  size="lg"
                  data-testid="sign-in-clinician-signup"
                  leftSection={<Stethoscope size={18} />}
                  style={{
                    height: 48,
                    borderRadius: '8px',
                    borderColor: '#0D9488',
                    color: '#0D9488',
                    fontWeight: 600,
                  }}
                >
                  Sign up as a clinician
                </Button>

                {/* Divider */}
                <Group gap="xs" mt="xs">
                  <Box style={{ flex: 1, height: 1, backgroundColor: '#E5E7EB' }} />
                  <Text size="sm" style={{ color: '#9CA3AF' }}>
                    or
                  </Text>
                  <Box style={{ flex: 1, height: 1, backgroundColor: '#E5E7EB' }} />
                </Group>

                {/* Google sign in */}
                <Button
                  variant="outline"
                  fullWidth
                  size="lg"
                  disabled={loading || socialBusy !== null}
                  style={{
                    height: 48,
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    color: '#374151',
                    fontWeight: 500,
                  }}
                  onClick={() => void handleSocial('google')}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" style={{ marginRight: 8 }}>
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  Sign in with Google
                </Button>

                {/* Facebook sign in */}
                <Button
                  variant="outline"
                  fullWidth
                  size="lg"
                  disabled={loading || socialBusy !== null}
                  style={{
                    height: 48,
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    color: '#374151',
                    fontWeight: 500,
                  }}
                  onClick={() => void handleSocial('facebook')}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" style={{ marginRight: 8 }}>
                    <path
                      d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
                      fill="#1877F2"
                    />
                  </svg>
                  Continue with Facebook
                </Button>

                {/* Security notice */}
                <Group justify="center" mt="md">
                  <ShieldCheck size={16} color="#10B981" />
                  <Text size="xs" style={{ color: '#6B7280' }}>
                    Your data is secure and encrypted
                  </Text>
                </Group>

                {/* Onboard toggle + demo platform */}
                <Group justify="center" mt={4} gap="md">
                  <Text
                    size="sm"
                    data-testid="sign-in-onboard-link"
                    style={{ color: '#10B981', cursor: 'pointer', fontWeight: 600 }}
                    onClick={() => setMode('onboard')}
                  >
                    <Building2 size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
                    New here? Onboard your Organisation
                  </Text>
                </Group>
                {DEMO_LOGIN_ENABLED && (
                  <Group justify="center" mt={0}>
                    <Text
                      size="xs"
                      data-testid="sign-in-try-platform"
                      style={{
                        color: '#64748B',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        textUnderlineOffset: 2,
                      }}
                      onClick={() => setDemoOpen(true)}
                    >
                      or try our platform
                    </Text>
                  </Group>
                )}
              </Stack>
            </form>
          ) : (
            <OnboardOrganisation
              onBack={(prefillUsername) => {
                if (prefillUsername) {
                  setValue('username', prefillUsername);
                }
                setMode('signin');
              }}
            />
          )}
        </Box>
      </Box>

      {DEMO_LOGIN_ENABLED && (
        <TryPlatformModal opened={demoOpen} onClose={() => setDemoOpen(false)} />
      )}

      <Footer isMobile={isMobile} />
    </Box>
  );
}

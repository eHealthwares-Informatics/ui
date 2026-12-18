import {
  Alert,
  Badge,
  Box,
  Button,
  Container,
  Group,
  Loader,
  Modal,
  Paper,
  Radio,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { ShieldCheck, Wallet, CheckCircle2, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getApiErrorMessage } from '@/lib/get-api-error-message';
import { publicBaseUrl } from '../public-base-url';
import { WebsiteLayout, green, ink, darkGreen, muted, line, soft } from '../website/layout';
import { clearPaySession, loadPaySession, payApi, savePaySession, type PaySession } from './payApi';

function naira(amount: number) {
  return `₦${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const ATTEMPT_COLORS: Record<string, string> = {
  success: 'green',
  settled: 'teal',
  pending: 'yellow',
  initiated: 'blue',
  failed: 'red',
  cancelled: 'gray',
  reversed: 'orange',
  expired: 'gray',
  unknown: 'gray',
};

/** How often the pay page re-checks a pending payment with the backend. */
const PAY_STATUS_POLL_MS = 3_000;

/** Statuses that will not change on their own — stop polling once reached. */
const TERMINAL_PAY_STATUSES = new Set([
  'success',
  'settled',
  'used',
  'failed',
  'cancelled',
  'reversed',
  'expired',
]);

type StatusPayment = {
  status: string;
  reference: string;
  providerType?: string;
  checkoutUrl?: string | null;
  amount?: number;
};

type StatusLink = {
  status: string;
  type?: 'order_payment' | 'wallet_deposit' | 'receivable';
  targetId?: string | null;
  amount?: number | null;
};

export default function PayPage({
  navigate,
}: {
  /** Test seam; the app always uses a full-page redirect. */
  navigate?: (url: string) => void;
} = {}) {
  const { token } = useParams({ from: '/shop/pay/$token' });
  const queryClient = useQueryClient();
  const [providerId, setProviderId] = useState<string | null>(null);
  const [session, setSession] = useState<PaySession | null>(loadPaySession(token));
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  // The SERVER payment (provider payment record) — the source of truth for
  // "a provider payment has already been generated". The local session is
  // only a display fallback (it is device/browser scoped).
  const [payment, setPayment] = useState<StatusPayment | null>(null);
  // Escape hatch: reveal the chooser again for a failed/abandoned attempt.
  const [forceChoose, setForceChoose] = useState(false);
  // Spinner while /status is in flight (the page otherwise looks static).
  const [checking, setChecking] = useState(false);
  const [confirmRetry, setConfirmRetry] = useState(false);
  // Status payload from the public /status endpoint. Unlike the link view this
  // still resolves after the link is used/expired, so the page can show the
  // payment instead of a dead-end "link expired" message.
  const [statusLink, setStatusLink] = useState<StatusLink | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(false);
  // Guards the auto-redirect so it fires at most once per page mount.
  const autoNavigatedRef = useRef(false);

  // Navigate to a provider checkout page, remembering the URL so a provider
  // bounce-back does not immediately redirect the customer again.
  const goTo = useCallback(
    (url: string) => {
      try {
        window.sessionStorage.setItem(`pay-autonav:${token}`, url);
      } catch {
        /* storage disabled — navigation still proceeds */
      }
      if (navigate) {
        navigate(url);
        return;
      }
      window.location.href = url;
    },
    [navigate, token]
  );

  const { data: link, isLoading } = useQuery({
    queryKey: ['pay-link', token],
    queryFn: () => payApi.getLink(token),
    staleTime: 30_000,
    // A used/expired link is a deterministic 400 — don't retry it; fall back to
    // the (still-public) status payload below.
    retry: false,
  });

  // Every provider payment already generated for this link (server-side, so it
  // is visible on any device). Shown before the customer starts another one.
  const { data: attempts = [] } = useQuery({
    queryKey: ['pay-attempts', token],
    queryFn: () => payApi.payments(token),
    staleTime: 15_000,
  });

  const providers = link?.providers ?? [];
  useEffect(() => {
    if (!providerId && providers.length) {
      setProviderId(providers[0].id);
    }
  }, [providers, providerId]);

  const paid = (link?.amount ?? 0) > 0;
  const returnUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    return `${publicBaseUrl()}/shop/pay/${token}`;
  }, [token]);

  const startPayment = useCallback(async () => {
    if (!providerId) {
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const res = await payApi.initialize(token, { providerId, returnUrl });
      const sessionObj: PaySession = {
        reference: res.reference,
        status: res.status,
        provider: res.provider.code,
        checkoutUrl: res.checkoutUrl,
      };
      savePaySession(token, sessionObj);
      setSession(sessionObj);
      setForceChoose(false);
      void queryClient.invalidateQueries({ queryKey: ['pay-attempts', token] });
      if (res.checkoutUrl) {
        goTo(res.checkoutUrl);
      }
    } catch (e: any) {
      setError(getApiErrorMessage(e));
    } finally {
      setStarting(false);
    }
  }, [providerId, token, returnUrl, queryClient, goTo]);

  const refreshStatus = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const res = await payApi.status(token);
      setPayment(res.payment ?? null);
      setStatusLink(res.link ?? null);
      setLiveStatus(res.payment?.status ?? res.link.status ?? 'pending');
      if (res.payment?.status === 'success') {
        clearPaySession(token);
      }
    } catch {
      setLiveStatus('unknown');
    } finally {
      setStatusLoaded(true);
    }
  }, [token]);

  const handleCheck = useCallback(async () => {
    setChecking(true);
    try {
      await refreshStatus();
      void queryClient.invalidateQueries({ queryKey: ['pay-attempts', token] });
    } finally {
      setChecking(false);
    }
  }, [refreshStatus, queryClient, token]);

  // Always ask the server on load — a provider payment may already exist even
  // when this browser has no local session (different device / cleared storage).
  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const hasPayment = !!payment;
  const hasSession = !!session;
  const pollableStatus = payment?.status ?? liveStatus ?? session?.status;
  // While a provider payment is still in flight, keep polling silently so the
  // page flips to "Payment successful" on its own once the provider confirms,
  // instead of waiting for the customer to tap "Check payment status".
  useEffect(() => {
    if (!statusLoaded || (!hasPayment && !hasSession) || !pollableStatus) {
      return;
    }
    if (TERMINAL_PAY_STATUSES.has(pollableStatus)) {
      return;
    }
    const timer = window.setInterval(() => {
      void refreshStatus();
    }, PAY_STATUS_POLL_MS);
    return () => window.clearInterval(timer);
  }, [statusLoaded, hasPayment, hasSession, pollableStatus, refreshStatus]);

  const confirmed =
    liveStatus === 'success' || liveStatus === 'used' || payment?.status === 'success';
  // "A provider payment has been generated" = a server payment exists, or the
  // local session recorded the initialize() reference. Either way, don't offer
  // the provider list again.
  const inProgress = !confirmed && !forceChoose && (hasPayment || !!session);
  const showProviderChooser = !confirmed && !inProgress;
  const providerName = session?.provider ?? payment?.providerType ?? '';
  const reference = session?.reference ?? payment?.reference ?? '';
  const paymentStatus = payment?.status ?? session?.status ?? 'pending';

  // Where "View payment status" goes when the link itself is no longer active:
  // the order for order payments, otherwise the customer dashboard.
  const statusHref = useMemo(() => {
    if (statusLink?.type === 'order_payment' && statusLink.targetId) {
      return `/shop/orders/${statusLink.targetId}`;
    }
    return '/shop/dashboard';
  }, [statusLink]);

  // If a provider payment was already generated for this link and still has a
  // live checkout URL, take the customer straight to the provider instead of
  // showing the chooser / "payment in progress". Keyed on the SERVER payment so
  // it works on any device. The stored marker prevents a redirect loop when the
  // provider bounces the customer back here after an abandoned attempt.
  useEffect(() => {
    if (!link || confirmed || forceChoose || autoNavigatedRef.current) {
      return;
    }
    const checkoutUrl = payment?.checkoutUrl;
    if (!checkoutUrl) {
      return;
    }
    const status = payment?.status ?? 'pending';
    if (!['initiated', 'pending', 'unknown'].includes(status)) {
      return;
    }
    let alreadyNavigated: string | null = null;
    try {
      alreadyNavigated = window.sessionStorage.getItem(`pay-autonav:${token}`);
    } catch {
      alreadyNavigated = null;
    }
    if (alreadyNavigated === checkoutUrl) {
      return;
    }
    autoNavigatedRef.current = true;
    goTo(checkoutUrl);
  }, [link, payment, confirmed, forceChoose, token, goTo]);

  return (
    <WebsiteLayout>
      <Box bg="#FFFFFF">
        <Container size="sm" py={70}>
          <Stack gap="lg">
            <Group gap={8}>
              <ShieldCheck color={green} size={22} />
              <Title order={2} className="damorex-heading" style={{ color: ink }}>
                Secure Payment
              </Title>
            </Group>

            {isLoading ? (
              <Group justify="center" py={40}>
                <Loader size="sm" />
              </Group>
            ) : !link ? (
              !statusLoaded ? (
                <Group justify="center" py={40}>
                  <Loader size="sm" />
                </Group>
              ) : payment ? (
                <Paper
                  radius={24}
                  p="xl"
                  withBorder
                  data-testid="pay-inactive-payment"
                  style={{
                    borderColor: confirmed ? green : line,
                    background: confirmed ? soft : '#FFFFFF',
                  }}
                >
                  <Stack align="center" gap="md">
                    {confirmed ? (
                      <CheckCircle2 size={36} color={green} />
                    ) : (
                      <RefreshCw size={28} color={green} />
                    )}
                    <Text
                      fw={900}
                      size="lg"
                      c={confirmed ? darkGreen : ink}
                      className="damorex-heading"
                    >
                      {confirmed ? 'Payment successful' : 'Payment in progress'}
                    </Text>
                    <Text size="sm" c={muted} ta="center">
                      This payment link is no longer active, but a provider payment was found.
                    </Text>
                    <Stack gap={6} w="100%">
                      <Group justify="space-between">
                        <Text size="sm" c={muted}>
                          Amount
                        </Text>
                        <Text size="sm" fw={700}>
                          {naira(payment.amount ?? statusLink?.amount ?? 0)}
                        </Text>
                      </Group>
                      <Group justify="space-between">
                        <Text size="sm" c={muted}>
                          Reference
                        </Text>
                        <Text size="sm" fw={700}>
                          {payment.reference}
                        </Text>
                      </Group>
                      <Group justify="space-between">
                        <Text size="sm" c={muted}>
                          Status
                        </Text>
                        <Text size="sm" fw={700} tt="capitalize">
                          {payment.status}
                        </Text>
                      </Group>
                    </Stack>
                    {!confirmed && (
                      <Button
                        variant="light"
                        radius="xl"
                        leftSection={checking ? undefined : <RefreshCw size={16} />}
                        loading={checking}
                        onClick={handleCheck}
                        fullWidth
                        data-testid="pay-check-status"
                      >
                        {checking ? 'Checking payment status…' : 'Check payment status'}
                      </Button>
                    )}
                    <Button
                      component="a"
                      href={statusHref}
                      radius="xl"
                      variant="light"
                      color="green"
                      fullWidth
                      data-testid="pay-view-status"
                    >
                      View payment status
                    </Button>
                  </Stack>
                </Paper>
              ) : (
                <Alert color="red" title="Payment link not found or expired" />
              )
            ) : (
              <>
                <Paper
                  radius={24}
                  p="xl"
                  withBorder
                  style={{ borderColor: line, background: soft }}
                >
                  <Stack gap="md">
                    {link.type === 'order_payment' && link.order ? (
                      <>
                        <Group justify="space-between">
                          <Text c={muted}>Order</Text>
                          <Text fw={800}>{link.order.orderNumber}</Text>
                        </Group>
                        {link.order.items.map((item) => (
                          <Group key={item.id} justify="space-between">
                            <Text size="sm" c={muted}>
                              {item.freetextName ?? item.itemId ?? 'Item'} x{item.quantity}
                            </Text>
                            <Text size="sm" fw={700}>
                              {naira(item.unitPrice * item.quantity)}
                            </Text>
                          </Group>
                        ))}
                        <Box style={{ borderTop: `1px dashed ${line}`, marginTop: 4 }} />
                      </>
                    ) : link.type === 'receivable' && link.receivable ? (
                      <>
                        <Group justify="space-between">
                          <Text c={muted}>Receivable</Text>
                          <Text fw={800}>{link.receivable.receivableNumber}</Text>
                        </Group>
                        {link.receivable.customerName && (
                          <Group justify="space-between">
                            <Text size="sm" c={muted}>
                              Customer
                            </Text>
                            <Text size="sm" fw={700}>
                              {link.receivable.customerName}
                            </Text>
                          </Group>
                        )}
                        <Group justify="space-between">
                          <Text size="sm" c={muted}>
                            Original Amount
                          </Text>
                          <Text size="sm" fw={700}>
                            {naira(link.receivable.originalAmount)}
                          </Text>
                        </Group>
                        <Group justify="space-between">
                          <Text size="sm" c={muted}>
                            Outstanding
                          </Text>
                          <Text size="sm" fw={700} c={darkGreen}>
                            {naira(link.receivable.outstandingAmount)}
                          </Text>
                        </Group>
                        <Box style={{ borderTop: `1px dashed ${line}`, marginTop: 4 }} />
                      </>
                    ) : (
                      <Group justify="space-between">
                        <Group gap={8}>
                          <Wallet size={18} color={green} />
                          <Text fw={700}>Wallet Top-up</Text>
                        </Group>
                        <Text c={muted}>{link.note ?? 'Deposit to your wallet'}</Text>
                      </Group>
                    )}

                    <Group justify="space-between">
                      <Text fw={800} size="lg" className="damorex-heading">
                        Amount Due
                      </Text>
                      <Text fw={900} size="xl" c={darkGreen} className="damorex-heading">
                        {naira(link.amount)}
                      </Text>
                    </Group>
                  </Stack>
                </Paper>

                {showProviderChooser && (
                  <Paper radius={24} p="xl" withBorder style={{ borderColor: line }}>
                    <Stack gap="md">
                      <Text fw={900} size="lg" className="damorex-heading">
                        Choose payment method
                      </Text>
                      <Radio.Group value={providerId} onChange={setProviderId}>
                        <Stack gap="xs">
                          {providers.map((p) => (
                            <Paper
                              key={p.id}
                              radius={16}
                              withBorder
                              p="sm"
                              style={{
                                borderColor: providerId === p.id ? green : line,
                                background: providerId === p.id ? soft : '#FFFFFF',
                                cursor: 'pointer',
                              }}
                              onClick={() => setProviderId(p.id)}
                            >
                              <Radio
                                value={p.id}
                                label={`${p.name} (${p.production ? 'Live' : 'Test'})`}
                              />
                            </Paper>
                          ))}
                        </Stack>
                      </Radio.Group>

                      {error && (
                        <Alert color="red" title="Payment error">
                          {error}
                        </Alert>
                      )}

                      <Button
                        size="lg"
                        radius="xl"
                        loading={starting}
                        disabled={!providerId || !paid}
                        onClick={startPayment}
                        fullWidth
                        style={{ backgroundColor: green }}
                        data-testid="pay-now"
                      >
                        {paid ? 'Pay Now' : 'Start Payment'}
                      </Button>
                    </Stack>
                  </Paper>
                )}

                {confirmed ? (
                  <Paper
                    radius={24}
                    p="xl"
                    withBorder
                    style={{ borderColor: green, background: soft }}
                  >
                    <Stack align="center" gap="sm">
                      <CheckCircle2 size={36} color={green} />
                      <Text fw={900} size="lg" c={darkGreen} className="damorex-heading">
                        Payment successful
                      </Text>
                      <Text size="sm" c={muted}>
                        {link.type === 'order_payment'
                          ? 'Your order has been confirmed.'
                          : link.type === 'receivable'
                            ? 'Your receivable has been settled.'
                            : 'Your wallet has been credited.'}
                      </Text>
                    </Stack>
                  </Paper>
                ) : inProgress ? (
                  <Paper radius={24} p="xl" withBorder style={{ borderColor: line }}>
                    <Stack gap="md" align="center">
                      <Text fw={900} size="lg" className="damorex-heading">
                        Payment in progress
                      </Text>
                      <Stack gap={6} w="100%">
                        <Group justify="space-between">
                          <Text size="sm" c={muted}>
                            Amount
                          </Text>
                          <Text size="sm" fw={700}>
                            {naira(payment?.amount ?? link.amount)}
                          </Text>
                        </Group>
                        <Group justify="space-between">
                          <Text size="sm" c={muted}>
                            Provider
                          </Text>
                          <Text size="sm" fw={700}>
                            {providerName || '—'}
                          </Text>
                        </Group>
                        <Group justify="space-between">
                          <Text size="sm" c={muted}>
                            Reference
                          </Text>
                          <Text size="sm" fw={700}>
                            {reference}
                          </Text>
                        </Group>
                        <Group justify="space-between">
                          <Text size="sm" c={muted}>
                            Status
                          </Text>
                          <Text size="sm" fw={700} tt="capitalize">
                            {paymentStatus}
                          </Text>
                        </Group>
                      </Stack>
                      <Button
                        variant="light"
                        radius="xl"
                        leftSection={checking ? undefined : <RefreshCw size={16} />}
                        loading={checking}
                        onClick={handleCheck}
                        fullWidth
                        data-testid="pay-check-status"
                      >
                        {checking ? 'Checking payment status…' : 'Check payment status'}
                      </Button>
                      {checking && (
                        <Group gap={6} justify="center">
                          <Loader size={14} />
                          <Text size="xs" c={muted}>
                            Contacting the payment provider…
                          </Text>
                        </Group>
                      )}
                      <Button
                        variant="subtle"
                        size="xs"
                        c={muted}
                        data-testid="pay-retry"
                        onClick={() => setConfirmRetry(true)}
                      >
                        Use a different payment method
                      </Button>
                    </Stack>
                  </Paper>
                ) : null}

                {attempts.length > 0 && (
                  <Paper
                    radius={24}
                    p="xl"
                    withBorder
                    style={{ borderColor: line }}
                    data-testid="pay-attempts"
                  >
                    <Stack gap="md">
                      <Stack gap={2}>
                        <Text fw={900} size="lg" className="damorex-heading">
                          Payment attempts
                        </Text>
                        <Text size="xs" c={muted}>
                          Provider payments already generated for this link. Check their status
                          before starting another one.
                        </Text>
                      </Stack>
                      <Stack gap="sm">
                        {attempts.map((attempt) => (
                          <Group
                            key={attempt.reference}
                            justify="space-between"
                            wrap="nowrap"
                            gap="sm"
                          >
                            <Stack gap={0} style={{ minWidth: 0 }}>
                              <Text size="sm" fw={700} tt="capitalize">
                                {attempt.providerType}
                              </Text>
                              <Text size="xs" c={muted} truncate>
                                {attempt.reference}
                              </Text>
                              <Text size="xs" c={muted}>
                                {new Date(attempt.createdAt).toLocaleString()}
                              </Text>
                            </Stack>
                            <Group gap="sm" wrap="nowrap">
                              <Text size="sm" fw={700}>
                                {naira(attempt.amount)}
                              </Text>
                              <Badge
                                color={ATTEMPT_COLORS[attempt.status] ?? 'gray'}
                                variant="light"
                                tt="capitalize"
                              >
                                {attempt.status}
                              </Badge>
                            </Group>
                          </Group>
                        ))}
                      </Stack>
                    </Stack>
                  </Paper>
                )}
              </>
            )}
          </Stack>
        </Container>
      </Box>

      <Modal
        opened={confirmRetry}
        onClose={() => setConfirmRetry(false)}
        title="Retry payment?"
        centered
        data-testid="pay-retry-modal"
      >
        <Stack>
          <Text size="sm">
            Are you sure you want to retry your payment? A new payment will be created and you can
            choose a provider again.
          </Text>
          <Group justify="flex-end">
            <Button
              variant="light"
              onClick={() => setConfirmRetry(false)}
              data-testid="pay-retry-cancel"
            >
              Cancel
            </Button>
            <Button
              color="green"
              data-testid="pay-retry-confirm"
              onClick={() => {
                clearPaySession(token);
                setSession(null);
                setLiveStatus(null);
                setPayment(null);
                setForceChoose(true);
                setConfirmRetry(false);
              }}
            >
              Yes, retry payment
            </Button>
          </Group>
        </Stack>
      </Modal>
    </WebsiteLayout>
  );
}

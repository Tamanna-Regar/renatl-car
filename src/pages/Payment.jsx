import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements
} from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import API_BASE_URL from '../config/api';

const API_URL = API_BASE_URL;

const STRIPE_PUBLISHABLE_KEY = (
  import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || ''
).trim();

const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

// PAYMENT FORM

function CheckoutForm({ booking, payableAmount, walletDiscount }) {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handlePayment = async (e) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const { error, paymentIntent } =
        await stripe.confirmPayment({
          elements,
          redirect: 'if_required'
        });

      if (error) {
        console.error('Stripe Payment Error:', error);
        setMessage(
          error.message ||
            'Payment failed. Please try again.'
        );
        setLoading(false);
        return;
      }

      if (
        paymentIntent &&
        paymentIntent.status === 'succeeded'
      ) {
        const paidAt = new Date().toISOString();

        const paidBooking = {
          ...booking,
          totalAmount: payableAmount,
          walletPointsUsed: walletDiscount,
          walletDiscount,
          paymentStatus: 'Paid',
          bookingStatus: 'Payment Received',
          status: 'Payment Received',
          paymentId: paymentIntent.id,
          paidAt: paidAt
        };

        const currentBookingId = booking?.bookingId || booking?._id;

        if (!currentBookingId) {
          throw new Error(
            'Booking ID is missing. Cannot update booking.'
          );
        }

        const token = localStorage.getItem('accessToken') || '';
        const dbResponse = await fetch(
          `${API_URL}/api/bookings/${currentBookingId}/payment`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({
              payment_status: 'Paid',
              booking_status: 'Payment Received',
              payment_id: paymentIntent.id,
              paid_at: paidAt,
              wallet_points_used: walletDiscount
            })
          }
        );

        const dbData = await dbResponse
          .json()
          .catch(() => ({}));

        if (!dbResponse.ok) {
          if (dbResponse.status === 401) {
            try {
              sessionStorage.setItem('pendingPaymentBooking', JSON.stringify(booking));
            } catch (_) {}
            localStorage.removeItem('accessToken');
            localStorage.removeItem('isLoggedIn');
            localStorage.removeItem('role');
            localStorage.removeItem('user');
            window.dispatchEvent(new Event('storage'));
            throw new Error('Your session expired. Please sign in again.');
          }
          throw new Error(
            dbData.detail ||
              'MongoDB booking update failed.'
          );
        }

        try {
          sessionStorage.removeItem('pendingPaymentBooking');
        } catch (_) {}

        const pointsEarned = Number(dbData.points_earned || 0);

        const allBookings = JSON.parse(
          localStorage.getItem('allBookings') || '[]'
        );

        const updatedAllBookings = allBookings.map((b) =>
          String(b.bookingId || b._id) ===
          String(currentBookingId)
            ? paidBooking
            : b
        );

        localStorage.setItem(
          'allBookings',
          JSON.stringify(updatedAllBookings)
        );

        const userEmail = booking?.userEmail
          ?.trim()
          .toLowerCase();

        if (userEmail) {
          const userKey = `userBookings_${userEmail}`;
          const userBookings = JSON.parse(
            localStorage.getItem(userKey) || '[]'
          );

          const updatedUserBookings =
            userBookings.map((b) =>
              String(b.bookingId || b._id) ===
              String(currentBookingId)
                ? paidBooking
                : b
            );

          localStorage.setItem(
            userKey,
            JSON.stringify(updatedUserBookings)
          );
        }

        const normalUserBookings = JSON.parse(
          localStorage.getItem('userBookings') || '[]'
        );

        const updatedNormalUserBookings =
          normalUserBookings.map((b) =>
            String(b.bookingId || b._id) ===
            String(currentBookingId)
              ? paidBooking
              : b
          );

        localStorage.setItem(
          'userBookings',
          JSON.stringify(updatedNormalUserBookings)
        );

        window.dispatchEvent(
          new Event('bookingsUpdated')
        );

        window.dispatchEvent(
          new Event('paymentUpdated')
        );

        try {
          await fetch(`${API_URL}/api/notifications/send`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              booking_id: currentBookingId,
              user_email: booking?.userEmail || '',
              type: 'payment_success',
              title: 'Payment Successful',
              message: `Payment of Rs ${payableAmount} received successfully for your booking.`,
              channel: 'email'
            })
          });
        } catch (notificationError) {
          console.error('Notification send failed:', notificationError);
        }

        alert(
          'Payment Successful!\n\n' +
            `Amount Paid: Rs ${payableAmount}\n` +
            (walletDiscount > 0 ? `Wallet Discount: -Rs ${walletDiscount}\n` : '') +
            (pointsEarned > 0 ? `Wallet Reward: +${pointsEarned} Points Earned!\n` : '') +
            `Booking ID: ${currentBookingId}\n\n` +
            'Your booking will be confirmed by our admin shortly.'
        );

        navigate('/my-bookings');
      } else {
        setMessage(
          'Payment is not completed yet.'
        );
      }
    } catch (error) {
      console.error('Payment Error:', error);
      setMessage(
        error?.message ||
          'Something went wrong while processing payment.'
      );
    }

    setLoading(false);
  };

  return (
    <form
      onSubmit={handlePayment}
      style={{
        marginTop: '20px'
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: '10px',
          padding: '18px',
          color: '#111'
        }}
      >
        <PaymentElement />
      </div>

      {message && (
        <div
          style={{
            marginTop: '15px',
            padding: '12px',
            borderRadius: '8px',
            background: '#3b1b20',
            color: '#ff9aa5',
            fontSize: '14px'
          }}
        >
          {message}
        </div>
      )}

      <button
        type="submit"
        disabled={!stripe || !elements || loading}
        style={{
          width: '100%',
          marginTop: '18px',
          padding: '14px',
          border: 'none',
          borderRadius: '8px',
          background: loading ? '#666' : '#ff8500',
          color: '#fff',
          fontSize: '16px',
          fontWeight: 'bold',
          cursor: loading
            ? 'not-allowed'
            : 'pointer'
        }}
      >
        {loading
          ? 'Processing Payment...'
          : `Pay Rs ${payableAmount}`}
      </button>
    </form>
  );
}

// PAYMENT PAGE

export default function Payment() {
  const location = useLocation();
  const navigate = useNavigate();

  const booking = useMemo(() => {
    if (location.state?.booking) {
      try {
        sessionStorage.setItem('pendingPaymentBooking', JSON.stringify(location.state.booking));
      } catch (_) {}
      return location.state.booking;
    }
    try {
      const saved = sessionStorage.getItem('pendingPaymentBooking');
      return saved ? JSON.parse(saved) : null;
    } catch (_) {
      return null;
    }
  }, [location.state]);

  const [clientSecret, setClientSecret] =
    useState('');
  const [loading, setLoading] =
    useState(true);
  const [error, setError] =
    useState('');
  const [walletPoints, setWalletPoints] = useState(0);
  const [useWallet, setUseWallet] = useState(false);

  const redirectToLoginForPayment = useCallback(() => {
    if (booking) {
      try {
        sessionStorage.setItem('pendingPaymentBooking', JSON.stringify(booking));
      } catch (_) {}
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('storage'));
    navigate('/login', {
      replace: true,
      state: {
        from: '/payment',
        authMessage: 'Please sign in to complete your payment.',
      },
    });
  }, [booking, navigate]);

  const originalAmount = Number(booking?.totalAmount || 0);
  const maxRedeemable = Math.min(
    walletPoints,
    Math.max(0, Math.floor(originalAmount) - 1)
  );
  const walletDiscount = useWallet ? maxRedeemable : 0;
  const payableAmount =
    originalAmount > 0 ? Math.max(1, originalAmount - walletDiscount) : 0;

  useEffect(() => {
    const email = (
      booking?.userEmail ||
      JSON.parse(localStorage.getItem('user') || '{}')?.email ||
      ''
    )
      .trim()
      .toLowerCase();
    const token = localStorage.getItem('accessToken') || '';
    if (!email || !token) return;

    const controller = new AbortController();
    fetch(`${API_URL}/api/users/${encodeURIComponent(email)}/wallet`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((res) => {
        if (res.status === 401) {
          redirectToLoginForPayment();
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (data?.success) {
          setWalletPoints(Number(data.points || 0));
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [booking, redirectToLoginForPayment]);

  useEffect(() => {
    if (!booking) {
      setLoading(false);
      return;
    }

    const token = localStorage.getItem('accessToken') || '';
    if (!token) {
      redirectToLoginForPayment();
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const createPayment = async () => {
      try {
        const currentBookingId = booking?.bookingId || booking?._id;

        if (!currentBookingId) {
          throw new Error(
            'Booking ID is missing.'
          );
        }

        if (
          !booking?.totalAmount ||
          Number(booking.totalAmount) <= 0
        ) {
          throw new Error(
            'Invalid booking amount.'
          );
        }

        const response = await fetch(
          `${API_URL}/api/create-payment-intent`,
          {
            method: 'POST',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              booking_id: currentBookingId,
              amount: payableAmount,
              security_deposit: Number(booking.securityDeposit || booking.security_deposit || 0),
              currency: 'inr',
              email: booking.userEmail || '',
              wallet_points_used: walletDiscount
            })
          }
        );

        if (response.status === 401) {
          if (!cancelled) {
            redirectToLoginForPayment();
          }
          return;
        }

        if (!response.ok) {
          const errorData =
            await response
              .json()
              .catch(() => ({}));

          throw new Error(
            errorData.detail ||
              `Payment server error: ${response.status}`
          );
        }

        const data = await response.json();

        if (!data.client_secret) {
          throw new Error(
            'Stripe client secret not received.'
          );
        }

        if (!cancelled) {
          setClientSecret(
            data.client_secret
          );
        }
      } catch (err) {
        if (err?.name === 'AbortError' || cancelled) return;
        console.error(
          'Payment setup error FULL:',
          err
        );
        setError(
          err?.message ||
            'Payment setup failed.'
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    createPayment();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [booking, payableAmount, walletDiscount, redirectToLoginForPayment]);

  if (!booking) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#000',
          color: '#fff',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          flexDirection: 'column'
        }}
      >
        <h2>No booking found</h2>
        <button
          onClick={() =>
            navigate('/my-bookings')
          }
          style={{
            marginTop: '15px',
            padding: '10px 20px',
            background: '#ff8500',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer'
          }}
        >
          Go Back
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#000',
          color: '#fff',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center'
        }}
      >
        <h2>Preparing Payment...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#000',
          color: '#fff',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          flexDirection: 'column',
          padding: '20px',
          boxSizing: 'border-box'
        }}
      >
        <h2>Payment Error</h2>
        <p
          style={{
            color: '#ff8b8b',
            textAlign: 'center'
          }}
        >
          {error}
        </p>
        <button
          onClick={() =>
            navigate(-1)
          }
          style={{
            padding: '11px 20px',
            background: '#ff8500',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer'
          }}
        >
          ← Go Back
        </button>
      </div>
    );
  }

  const options = {
    clientSecret,
    appearance: {
      theme: 'stripe',
      variables: {
        colorPrimary: '#ff8500',
        borderRadius: '8px'
      }
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#000',
        color: '#fff',
        padding: '30px 20px',
        boxSizing: 'border-box',
        textAlign: 'left'
      }}
    >
      <div
        style={{
          maxWidth: '1000px',
          margin: '0 auto'
        }}
      >
        <button
          onClick={() =>
            navigate(-1)
          }
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '50%',
            border: 'none',
            background: '#17202b',
            color: '#ff8500',
            fontSize: '22px',
            cursor: 'pointer',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          ←
        </button>

        <div
          className="payment-grid"
          style={{
            display: 'grid',
            gridTemplateColumns:
              '1fr 1fr',
            gap: '30px',
            alignItems: 'start'
          }}
        >
          <div>
            <div
              style={{
                background: '#111a23',
                border:
                  '1px solid #263342',
                borderRadius: '14px',
                padding: '25px'
              }}
            >
              <div
                style={{
                  color: '#8993a1',
                  fontSize: '13px',
                  marginBottom: '8px'
                }}
              >
                Your Booking
              </div>

              <h1
                style={{
                  margin: '0 0 12px',
                  color: '#ff8500',
                  fontSize: '1.85rem',
                  lineHeight: 1.2,
                  letterSpacing: 'normal'
                }}
              >
                {booking.vehicleName}
              </h1>

              <div
                style={{
                  fontSize: '28px',
                  fontWeight: 'bold',
                  color: '#20d77a',
                  marginBottom: '16px'
                }}
              >
                Rs {payableAmount}
                {walletDiscount > 0 && (
                  <span style={{ fontSize: '14px', color: '#8993a1', textDecoration: 'line-through', marginLeft: '10px', fontWeight: 'normal' }}>
                    Rs {originalAmount}
                  </span>
                )}
              </div>

              {maxRedeemable > 0 && (
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    background: '#172330',
                    border: '1px solid #2c3e50',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    marginBottom: '16px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    color: '#e2e8f0'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={(e) => setUseWallet(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#20d77a' }}
                  />
                  <span>
                    Use Wallet Points (<strong>{maxRedeemable} pts</strong> = <strong>-Rs {maxRedeemable}</strong> discount)
                  </span>
                </label>
              )}

              <div
                style={{
                  borderTop:
                    '1px solid #303b49',
                  paddingTop: '15px',
                  display: 'grid',
                  gap: '8px',
                  fontSize: '14px',
                  color: '#cbd5e1'
                }}
              >
                <p>
                  <strong style={{ color: '#fff' }}>Pickup:</strong>{' '}
                  {booking.startDate}
                </p>
                <p>
                  <strong style={{ color: '#fff' }}>Return:</strong>{' '}
                  {booking.endDate}
                </p>
                <p>
                  <strong style={{ color: '#fff' }}>Days:</strong>{' '}
                  {booking.totalDays}
                </p>
                <p>
                  <strong style={{ color: '#fff' }}>Pickup Location:</strong>{' '}
                  {booking.pickupLocation}
                </p>
                <p>
                  <strong style={{ color: '#fff' }}>Customer:</strong>{' '}
                  {booking.userName}
                </p>
                <p>
                  <strong style={{ color: '#fff' }}>Email:</strong>{' '}
                  {booking.userEmail}
                </p>
              </div>
            </div>
          </div>

          <div
            style={{
              background: '#111a23',
              border:
                '1px solid #263342',
              borderRadius: '14px',
              padding: '25px'
            }}
          >
            <h2
              style={{
                marginTop: 0,
                color: '#fff'
              }}
            >
              Complete{' '}
              <span
                style={{
                  color: '#ff8500'
                }}
              >
                Payment
              </span>
            </h2>

            <p
              style={{
                color: '#8993a1',
                fontSize: '14px',
                marginBottom: '16px'
              }}
            >
              Pay securely to confirm
              your booking.
            </p>

            {clientSecret && clientSecret.startsWith('pi_mock_secret_') && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  background: 'rgba(234, 179, 8, 0.14)',
                  border: '1px solid rgba(234, 179, 8, 0.35)',
                  color: '#fde68a',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  marginBottom: '14px'
                }}
              >
                To load the Stripe card form, add your <strong>STRIPE_SECRET_KEY=sk_test_...</strong> in <strong>server/.env</strong> and restart the backend server.
              </div>
            )}

            {clientSecret && !clientSecret.startsWith('pi_mock_secret_') && !stripePromise && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  background: 'rgba(234, 179, 8, 0.14)',
                  border: '1px solid rgba(234, 179, 8, 0.35)',
                  color: '#fde68a',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  marginBottom: '14px'
                }}
              >
                Add <strong>VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...</strong> to your root <strong>.env</strong> file and restart the frontend dev server to load Stripe Elements.
              </div>
            )}

            {clientSecret && !clientSecret.startsWith('pi_mock_secret_') && stripePromise && (
              <Elements
                stripe={stripePromise}
                options={options}
              >
                <CheckoutForm
                  booking={booking}
                  payableAmount={payableAmount}
                  walletDiscount={walletDiscount}
                />
              </Elements>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
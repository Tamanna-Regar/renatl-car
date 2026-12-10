import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import API_BASE_URL from '../config/api';

export default function Register() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    licenseNo: '',
    password: '',
    confirmPassword: '',
  });

  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpStatus, setOtpStatus] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (name === 'email') {
      setOtp('');
      setOtpSent(false);
      setOtpVerified(false);
      setOtpStatus('');
      setDevOtpPreview('');
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setOtpStatus('');
    const cleanEmail = formData.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address before requesting OTP.');
      return;
    }

    setOtpLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          name: formData.name.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || 'Unable to send OTP.');
      }
      setOtpSent(true);
      setOtpVerified(false);
      setResendSeconds(30);
      setDevOtpPreview(data.dev_otp ? String(data.dev_otp) : '');
      setOtpStatus(data.message || `OTP sent to ${cleanEmail}.`);
    } catch (err) {
      setError(err.message || 'Failed to send OTP.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }

    setOtpLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: cleanOtp }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || 'Invalid OTP code.');
      }
      setOtpVerified(true);
      setDevOtpPreview('');
      setOtpStatus('Email verified successfully!');
    } catch (err) {
      setError(err.message || 'OTP verification failed.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError('');

    if (!otpVerified) {
      setError('Please verify your email address with the OTP code before registering.');
      return;
    }

    // Password check
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match!');
      return;
    }

    setLoading(true);

    try {
       // REGISTER USER IN MONGODB

      const response = await fetch(
        `${API_BASE_URL}/api/register`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: formData.name.trim(),
            email: formData.email.trim().toLowerCase(),
            phone: formData.phone.trim(),
            licenseNo: formData.licenseNo.trim(),
            password: formData.password,
            otp: otp.trim(),
          }),
        }
      );

      const data = await response.json();

      console.log('REGISTER RESPONSE:', data);

      if (!response.ok) {
        throw new Error(
          data.detail || 'Registration failed'
        );
      }
      
      // REGISTRATION SUCCESS

      alert('Registration successful! Please login.');

      setLoading(false);

      // Clear form
      setFormData({
        name: '',
        email: '',
        phone: '',
        licenseNo: '',
        password: '',
        confirmPassword: '',
      });

      // Go to login (preserving any return path)
      navigate('/login', { state: location.state });

    } catch (error) {
      console.error(
        'REGISTER ERROR:',
        error
      );

      setLoading(false);

      setError(
        error.message ||
          'Unable to register. Please try again.'
      );
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: '#f0f2f5',
        padding: '20px',
      }}
    >
      <div
        style={{
          background: '#fff',
          padding: '30px',
          borderRadius: '10px',
          boxShadow:
            '0 4px 12px rgba(0,0,0,0.1)',
          width: '100%',
          maxWidth: '410px',
          boxSizing: 'border-box',
          textAlign: 'left',
        }}
      >
        <h2
          style={{
            textAlign: 'center',
            marginBottom: '20px',
            color: '#111827',
          }}
        >
          Create Your Account
        </h2>

        {error && (
          <p
            style={{
              color: '#ef4444',
              fontSize: '0.85rem',
              textAlign: 'center',
              marginBottom: '15px',
            }}
          >
            {error}
          </p>
        )}

        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* Full Name */}
          <div>
            <label
              style={{
                fontSize: '0.8rem',
                fontWeight: 'bold',
                color: '#374151',
                display: 'block',
                marginBottom: '4px',
              }}
            >
              Full Name
            </label>

            <input
              type="text"
              name="name"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={handleChange}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border:
                  '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
              required
            />
          </div>

          {/* Email + OTP Verification */}
          <div>
            <label
              style={{
                fontSize: '0.8rem',
                fontWeight: 'bold',
                color: '#374151',
                display: 'block',
                marginBottom: '4px',
              }}
            >
              Email Address
            </label>

            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="email"
                name="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleChange}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '6px',
                  border: '1px solid #d1d5db',
                  boxSizing: 'border-box',
                }}
                required
              />
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={otpLoading || otpVerified || resendSeconds > 0}
                style={{
                  padding: '0 12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: otpVerified ? '#16a34a' : '#2563eb',
                  color: '#fff',
                  fontSize: '0.78rem',
                  fontWeight: 'bold',
                  whiteSpace: 'nowrap',
                  cursor: otpLoading || otpVerified || resendSeconds > 0 ? 'not-allowed' : 'pointer',
                  opacity: otpLoading || resendSeconds > 0 ? 0.7 : 1,
                }}
              >
                {otpVerified
                  ? 'Verified'
                  : resendSeconds > 0
                  ? `Resend (${resendSeconds}s)`
                  : otpSent
                  ? 'Resend OTP'
                  : 'Send OTP'}
              </button>
            </div>

            {otpSent && !otpVerified && (
              <div style={{ marginTop: '8px', display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit OTP"
                  style={{
                    flex: 1,
                    padding: '9px 10px',
                    borderRadius: '6px',
                    border: '1px solid #93c5fd',
                    boxSizing: 'border-box',
                  }}
                />
                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={otpLoading}
                  style={{
                    padding: '0 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: '#0f766e',
                    color: '#fff',
                    fontSize: '0.78rem',
                    fontWeight: 'bold',
                    cursor: otpLoading ? 'not-allowed' : 'pointer',
                  }}
                >
                  Verify OTP
                </button>
              </div>
            )}

            {devOtpPreview && !otpVerified && (
              <div
                style={{
                  marginTop: '8px',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#1e40af',
                  fontSize: '0.8rem',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span>Test OTP (Local Dev): <strong>{devOtpPreview}</strong></span>
                <button
                  type="button"
                  onClick={() => {
                    setOtp(devOtpPreview);
                    setError('');
                  }}
                  style={{
                    border: 'none',
                    background: '#2563eb',
                    color: '#fff',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  Fill OTP
                </button>
              </div>
            )}

            {otpStatus && (
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: '0.78rem',
                  color: otpVerified ? '#15803d' : '#1d4ed8',
                  fontWeight: '600',
                }}
              >
                {otpStatus}
              </p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label
              style={{
                fontSize: '0.8rem',
                fontWeight: 'bold',
                color: '#374151',
                display: 'block',
                marginBottom: '4px',
              }}
            >
              Phone Number
            </label>

            <input
              type="tel"
              name="phone"
              placeholder="Enter your phone number"
              value={formData.phone}
              onChange={handleChange}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border:
                  '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
              required
            />
          </div>

          {/* Driving License */}
          <div>
            <label
              style={{
                fontSize: '0.8rem',
                fontWeight: 'bold',
                color: '#374151',
                display: 'block',
                marginBottom: '4px',
              }}
            >
              Driving License Number
            </label>

            <input
              type="text"
              name="licenseNo"
              placeholder="Enter your driving license number"
              value={formData.licenseNo}
              onChange={handleChange}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border:
                  '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
              required
            />
          </div>

          {/* Password */}
          <div>
            <label
              style={{
                fontSize: '0.8rem',
                fontWeight: 'bold',
                color: '#374151',
                display: 'block',
                marginBottom: '4px',
              }}
            >
              Password
            </label>

            <input
              type="password"
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border:
                  '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
              required
            />
          </div>

          {/* Confirm Password */}
          <div>
            <label
              style={{
                fontSize: '0.8rem',
                fontWeight: 'bold',
                color: '#374151',
                display: 'block',
                marginBottom: '4px',
              }}
            >
              Confirm Password
            </label>

            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm your password"
              value={formData.confirmPassword}
              onChange={handleChange}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border:
                  '1px solid #d1d5db',
                boxSizing: 'border-box',
              }}
              required
            />
          </div>

          {/* Register Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              background: '#10b981',
              color: '#fff',
              border: 'none',
              padding: '10px',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: loading
                ? 'not-allowed'
                : 'pointer',
              marginTop: '10px',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading
              ? 'Registering...'
              : 'Register'}
          </button>
        </form>

        <p
          style={{
            textAlign: 'center',
            fontSize: '0.85rem',
            marginTop: '15px',
            color: '#6b7280',
          }}
        >
          Already have an account?{' '}

          <Link
            to="/login"
            state={location.state}
            style={{
              color: '#2563eb',
              textDecoration: 'none',
              fontWeight: 'bold',
            }}
          >
            Login here
          </Link>
        </p>
      </div>
    </div>
  );
}
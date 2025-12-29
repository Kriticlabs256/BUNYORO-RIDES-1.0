import { Router, Request, Response } from 'express';
import pool from './db';
import {
  generateOtp,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  saveRefreshToken,
  invalidateRefreshToken,
  getRefreshTokenSession,
} from './auth';
import { AuthRequest, OtpVerifyRequest, RefreshTokenRequest } from './types';

const router = Router();

// Mock SMS service — in production use Twilio, AWS SNS, or Africa's Talking
const sendOtp = async (phoneNumber: string, otp: string) => {
  console.log(`[MOCK SMS] Sending OTP ${otp} to ${phoneNumber}`);
  // TODO: integrate real SMS service (Twilio, Africa's Talking, etc.)
};

/**
 * POST /auth/request-otp
 * Request OTP for phone number (auto-creates user if doesn't exist)
 */
router.post('/request-otp', async (req: Request, res: Response) => {
  try {
    const { phoneNumber, userType, name, email } = req.body as AuthRequest;

    if (!phoneNumber || !userType) {
      return res.status(400).json({ error: 'phoneNumber and userType required' });
    }

    if (!['rider', 'driver', 'admin'].includes(userType)) {
      return res.status(400).json({ error: 'Invalid userType' });
    }

    // Check if user exists, create if not
    let user = await pool.query('SELECT * FROM users WHERE phone_number = $1', [phoneNumber]);

    if (user.rows.length === 0) {
      // Create new user
      const result = await pool.query(
        'INSERT INTO users (phone_number, user_type, name, email, is_verified) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [phoneNumber, userType, name || null, email || null, false]
      );
      user = result;
    } else {
      // Update user type if provided (allow switching user type)
      if (userType !== user.rows[0].user_type) {
        await pool.query('UPDATE users SET user_type = $1 WHERE phone_number = $2', [userType, phoneNumber]);
      }
    }

    // Generate and save OTP (expires in 10 minutes)
    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await pool.query(
      'INSERT INTO otps (phone_number, otp_code, expires_at) VALUES ($1, $2, $3)',
      [phoneNumber, otp, expiresAt]
    );

    // Send OTP via SMS
    await sendOtp(phoneNumber, otp);

    res.json({
      message: 'OTP sent successfully',
      phoneNumber,
      // In development only — remove in production
      otp: process.env.NODE_ENV === 'development' ? otp : undefined,
    });
  } catch (err) {
    console.error('Error in request-otp:', err);
    res.status(500).json({ error: 'Failed to request OTP' });
  }
});

/**
 * POST /auth/verify-otp
 * Verify OTP and issue tokens
 */
router.post('/verify-otp', async (req: Request, res: Response) => {
  try {
    const { phoneNumber, otp } = req.body as OtpVerifyRequest;

    if (!phoneNumber || !otp) {
      return res.status(400).json({ error: 'phoneNumber and otp required' });
    }

    // Find valid OTP
    const otpResult = await pool.query(
      'SELECT * FROM otps WHERE phone_number = $1 AND otp_code = $2 AND expires_at > NOW() AND is_used = false ORDER BY created_at DESC LIMIT 1',
      [phoneNumber, otp]
    );

    if (otpResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid or expired OTP' });
    }

    // Mark OTP as used
    await pool.query('UPDATE otps SET is_used = true WHERE id = $1', [otpResult.rows[0].id]);

    // Get or create user
    let userResult = await pool.query('SELECT * FROM users WHERE phone_number = $1', [phoneNumber]);

    if (userResult.rows.length === 0) {
      userResult = await pool.query(
        'INSERT INTO users (phone_number, user_type, is_verified) VALUES ($1, $2, $3) RETURNING *',
        [phoneNumber, 'rider', true]
      );
    } else {
      // Mark user as verified
      await pool.query('UPDATE users SET is_verified = true WHERE phone_number = $1', [phoneNumber]);
      userResult = await pool.query('SELECT * FROM users WHERE phone_number = $1', [phoneNumber]);
    }

    const user = userResult.rows[0];

    // Generate tokens
    const accessToken = generateAccessToken({
      userId: user.id,
      phoneNumber: user.phone_number,
      userType: user.user_type,
    });

    const refreshToken = generateRefreshToken(user.id);
    await saveRefreshToken(user.id, refreshToken);

    res.json({
      message: 'OTP verified successfully',
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        phoneNumber: user.phone_number,
        userType: user.user_type,
        name: user.name,
        email: user.email,
        isVerified: user.is_verified,
      },
    });
  } catch (err) {
    console.error('Error in verify-otp:', err);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

/**
 * POST /auth/refresh-token
 * Refresh access token using refresh token
 */
router.post('/refresh-token', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body as RefreshTokenRequest;

    if (!refreshToken) {
      return res.status(400).json({ error: 'refreshToken required' });
    }

    // Verify refresh token
    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid or expired refresh token' });
    }

    // Check session exists and is not expired
    const session = await getRefreshTokenSession(refreshToken);
    if (!session) {
      return res.status(401).json({ error: 'Session not found or expired' });
    }

    // Get user
    const userResult = await pool.query('SELECT * FROM users WHERE id = $1', [payload.userId]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Generate new access token
    const newAccessToken = generateAccessToken({
      userId: user.id,
      phoneNumber: user.phone_number,
      userType: user.user_type,
    });

    res.json({
      accessToken: newAccessToken,
      refreshToken, // Refresh token remains the same
    });
  } catch (err) {
    console.error('Error in refresh-token:', err);
    res.status(500).json({ error: 'Failed to refresh token' });
  }
});

/**
 * POST /auth/logout
 * Invalidate refresh token
 */
router.post('/logout', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body as RefreshTokenRequest;

    if (!refreshToken) {
      return res.status(400).json({ error: 'refreshToken required' });
    }

    await invalidateRefreshToken(refreshToken);

    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    console.error('Error in logout:', err);
    res.status(500).json({ error: 'Failed to logout' });
  }
});

export default router;

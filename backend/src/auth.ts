import jwt from 'jsonwebtoken';
import pool from './db';
import { TokenPayload } from './types';

const JWT_SECRET = process.env.JWT_SECRET || 'bunyoro-secret-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'bunyoro-refresh-secret-change-in-production';

export const generateOtp = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const generateAccessToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
};

export const generateRefreshToken = (userId: number): string => {
  return jwt.sign({ userId }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
};

export const verifyAccessToken = (token: string): TokenPayload | null => {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (err) {
    return null;
  }
};

export const verifyRefreshToken = (token: string): { userId: number } | null => {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET) as { userId: number };
  } catch (err) {
    return null;
  }
};

export const saveRefreshToken = async (userId: number, refreshToken: string) => {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await pool.query(
    'INSERT INTO sessions (user_id, refresh_token, expires_at) VALUES ($1, $2, $3)',
    [userId, refreshToken, expiresAt]
  );
};

export const invalidateRefreshToken = async (refreshToken: string) => {
  await pool.query('DELETE FROM sessions WHERE refresh_token = $1', [refreshToken]);
};

export const getRefreshTokenSession = async (refreshToken: string) => {
  const result = await pool.query(
    'SELECT * FROM sessions WHERE refresh_token = $1 AND expires_at > NOW()',
    [refreshToken]
  );
  return result.rows[0];
};

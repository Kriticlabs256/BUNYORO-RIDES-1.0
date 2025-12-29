import request from 'supertest';
import { createApp } from '../../index';
import pool from '../../db';

describe('Auth Routes', () => {
  beforeAll(async () => {
    // Initialize database for tests
    const client = await pool.connect();
    try {
      await client.query('DELETE FROM otps');
      await client.query('DELETE FROM sessions');
      await client.query('DELETE FROM users');
    } finally {
      client.release();
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('POST /auth/request-otp', () => {
    it('should request OTP for new phone number', async () => {
      const res = await request(createApp())
        .post('/auth/request-otp')
        .send({
          phoneNumber: '+256701234567',
          userType: 'rider',
          name: 'John Doe',
        });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'OTP sent successfully');
      expect(res.body).toHaveProperty('phoneNumber', '+256701234567');
    });

    it('should reject missing phoneNumber', async () => {
      const res = await request(createApp()).post('/auth/request-otp').send({
        userType: 'rider',
      });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('should reject invalid userType', async () => {
      const res = await request(createApp()).post('/auth/request-otp').send({
        phoneNumber: '+256701234567',
        userType: 'invalid',
      });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'Invalid userType');
    });
  });

  describe('POST /auth/verify-otp', () => {
    it('should verify OTP and return tokens', async () => {
      // Request OTP
      const requestRes = await request(createApp()).post('/auth/request-otp').send({
        phoneNumber: '+256701234568',
        userType: 'driver',
      });

      const otp = requestRes.body.otp; // In dev mode, OTP is returned

      // Verify OTP
      const verifyRes = await request(createApp()).post('/auth/verify-otp').send({
        phoneNumber: '+256701234568',
        otp,
      });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body).toHaveProperty('accessToken');
      expect(verifyRes.body).toHaveProperty('refreshToken');
      expect(verifyRes.body.user).toHaveProperty('phoneNumber', '+256701234568');
    });

    it('should reject invalid OTP', async () => {
      const res = await request(createApp()).post('/auth/verify-otp').send({
        phoneNumber: '+256701234567',
        otp: '000000',
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Invalid or expired OTP');
    });
  });

  describe('POST /auth/refresh-token', () => {
    it('should refresh access token', async () => {
      // Request and verify OTP to get tokens
      const requestRes = await request(createApp()).post('/auth/request-otp').send({
        phoneNumber: '+256701234569',
        userType: 'rider',
      });

      const otp = requestRes.body.otp;

      const verifyRes = await request(createApp()).post('/auth/verify-otp').send({
        phoneNumber: '+256701234569',
        otp,
      });

      const refreshToken = verifyRes.body.refreshToken;

      // Refresh access token
      const refreshRes = await request(createApp()).post('/auth/refresh-token').send({
        refreshToken,
      });

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body).toHaveProperty('accessToken');
    });

    it('should reject invalid refresh token', async () => {
      const res = await request(createApp()).post('/auth/refresh-token').send({
        refreshToken: 'invalid_token',
      });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('should logout user', async () => {
      // Request and verify OTP
      const requestRes = await request(createApp()).post('/auth/request-otp').send({
        phoneNumber: '+256701234570',
        userType: 'rider',
      });

      const otp = requestRes.body.otp;

      const verifyRes = await request(createApp()).post('/auth/verify-otp').send({
        phoneNumber: '+256701234570',
        otp,
      });

      const refreshToken = verifyRes.body.refreshToken;

      // Logout
      const logoutRes = await request(createApp()).post('/auth/logout').send({
        refreshToken,
      });

      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body).toHaveProperty('message', 'Logged out successfully');
    });
  });
});

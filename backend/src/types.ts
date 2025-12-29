export interface User {
  id: number;
  phone_number: string;
  user_type: 'rider' | 'driver' | 'admin';
  name?: string;
  email?: string;
  is_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface OTP {
  id: number;
  phone_number: string;
  otp_code: string;
  expires_at: Date;
  is_used: boolean;
  created_at: Date;
}

export interface Session {
  id: number;
  user_id: number;
  refresh_token: string;
  expires_at: Date;
  created_at: Date;
}

export interface TokenPayload {
  userId: number;
  phoneNumber: string;
  userType: 'rider' | 'driver' | 'admin';
}

export interface AuthRequest {
  phoneNumber: string;
  userType: 'rider' | 'driver' | 'admin';
  name?: string;
  email?: string;
}

export interface OtpVerifyRequest {
  phoneNumber: string;
  otp: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

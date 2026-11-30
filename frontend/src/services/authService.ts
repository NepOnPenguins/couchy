import { apiRequest } from '../api/client';
import type { AuthResponse, LoginRequest, RegisterRequest } from '../api/types';

export const authService = {
  /** POST /api/v1/auth/login. Resolves to the JWT; a wrong username or password rejects with 401. */
  async login(request: LoginRequest): Promise<string> {
    const response = await apiRequest<AuthResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: request,
      auth: false,
    });
    return response.token;
  },

  /** POST /api/v1/auth/register. Resolves to the JWT; a taken username or email rejects with 409. */
  async register(request: RegisterRequest): Promise<string> {
    const response = await apiRequest<AuthResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: request,
      auth: false,
    });
    return response.token;
  },
};

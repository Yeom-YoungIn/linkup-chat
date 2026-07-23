export interface AuthUser {
  id: number;
  email: string;
  nickname: string;
}

export interface JwtPayload {
  sub: number;
  email: string;
  nickname: string;
}

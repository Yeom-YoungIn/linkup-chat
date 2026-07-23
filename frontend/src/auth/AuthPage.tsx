import { Eye, EyeOff, MessageCircle } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { toErrorMessage } from '../lib/format';
import { useAuth } from './AuthContext';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { login, signup, token } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSignup = mode === 'signup';

  if (token) return <Navigate to="/chat" replace />;

  const passwordId = `${mode}-password`;
  const passwordError = password.length > 0 && password.length < 8 ? '비밀번호는 8자 이상이어야 합니다.' : null;
  const nicknameError =
    isSignup && nickname.length > 0 && nickname.trim().length < 2
      ? '닉네임은 2자 이상이어야 합니다.'
      : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.includes('@')) {
      setError('올바른 이메일을 입력하세요.');
      return;
    }
    if (password.length < 8) {
      setError('비밀번호는 8자 이상이어야 합니다.');
      return;
    }
    if (isSignup && nickname.trim().length < 2) {
      setError('닉네임은 2자 이상이어야 합니다.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        await signup(email, password, nickname.trim());
      } else {
        await login(email, password);
      }
      void navigate('/chat', { replace: true });
    } catch (submitError) {
      setError(toErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-8">
      <section className="w-full max-w-[420px] rounded-xl border border-border bg-surface p-6">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-lg bg-primary-soft text-primary">
            <MessageCircle aria-hidden="true" size={24} />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-normal text-text-primary">LinkUp</h1>
            <p className="text-sm text-text-secondary">
              {isSignup ? '새 계정을 만들고 대화를 시작하세요.' : '계정으로 로그인하세요.'}
            </p>
          </div>
        </div>

        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <Input
            id={`${mode}-email`}
            label="이메일"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          {isSignup ? (
            <Input
              id={`${mode}-nickname`}
              label="닉네임"
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              minLength={2}
              maxLength={30}
              error={nicknameError}
              required
            />
          ) : null}
          <div>
            <div className="relative">
              <Input
                id={passwordId}
                label="비밀번호"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                error={passwordError}
                required
              />
              <button
                type="button"
                className="absolute bottom-2 right-2 grid size-9 place-items-center rounded-md text-text-secondary hover:bg-surface-secondary"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                title={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-error" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full" loading={submitting}>
            {isSignup ? '회원가입' : '로그인'}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-text-secondary">
          {isSignup ? '이미 계정이 있나요?' : '처음이신가요?'}{' '}
          <Link className="font-medium text-primary hover:text-primary-hover" to={isSignup ? '/login' : '/signup'}>
            {isSignup ? '로그인' : '회원가입'}
          </Link>
        </p>
      </section>
    </main>
  );
}

import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { SiteLogo } from '@/components/common/SiteLogo';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export default function LoginPage() {
  const { signIn, user, profile, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from;

  const destination = useMemo(() => {
    if (from && from !== '/login' && from !== '/register' && from !== '/forgot-password') return from;
    if (profile?.role === 'admin') return '/admin';
    if (profile?.account_type) return '/pro';
    return '/';
  }, [from, profile]);

  /* Redirect as soon as a session exists (already signed in, or just signed in). */
  useEffect(() => {
    if (loading || !user) return;
    if (profile) {
      navigate(destination, { replace: true });
      return;
    }
    const timer = window.setTimeout(() => navigate(destination, { replace: true }), 1600);
    return () => window.clearTimeout(timer);
  }, [loading, user, profile, destination, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const value = email.trim();
    if (!value) {
      setError('Veuillez saisir votre adresse e-mail.');
      return;
    }
    if (!EMAIL_RE.test(value)) {
      setError('Adresse e-mail invalide.');
      return;
    }
    if (!password) {
      setError('Veuillez saisir votre mot de passe.');
      return;
    }

    setSubmitting(true);
    const { error: signInError } = await signIn(value, password);

    if (signInError) {
      setSubmitting(false);
      setError(signInError.message);
      toast.error(signInError.message);
      return;
    }

    toast.success('Connexion réussie. Redirection en cours…');
  }

  return (
    <div className="relative flex min-h-screen min-h-[100svh] w-full flex-col items-center justify-center overflow-x-hidden bg-gradient-to-br from-slate-50 via-white to-emerald-50 px-3 py-3 sm:px-6 sm:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-sky-100/50 blur-3xl" />
        <span className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-emerald-100/60 blur-3xl" />
      </div>

      <div className="relative z-10 flex w-full max-w-[700px] flex-col items-center">
        <Link to="/" className="mb-4 inline-flex items-center justify-center sm:mb-7" aria-label="Retour à l’accueil Mozice">
          <SiteLogo size="login" />
        </Link>

        <main className="w-full rounded-2xl border border-white/80 bg-white/95 px-4 py-4 shadow-[0_20px_48px_-30px_rgba(15,23,42,0.24)] backdrop-blur sm:rounded-3xl sm:px-8 sm:py-7">
          <div className="mx-auto flex w-full max-w-xl flex-col">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-slate-100/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-600 sm:text-xs">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary" />
              Espace professionnel
            </div>

            <h1 className="mt-3 text-center font-heading text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl md:text-3xl">
              Connexion
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-center text-sm leading-relaxed text-slate-500">
              Accédez à votre tableau de bord pour gérer vos annonces et vos clients.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4 sm:mt-6" noValidate>
              {error ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="login-email" className="text-sm font-medium text-slate-900">
                  Adresse e-mail <span aria-hidden="true">*</span>
                </Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="vous@etablissement.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="min-h-10 rounded-md border-slate-300 bg-white pl-10 pr-4 text-sm shadow-sm placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                    disabled={submitting}
                    aria-invalid={Boolean(error)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <Label htmlFor="login-password" className="text-sm font-medium text-slate-900">
                    Mot de passe
                  </Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-emerald-700 underline-offset-4 hover:underline"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Votre mot de passe"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="min-h-10 rounded-md border-slate-300 bg-white pl-10 pr-10 text-sm shadow-sm placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button type="submit" className="min-h-10 w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Connexion…
                  </>
                ) : (
                  <>
                    Se connecter
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500 sm:text-xs">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                Connexion sécurisée
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Données chiffrées
              </span>
              <span className="flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Support 7j/7
              </span>
            </div>
          </div>
        </main>

        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-1 text-center text-sm text-slate-600">
          <span>Pas encore de compte ?</span>
          <Link to="/register" className="font-semibold text-emerald-700 underline-offset-4 hover:underline">
            Inscription professionnelle
          </Link>
        </p>
      </div>
    </div>
  );
}

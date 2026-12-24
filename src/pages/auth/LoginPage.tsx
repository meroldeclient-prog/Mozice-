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
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-emerald-50 px-4 py-10 sm:px-6 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-sky-100/50 blur-3xl" />
        <span className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-emerald-100/60 blur-3xl" />
      </div>

      <div className="relative z-10 flex w-full max-w-[700px] flex-col items-center">
        <Link to="/" className="mb-10 inline-flex items-center justify-center" aria-label="Retour à l’accueil Mozice">
          <SiteLogo size="login" />
        </Link>

        <main className="w-full rounded-[28px] border border-white/80 bg-white/95 px-5 py-8 shadow-[0_24px_64px_-32px_rgba(15,23,42,0.24)] backdrop-blur sm:px-10 sm:py-10">
          <div className="mx-auto flex w-full max-w-xl flex-col">
            <div className="mx-auto inline-flex items-center gap-2.5 rounded-full bg-slate-100/90 px-5 py-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-600 sm:text-sm">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-primary" />
              Espace professionnel
            </div>

            <h1 className="mt-5 text-center font-heading text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Connexion
            </h1>
            <p className="mx-auto mt-4 max-w-lg text-center text-base leading-relaxed text-slate-500 sm:text-xl">
              Accédez à votre tableau de bord pour gérer vos annonces et vos clients.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
              {error ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="login-email" className="text-base font-semibold text-slate-900 sm:text-lg">
                  Adresse e-mail <span aria-hidden="true">*</span>
                </Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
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
                    className="h-14 min-h-14 rounded-xl border-slate-300 bg-white pl-12 pr-4 text-base shadow-sm placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 sm:text-lg"
                    disabled={submitting}
                    aria-invalid={Boolean(error)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <Label htmlFor="login-password" className="text-base font-semibold text-slate-900 sm:text-lg">
                    Mot de passe
                  </Label>
                  <Link
                    to="/forgot-password"
                    className="text-sm font-semibold text-emerald-700 underline-offset-4 hover:underline sm:text-base"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Votre mot de passe"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="h-14 min-h-14 rounded-xl border-slate-300 bg-white pl-12 pr-12 text-base shadow-sm placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 sm:text-lg"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="min-h-14 w-full rounded-xl text-lg font-semibold shadow-md shadow-primary/20 transition-transform active:scale-[0.99]"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    Connexion…
                  </>
                ) : (
                  <>
                    Se connecter
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-sm text-slate-500 sm:gap-x-7 sm:text-base">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                Connexion sécurisée
              </span>
              <span className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-slate-500" aria-hidden="true" />
                Données chiffrées
              </span>
              <span className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-slate-500" aria-hidden="true" />
                Support 7j/7
              </span>
            </div>
          </div>
        </main>

        <p className="mt-7 text-center text-base text-slate-600 sm:text-lg">
          Pas encore de compte ?{' '}
          <Link to="/register" className="font-bold text-emerald-700 underline-offset-4 hover:underline">
            Inscription professionnelle
          </Link>
        </p>
      </div>
    </div>
  );
}

import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { SoftIcon } from '@/components/common/SoftIcon';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';

const HIGHLIGHTS = [
  { icon: TrendingUp, text: 'Statistiques de visibilité et de contacts en temps réel' },
  { icon: MessageSquare, text: 'Messagerie client centralisée dans votre espace' },
  { icon: ShieldCheck, text: 'Compte vérifié et données protégées' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const AUTH_IMAGE = 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=1400&q=80';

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
    <div className="flex min-h-screen bg-background">
      {/* Dark ink brand panel — desktop only */}
      <aside
        className="hero-photo relative hidden overflow-hidden md:flex md:w-1/2 md:flex-col md:justify-between md:p-10"
        style={{ '--hero-image': `url('${AUTH_IMAGE}')` } as React.CSSProperties}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid-lines opacity-40" />

        <Link to="/" className="relative inline-flex w-fit items-center gap-2.5">
          <SoftIcon icon={Building2} tone="primary" size="md" />
          <span className="font-heading text-xl font-extrabold tracking-tight text-white">Mozice</span>
        </Link>

        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
            Espace professionnel
          </p>
          <h2 className="mt-4 text-balance font-heading text-3xl font-extrabold leading-tight text-white md:text-4xl">
            Votre établissement mérite d’être trouvé.
          </h2>
          <p className="mt-4 text-pretty text-sm leading-relaxed text-white/70">
            Gérez vos annonces, répondez à vos clients et suivez votre visibilité depuis un seul tableau de bord.
          </p>

          <ul className="mt-8 space-y-3.5">
            {HIGHLIGHTS.map((item) => (
              <li key={item.text} className="flex items-start gap-3">
                <SoftIcon icon={item.icon} tone="primary" size="sm" className="mt-0.5" />
                <span className="min-w-0 text-sm leading-relaxed text-white/80">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/50">
          Hôtels · Appartements · Restaurants · Location de voitures
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-1 flex-col justify-center bg-background px-4 py-10 md:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Link to="/" className="mb-8 inline-flex items-center gap-2 md:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-extrabold tracking-tight">Mozice</span>
          </Link>

          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Espace professionnel</p>
          <h1 className="mt-2 text-balance font-heading text-2xl font-extrabold tracking-tight md:text-3xl">Connexion</h1>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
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
              <Label htmlFor="login-email">Adresse e-mail</Label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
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
                  className="min-h-11 pl-9"
                  disabled={submitting}
                  aria-invalid={Boolean(error)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="login-password">Mot de passe</Label>
                <Link
                  to="/forgot-password"
                  className="shrink-0 text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Votre mot de passe"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="min-h-11 pl-9 pr-12"
                  disabled={submitting}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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

            <Button type="submit" className="min-h-11 w-full" disabled={submitting}>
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

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Connexion sécurisée
            </span>
            <span className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-primary" />
              Données chiffrées
            </span>
            <span className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-primary" />
              Support 7j/7
            </span>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Pas encore de compte ?{' '}
            <Link to="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
              Inscription professionnelle
            </Link>
          </p>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            <Link to="/" className="underline-offset-4 hover:text-foreground hover:underline">
              Retour au site public
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

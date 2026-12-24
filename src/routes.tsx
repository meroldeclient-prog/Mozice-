import type { ReactNode } from 'react';

export interface RouteConfig {
  name: string;
  path: string;
  element?: ReactNode;
  visible?: boolean;
  /** Accessible without login. Routes without this flag require authentication. */
  public?: boolean;
}

/**
 * Flat route registry. `App.tsx` owns the nested layout tree; this list is the
 * single source of truth for which paths are reachable without a session.
 */
export const routes: RouteConfig[] = [
  { name: 'Accueil', path: '/', public: true },
  { name: 'Hôtels', path: '/hotels', public: true },
  { name: 'Appartements', path: '/apartments', public: true },
  { name: 'Restaurants', path: '/restaurants', public: true },
  { name: 'Location de voitures', path: '/cars', public: true },
  { name: 'À proximité', path: '/nearby', public: true },
  { name: 'Favoris', path: '/favorites', public: true },
  { name: 'Détail annonce', path: '/listing/:id', public: true },
  { name: 'Vidéos', path: '/videos', public: true },
  { name: 'Mentions légales', path: '/legal', public: true },
  { name: 'Connexion', path: '/login', public: true },
  { name: 'Inscription professionnelle', path: '/register', public: true },
  { name: 'Mot de passe oublié', path: '/forgot-password', public: true },
  { name: "Vue d'ensemble", path: '/pro' },
  { name: 'Profil professionnel', path: '/pro/profile' },
  { name: 'Mes annonces', path: '/pro/listings' },
  { name: 'Nouvelle annonce', path: '/pro/listings/new' },
  { name: 'Modifier une annonce', path: '/pro/listings/:id/edit' },
  { name: 'Galerie photos', path: '/pro/gallery' },
  { name: 'Messagerie', path: '/pro/messages' },
  { name: 'Avis clients', path: '/pro/reviews' },
  { name: 'Statistiques', path: '/pro/stats' },
  { name: 'Abonnement', path: '/pro/subscription' },
  { name: 'Paiements', path: '/pro/payments' },
  { name: 'Notifications', path: '/pro/notifications' },
  { name: 'Paramètres', path: '/pro/settings' },
  { name: 'Sécurité', path: '/pro/security' },
  { name: 'Administration', path: '/admin' },
  { name: 'Utilisateurs', path: '/admin/users' },
  { name: 'Établissements', path: '/admin/businesses' },
  { name: 'Modération', path: '/admin/listings' },
  { name: 'Avis clients', path: '/admin/reviews' },
  { name: 'Abonnements', path: '/admin/subscriptions' },
  { name: 'Paiements', path: '/admin/payments' },
  { name: 'Statistiques', path: '/admin/stats' },
  { name: 'Notifications', path: '/admin/notifications' },
  { name: 'Sécurité', path: '/admin/security' },
  { name: 'Paramètres plateforme', path: '/admin/settings' },
];

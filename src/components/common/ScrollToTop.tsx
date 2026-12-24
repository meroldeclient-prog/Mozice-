import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Remet le défilement en haut de page à chaque navigation.
 * Le comportement est appliqué à toutes les pages publiques, pro et admin.
 */
export function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, search]);

  return null;
}

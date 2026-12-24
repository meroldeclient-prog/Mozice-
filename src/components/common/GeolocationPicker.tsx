import { useState } from 'react';
import { Check, Crosshair, LoaderCircle, MapPin } from 'lucide-react';
import { mapsEmbedUrl } from '@/lib/format';

interface GeolocationPickerProps {
  latitude: string;
  longitude: string;
  query?: string;
  confirmed: boolean;
  onChange: (lat: string, lng: string, confirmed: boolean) => void;
}

function parseCoordinate(value: string, min: number, max: number): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export function GeolocationPicker({ latitude, longitude, query, confirmed, onChange }: GeolocationPickerProps) {
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lat = parseCoordinate(latitude, -90, 90);
  const lng = parseCoordinate(longitude, -180, 180);
  const hasCoordinates = lat !== null && lng !== null;
  const hasInvalidInput = (latitude.trim() !== '' && lat === null) || (longitude.trim() !== '' && lng === null);

  const updateCoordinates = (nextLat: string, nextLng: string) => {
    setError(null);
    onChange(nextLat, nextLng, false);
  };

  const locate = () => {
    setError(null);
    setAccuracy(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('La géolocalisation n’est pas disponible sur cet appareil ou navigateur.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = String(position.coords.latitude);
        const nextLng = String(position.coords.longitude);
        setAccuracy(position.coords.accuracy);
        setLocating(false);
        onChange(nextLat, nextLng, false);
      },
      (geoError) => {
        setLocating(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setError('Accès à la position refusé. Autorisez la géolocalisation dans les réglages de votre navigateur, ou saisissez les coordonnées manuellement.');
        } else if (geoError.code === geoError.TIMEOUT) {
          setError('La recherche de votre position a dépassé le délai autorisé. Réessayez ou saisissez les coordonnées manuellement.');
        } else {
          setError('Votre position n’a pas pu être déterminée. Réessayez ou saisissez les coordonnées manuellement.');
        }
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  };

  const confirmPosition = () => {
    if (!hasCoordinates) return;
    onChange(String(lat), String(lng), true);
  };

  return (
    <section className="space-y-4" aria-label="Choisir une position">
      <button
        type="button"
        onClick={locate}
        disabled={locating}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
      >
        {locating ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Crosshair className="h-4 w-4" aria-hidden="true" />}
        {locating ? 'Recherche de votre position…' : 'Utiliser ma position actuelle'}
      </button>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium">
          <span>Latitude</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="-90"
            max="90"
            value={latitude}
            onChange={(event) => updateCoordinates(event.target.value, longitude)}
            aria-invalid={latitude.trim() !== '' && lat === null}
            aria-describedby="geolocation-coordinate-help"
            placeholder="Ex. -4.2634"
            className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm"
          />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          <span>Longitude</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="-180"
            max="180"
            value={longitude}
            onChange={(event) => updateCoordinates(latitude, event.target.value)}
            aria-invalid={longitude.trim() !== '' && lng === null}
            aria-describedby="geolocation-coordinate-help"
            placeholder="Ex. 15.2429"
            className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm"
          />
        </label>
      </div>
      <p id="geolocation-coordinate-help" className="text-xs text-muted-foreground">
        Latitude : de −90 à 90 ; longitude : de −180 à 180.
      </p>

      {hasInvalidInput && (
        <p role="status" className="text-sm text-destructive">Vérifiez les coordonnées : elles sont en dehors des limites autorisées.</p>
      )}

      {accuracy !== null && hasCoordinates && (
        <p className="text-sm text-muted-foreground">Précision estimée : environ {Math.round(accuracy)} m.</p>
      )}

      {hasCoordinates && (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-lg border border-border">
            <iframe
              title="Carte de la position sélectionnée"
              src={mapsEmbedUrl(lat, lng, query)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full border-0 sm:h-80"
            />
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            Position : {lat}, {lng}
          </p>
          <button
            type="button"
            onClick={confirmPosition}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-primary px-4 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/5 sm:w-auto"
          >
            {confirmed && <Check className="h-4 w-4" aria-hidden="true" />}
            Confirmer cette position sur la carte
          </button>
          <p role="status" aria-live="polite" className="text-sm">
            {confirmed ? 'Position confirmée.' : 'Confirmez la position après avoir vérifié son emplacement sur la carte.'}
          </p>
        </div>
      )}
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface LocationPoint {
  lat: number;
  lng: number;
  label: string;
  color: string;
}

interface CheckinLocationMapProps {
  checkInLat: number | null;
  checkInLng: number | null;
  checkOutLat: number | null;
  checkOutLng: number | null;
}

function createCustomIcon(color: string): L.DivIcon {
  const iconHtml = `
    <div style="position: relative;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="32" height="48" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">
        <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z" fill="${color}" stroke="white" stroke-width="1.5"/>
        <circle cx="12" cy="12" r="5" fill="white"/>
      </svg>
    </div>
  `;

  return L.divIcon({
    html: iconHtml,
    className: 'custom-marker',
    iconSize: [32, 48],
    iconAnchor: [16, 48],
    popupAnchor: [0, -48],
  });
}

export function CheckinLocationMap({
  checkInLat,
  checkInLng,
  checkOutLat,
  checkOutLng,
}: CheckinLocationMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasCheckIn = checkInLat !== null && checkInLng !== null;
  const hasCheckOut = checkOutLat !== null && checkOutLng !== null;
  const hasAnyLocation = hasCheckIn || hasCheckOut;

  useEffect(() => {
    if (!hasAnyLocation || !mapRef.current) return;

    let mounted = true;

    const initMap = () => {
      try {
        if (!mapRef.current) return;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }

        const points: LocationPoint[] = [];

        if (hasCheckIn) {
          points.push({ lat: checkInLat!, lng: checkInLng!, label: 'Check In', color: '#10b981' });
        }
        if (hasCheckOut) {
          points.push({ lat: checkOutLat!, lng: checkOutLng!, label: 'Check Out', color: '#ef4444' });
        }

        const center: [number, number] = points.length === 1
          ? [points[0].lat, points[0].lng]
          : [(points[0].lat + points[points.length - 1].lat) / 2, (points[0].lng + points[points.length - 1].lng) / 2];

        const map = L.map(mapRef.current, {
          center,
          zoom: 15,
          zoomControl: true,
          attributionControl: true,
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
        }).addTo(map);

        mapInstanceRef.current = map;

        const markers: L.Marker[] = [];

        points.forEach((point) => {
          const marker = L.marker([point.lat, point.lng], {
            icon: createCustomIcon(point.color),
            title: point.label,
          }).addTo(map);

          marker.bindPopup(`
            <div style="padding: 8px; font-family: system-ui, sans-serif; min-width: 150px;">
              <div style="font-weight: 600; font-size: 14px; color: ${point.color}; margin-bottom: 6px;">
                ${point.label}
              </div>
              <div style="font-size: 12px; color: #64748b;">
                ${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}
              </div>
            </div>
          `);

          markers.push(marker);
        });

        if (points.length === 2) {
          const polyline = L.polyline(
            points.map(p => [p.lat, p.lng] as [number, number]),
            {
              color: '#0d9488',
              weight: 3,
              opacity: 0.7,
              dashArray: '10, 10',
            }
          ).addTo(map);

          const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng] as [number, number]));
          map.fitBounds(bounds, { padding: [50, 50] });
        }

        setTimeout(() => {
          if (mounted) {
            map.invalidateSize();
            setLoading(false);
          }
        }, 100);
      } catch (err: any) {
        if (mounted) {
          setError(err.message || 'Failed to load map');
          setLoading(false);
        }
      }
    };

    initMap();

    return () => {
      mounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [hasAnyLocation, checkInLat, checkInLng, checkOutLat, checkOutLng]);

  if (!hasAnyLocation) {
    return (
      <div className="bg-slate-50 rounded-xl p-6 flex flex-col items-center justify-center text-slate-400">
        <MapPin className="w-8 h-8 mb-2 opacity-40" />
        <p className="text-sm font-medium">No location data available</p>
        <p className="text-xs mt-1">Location was not captured for this check-in</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 rounded-xl p-6 flex flex-col items-center justify-center text-red-400">
        <MapPin className="w-8 h-8 mb-2 opacity-40" />
        <p className="text-sm font-medium">Map unavailable</p>
        <p className="text-xs mt-1">{error}</p>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .custom-marker {
          background: transparent;
          border: none;
        }
        .leaflet-container {
          font-family: system-ui, -apple-system, sans-serif;
        }
        .leaflet-popup-content-wrapper {
          border-radius: 8px;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
        }
        .leaflet-popup-tip {
          box-shadow: 0 3px 14px rgba(0, 0, 0, 0.1);
        }
      `}</style>
      <div className="relative rounded-xl overflow-hidden border border-slate-200">
        {loading && (
          <div className="absolute inset-0 bg-slate-50 flex items-center justify-center z-10">
            <Loader2 className="w-6 h-6 text-teal-500 animate-spin" />
          </div>
        )}
        <div ref={mapRef} className="w-full h-[240px]" />
        <div className="flex items-center gap-4 px-4 py-2.5 bg-slate-50 border-t border-slate-200">
          {hasCheckIn && (
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="font-medium">Check In</span>
            </div>
          )}
          {hasCheckOut && (
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span className="font-medium">Check Out</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

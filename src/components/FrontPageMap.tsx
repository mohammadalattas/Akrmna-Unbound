import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Filter,
  LocateFixed,
  Navigation,
  PhoneCall,
  Share2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext.tsx';
import { GAME_PILLARS } from '../data/seedData.ts';
import type { SectionKey } from '../types/akrmna.ts';
import {
  type DateFilterPreset,
  getLocalEmergencyNumbers,
  haversineKm,
  matchesDateFilter,
} from '../utils/akrmnaHelpers.ts';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export type PinCategoryKey =
  | 'networking'
  | 'education'
  | 'ai_function'
  | 'engineering'
  | 'entertainment'
  | 'healthcare';

export const PIN_TYPE_COLORS: Record<PinCategoryKey, { label: string; hex: string }> = {
  networking: { label: 'Networking', hex: '#2563eb' },
  education: { label: 'Education', hex: '#15803d' },
  ai_function: { label: 'AI Function', hex: '#7c3aed' },
  engineering: { label: 'Engineering', hex: '#ea580c' },
  entertainment: { label: 'Game of Life', hex: '#db2777' },
  healthcare: { label: 'Doctor Clinic', hex: '#0891b2' },
};

export const GAME_PILLAR_COLORS: Record<number, string> = {
  1: '#22c55e',
  2: '#d97706',
  3: '#4f46e5',
  4: '#9333ea',
  5: '#475569',
  6: '#0284c7',
  7: '#ec4899',
  8: '#f59e0b',
  9: '#be123c',
  10: '#0d9488',
};

export interface MapPinItem {
  id: string;
  section: SectionKey;
  pinType: PinCategoryKey;
  pillarLabel: string;
  gamePillarId?: number;
  title: string;
  subtitle: string;
  creatorId: string;
  creatorName: string;
  lat: number;
  lng: number;
  country: string;
  city: string;
  scope?: string;
  popularity: number;
  createdAt: string;
  badgeText: string;
  accentHex: string;
}

interface RouteDetails {
  distanceMeters: number;
  durationMillis: number;
}

function serializeEndpoint(v: google.maps.LatLngLiteral | null): string {
  if (!v) return '';
  return `${v.lat.toFixed(6)},${v.lng.toFixed(6)}`;
}

function MapRouteOverlay({
  origin,
  destination,
  onClear,
}: {
  origin: google.maps.LatLngLiteral | null;
  destination: { lat: number; lng: number; label: string } | null;
  onClear: () => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);
  const [routeDetails, setRouteDetails] = useState<RouteDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const originKey = serializeEndpoint(origin);
  const destKey = serializeEndpoint(destination ? { lat: destination.lat, lng: destination.lng } : null);

  useEffect(() => {
    if (!originKey || !destKey || !origin || !destination) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      setRouteDetails(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}`;
    if (lastFetchedKeyRef.current === requestKey) return;
    lastFetchedKeyRef.current = requestKey;
    const reqId = ++requestIdRef.current;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    setLoading(true);
    setError(null);

    const request: google.maps.routes.ComputeRoutesRequest = {
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    routesLib.Route.computeRoutes(request)
      .then(({ routes }) => {
        if (reqId !== requestIdRef.current) return;
        setLoading(false);
        if (!routes || routes.length === 0) {
          setError('No driving route available between these coordinates (ocean or restricted crossing).');
          return;
        }
        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#b8924a',
            strokeWeight: 6,
            strokeOpacity: 0.92,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }
        setRouteDetails({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (reqId !== requestIdRef.current) return;
        setLoading(false);
        const msg = err instanceof Error ? err.message : 'Unable to load route data.';
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setError('Unable to compute driving route between these coordinates.');
      });
  }, [routesLib, map, originKey, destKey, origin, destination]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  if (!destination) return null;

  return (
    <div className="akrmna-gold-container absolute bottom-20 md:bottom-5 left-4 z-20 rounded-xl px-4 py-3 shadow-lg max-w-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold akrmna-gold-text-muted">Route Directions</p>
          <p className="text-sm font-bold truncate max-w-[200px]">{destination.label}</p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="p-1 rounded hover:bg-[#b58d3d]/20 cursor-pointer"
          aria-label="Clear route"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {loading && <p className="text-xs mt-1.5">Calculating route...</p>}
      {error && (
        <p className="text-xs mt-1.5 akrmna-gold-text-accent font-medium">
          {error} Direct geodesic distance:{' '}
          <span className="font-mono-tabular font-semibold">
            {origin ? `${haversineKm(origin.lat, origin.lng, destination.lat, destination.lng)} km` : '—'}
          </span>
        </p>
      )}
      {routeDetails && (
        <div className="mt-2 flex items-center gap-4 text-xs font-mono-tabular font-semibold">
          <span>{(routeDetails.distanceMeters / 1000).toFixed(1)} km</span>
          <span aria-hidden="true">·</span>
          <span>{Math.max(1, Math.round(routeDetails.durationMillis / 60000))} min drive</span>
        </div>
      )}
    </div>
  );
}

function PinMarkerWithHover({
  pin,
  isActive,
  onHover,
  onSelect,
}: {
  pin: MapPinItem;
  isActive: boolean;
  onHover: (pin: MapPinItem, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
  onSelect: (pin: MapPinItem, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}) {
  const [markerInstance, setMarkerInstance] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const refCallback = useCallback((m: google.maps.marker.AdvancedMarkerElement | null) => {
    setMarkerInstance(m);
  }, []);

  return (
    <AdvancedMarker
      ref={refCallback}
      position={{ lat: pin.lat, lng: pin.lng }}
      zIndex={isActive ? 1000 : 10}
      onClick={() => onSelect(pin, markerInstance)}
      title={pin.title}
    >
      <div
        onMouseEnter={() => onHover(pin, markerInstance)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg shadow-md border-2 text-xs font-semibold transition-transform cursor-pointer akrmna-gold-container ${
          isActive ? 'scale-110 shadow-xl' : 'hover:scale-105'
        }`}
        style={{
          borderColor: pin.accentHex,
          boxShadow: isActive ? `0 0 0 3px ${pin.accentHex}44` : undefined,
        }}
      >
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: pin.accentHex }}
        />
        <span className="max-w-[115px] truncate">{pin.pillarLabel}</span>
      </div>
    </AdvancedMarker>
  );
}

export function FrontPageMap() {
  const {
    state,
    theme,
    globalSearchQuery,
    userLocation,
    setUserLocation,
    navigateToTarget,
    setBannerMessage,
  } = useAkrmna();

  const [filtersOpen, setFiltersOpen] = useState(true);
  const [selectedSections, setSelectedSections] = useState<Record<string, boolean>>({
    networking: true,
    education: true,
    technology: true,
    entertainment: true,
    healthcare: true,
  });
  const [selectedTechTypes, setSelectedTechTypes] = useState<{ ai_function: boolean; engineering: boolean }>({
    ai_function: true,
    engineering: true,
  });
  const [hiddenGamePillars, setHiddenGamePillars] = useState<Record<number, boolean>>({});
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [dayFilter, setDayFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'individual' | 'city' | 'country' | 'global'>('all');
  const [countryFilter, setCountryFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [personFilterId, setPersonFilterId] = useState<string>('all');

  const [activePin, setActivePin] = useState<MapPinItem | null>(null);
  const [activeMarker, setActiveMarker] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [routeDest, setRouteDest] = useState<{ lat: number; lng: number; label: string } | null>(null);

  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [sharedEmergencyPin, setSharedEmergencyPin] = useState<{ lat: number; lng: number; sharedAt: string } | null>(
    () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const lat = Number(params.get('emergencyLat'));
        const lng = Number(params.get('emergencyLng'));
        if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
          return { lat, lng, sharedAt: new Date().toISOString() };
        }
      } catch {
        // ignore
      }
      return null;
    }
  );
  const [emergencyMarker, setEmergencyMarker] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  // Build unified pins across all 5 pillars
  const allPins: MapPinItem[] = useMemo(() => {
    const list: MapPinItem[] = [];

    for (const post of state.networkingPosts) {
      if (post.hidden) continue;
      const interestCount = state.interests.filter((i) => i.postId === post.id).length;
      list.push({
        id: post.id,
        section: 'networking',
        pinType: 'networking',
        pillarLabel: 'Networking',
        title: post.lookingFor,
        subtitle: `${post.iam} · ${post.price || post.paymentType}`,
        creatorId: post.authorId,
        creatorName: post.authorName,
        lat: post.lat,
        lng: post.lng,
        country: post.country,
        city: post.city,
        scope: post.scope,
        popularity: interestCount + post.bids.length + 1,
        createdAt: post.createdAt,
        badgeText: `${post.category} · ${post.scope}`,
        accentHex: PIN_TYPE_COLORS.networking.hex,
      });
    }

    for (const lesson of state.knowledgeLessons) {
      const creator = state.users.find((u) => u.id === lesson.creatorId);
      list.push({
        id: lesson.id,
        section: 'education',
        pinType: 'education',
        pillarLabel: 'Education',
        title: lesson.title,
        subtitle: `${lesson.steps.length} steps · ${lesson.quiz.length} quiz items`,
        creatorId: lesson.creatorId,
        creatorName: lesson.creatorName,
        lat: lesson.lat,
        lng: lesson.lng,
        country: creator?.country || 'Global',
        city: creator?.city || 'Global',
        scope: 'global',
        popularity: lesson.enrolledUserIds.length + lesson.debates.length + 2,
        createdAt: lesson.updatedAt,
        badgeText: 'Tree of Knowledge',
        accentHex: PIN_TYPE_COLORS.education.hex,
      });
    }

    for (const fn of state.aiFunctions) {
      const dev = state.users.find((u) => u.id === fn.developerId);
      const activeSubs = fn.subscribers.filter((s) => s.status !== 'cancelled').length;
      list.push({
        id: fn.id,
        section: 'technology',
        pinType: 'ai_function',
        pillarLabel: 'AI Function',
        title: fn.name,
        subtitle: `${fn.sector} · ${fn.monthlyPriceKaram} Karam/mo`,
        creatorId: fn.developerId,
        creatorName: fn.developerName,
        lat: fn.lat,
        lng: fn.lng,
        country: dev?.country || 'Global',
        city: dev?.city || 'Global',
        scope: 'global',
        popularity: activeSubs * 3 + fn.reviews.length,
        createdAt: fn.createdAt,
        badgeText: fn.targetDevice,
        accentHex: PIN_TYPE_COLORS.ai_function.hex,
      });
    }

    for (const guide of state.physicalGuides) {
      const eng = state.users.find((u) => u.id === guide.engineerId);
      list.push({
        id: guide.id,
        section: 'technology',
        pinType: 'engineering',
        pillarLabel: 'Engineering',
        title: guide.title,
        subtitle: `${guide.sector} · Guide ${guide.guidePrice} Karam`,
        creatorId: guide.engineerId,
        creatorName: guide.engineerName,
        lat: guide.lat,
        lng: guide.lng,
        country: eng?.country || 'Global',
        city: eng?.city || 'Global',
        scope: 'city',
        popularity: guide.orders.length + 3,
        createdAt: guide.createdAt,
        badgeText: `${guide.components.length} components`,
        accentHex: PIN_TYPE_COLORS.engineering.hex,
      });
    }

    for (const quest of state.gameQuests) {
      if (quest.hidden || quest.takenDownForEdit) continue;
      const pName = GAME_PILLARS.find((p) => p.id === quest.pillar)?.name || `Pillar ${quest.pillar}`;
      const goodVotes = quest.votes.filter((v) => v.sentiment === 'good').length;
      list.push({
        id: quest.id,
        section: 'entertainment',
        pinType: 'entertainment',
        pillarLabel: `P${quest.pillar}: ${pName}`,
        gamePillarId: quest.pillar,
        title: quest.title,
        subtitle: `${quest.attendanceMode} · ${quest.reward}`,
        creatorId: quest.creatorId,
        creatorName: quest.entityName !== 'Individual' ? `${quest.creatorName} (${quest.entityName})` : quest.creatorName,
        lat: quest.lat,
        lng: quest.lng,
        country: quest.country,
        city: quest.city,
        scope: 'city',
        popularity: goodVotes * 2 + quest.participants.length,
        createdAt: quest.createdAt,
        badgeText: `${quest.requiredRank} · ${quest.visibility.replace('_', ' ')}`,
        accentHex: GAME_PILLAR_COLORS[quest.pillar] || PIN_TYPE_COLORS.entertainment.hex,
      });
    }

    for (const doc of state.doctors) {
      list.push({
        id: doc.id,
        section: 'healthcare',
        pinType: 'healthcare',
        pillarLabel: 'Doctor Clinic',
        title: doc.name,
        subtitle: `${doc.specialties.join(', ')} · ${doc.governmentVerifiedFree ? 'Gov Verified Free' : `${doc.consultationPriceKaram} Karam`}`,
        creatorId: doc.userId,
        creatorName: doc.name,
        lat: doc.lat,
        lng: doc.lng,
        country: doc.country,
        city: doc.city,
        scope: 'city',
        popularity: 5,
        createdAt: new Date().toISOString(),
        badgeText: 'Healthcare Booking',
        accentHex: PIN_TYPE_COLORS.healthcare.hex,
      });
    }

    return list;
  }, [state]);

  const filteredPins = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return allPins
      .filter((pin) => {
        if (!selectedSections[pin.section]) return false;
        if (pin.pinType === 'ai_function' && !selectedTechTypes.ai_function) return false;
        if (pin.pinType === 'engineering' && !selectedTechTypes.engineering) return false;
        if (pin.gamePillarId && hiddenGamePillars[pin.gamePillarId]) return false;
        if (personFilterId !== 'all' && pin.creatorId !== personFilterId) return false;
        if (scopeFilter !== 'all' && pin.scope && pin.scope !== scopeFilter) return false;
        if (countryFilter && !pin.country.toLowerCase().includes(countryFilter.toLowerCase())) return false;
        if (cityFilter && !pin.city.toLowerCase().includes(cityFilter.toLowerCase())) return false;
        if (!matchesDateFilter(pin.createdAt, datePreset, customStart, customEnd, yearFilter, monthFilter, dayFilter)) {
          return false;
        }
        if (q) {
          const hay = `${pin.title} ${pin.subtitle} ${pin.creatorName} ${pin.country} ${pin.city} ${pin.pillarLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'popular') return b.popularity - a.popularity;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [
    allPins,
    selectedSections,
    selectedTechTypes,
    hiddenGamePillars,
    personFilterId,
    scopeFilter,
    countryFilter,
    cityFilter,
    datePreset,
    customStart,
    customEnd,
    yearFilter,
    monthFilter,
    dayFilter,
    globalSearchQuery,
    sortBy,
  ]);

  const detectCurrentPosition = (forEmergency = false) => {
    if (!navigator.geolocation) {
      setBannerMessage('Geolocation is not supported in this browser; using your profile coordinates.');
      if (forEmergency) {
        setSharedEmergencyPin({ lat: userLocation.lat, lng: userLocation.lng, sharedAt: new Date().toISOString() });
      }
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(nextLoc);
        if (forEmergency) {
          setSharedEmergencyPin({ ...nextLoc, sharedAt: new Date().toISOString() });
          setBannerMessage('Live emergency location pin placed on the map.');
        } else {
          setBannerMessage('Map centered on your live GPS coordinates.');
        }
      },
      () => {
        if (forEmergency) {
          setSharedEmergencyPin({ lat: userLocation.lat, lng: userLocation.lng, sharedAt: new Date().toISOString() });
          setBannerMessage('Using profile coordinates for emergency pin.');
        } else {
          setBannerMessage('Location access declined; showing your profile coordinates.');
        }
      },
      { timeout: 6000 }
    );
  };

  const activeUserCountry =
    state.users.find((u) => u.id === personFilterId)?.country ||
    state.users[0]?.country ||
    'United Arab Emirates';
  const emergencyNums = getLocalEmergencyNumbers(activeUserCountry);

  const shareEmergencyUrl = sharedEmergencyPin
    ? `${window.location.origin}/?emergencyLat=${sharedEmergencyPin.lat.toFixed(5)}&emergencyLng=${sharedEmergencyPin.lng.toFixed(5)}`
    : '';

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] min-h-[560px] overflow-hidden">
      {!MAPS_API_KEY ? (
        <div className="akrmna-gold-container m-6 p-6 rounded-xl">
          <h2 className="font-cinzel text-lg font-bold">Google Maps API Key Required</h2>
          <p className="text-sm mt-2">
            No Maps API key is currently detected. Use the interactive list below or configure `VITE_GOOGLE_MAPS_API_KEY`.
          </p>
        </div>
      ) : (
        <APIProvider apiKey={MAPS_API_KEY} libraries={['marker', 'routes']} language="en">
          <GoogleMap
            defaultCenter={userLocation}
            defaultZoom={3}
            mapId="DEMO_MAP_ID"
            colorScheme={theme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}
            gestureHandling="greedy"
            disableDefaultUI={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {/* User's Current Position Marker */}
            <AdvancedMarker position={userLocation} title="Your Location" zIndex={500}>
              <div className="w-5 h-5 rounded-full bg-[#c29a43] border-2 border-white shadow-lg flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-[#111111]" />
              </div>
            </AdvancedMarker>

            {/* Shared Emergency Location Pin */}
            {sharedEmergencyPin && (
              <AdvancedMarker
                ref={(m) => setEmergencyMarker(m)}
                position={{ lat: sharedEmergencyPin.lat, lng: sharedEmergencyPin.lng }}
                title="Shared Emergency Location"
                zIndex={1100}
              >
                <div className="bg-red-600 text-white px-2.5 py-1 rounded-lg text-xs font-bold shadow-lg border-2 border-white flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-white" />
                  <span>SOS Location</span>
                </div>
              </AdvancedMarker>
            )}

            {sharedEmergencyPin && emergencyMarker && (
              <InfoWindow anchor={emergencyMarker} onCloseClick={() => setSharedEmergencyPin(null)}>
                <div className="p-1 text-xs akrmna-page-title max-w-[220px]">
                  <p className="font-bold text-red-600 dark:text-red-400">Emergency Shared Location</p>
                  <p className="font-mono-tabular mt-1">
                    {sharedEmergencyPin.lat.toFixed(5)}, {sharedEmergencyPin.lng.toFixed(5)}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setRouteDest({
                        lat: sharedEmergencyPin.lat,
                        lng: sharedEmergencyPin.lng,
                        label: 'Emergency SOS Pin',
                      })
                    }
                    className="akrmna-gold-btn mt-2 w-full px-2.5 py-1 rounded font-semibold cursor-pointer"
                  >
                    Route from My Location
                  </button>
                </div>
              </InfoWindow>
            )}

            {/* All Filtered Platform Pins */}
            {filteredPins.map((pin) => (
              <PinMarkerWithHover
                key={`${pin.section}-${pin.id}`}
                pin={pin}
                isActive={activePin?.id === pin.id && activePin?.section === pin.section}
                onHover={(p, marker) => {
                  setActivePin(p);
                  setActiveMarker(marker);
                }}
                onSelect={(p, marker) => {
                  setActivePin(p);
                  setActiveMarker(marker);
                }}
              />
            ))}

            {/* Hover / Active Card InfoWindow */}
            {activePin && activeMarker && (
              <InfoWindow
                anchor={activeMarker}
                pixelOffset={[0, -8]}
                onCloseClick={() => {
                  setActivePin(null);
                  setActiveMarker(null);
                }}
              >
                <div className="p-1.5 max-w-[260px] akrmna-page-title">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="flex items-center gap-1.5" style={{ color: activePin.accentHex }}>
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: activePin.accentHex }}
                      />
                      {activePin.pillarLabel}
                    </span>
                    <span className="font-mono-tabular akrmna-gold-text-muted">
                      {haversineKm(userLocation.lat, userLocation.lng, activePin.lat, activePin.lng)} km away
                    </span>
                  </div>
                  <h4 className="font-bold text-sm mt-1 leading-snug">{activePin.title}</h4>
                  <p className="text-xs akrmna-gold-text-muted mt-1">{activePin.subtitle}</p>
                  <div className="mt-2 pt-2 border-t border-[#b58d3d]/30 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => navigateToTarget({ section: 'profile', userId: activePin.creatorId })}
                      className="font-medium underline akrmna-gold-text-muted hover:text-[#111111] dark:hover:text-[#ffffff] truncate cursor-pointer"
                    >
                      {activePin.creatorName}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setRouteDest({
                            lat: activePin.lat,
                            lng: activePin.lng,
                            label: activePin.title,
                          })
                        }
                        className="akrmna-gold-secondary-btn px-2 py-1 rounded font-semibold flex items-center gap-1 cursor-pointer"
                        title="Get directions from your location"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>Route</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          navigateToTarget({ section: activePin.section, itemId: activePin.id })
                        }
                        className="akrmna-gold-btn px-2.5 py-1 rounded font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Go to</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </InfoWindow>
            )}

            <MapRouteOverlay
              origin={userLocation}
              destination={routeDest}
              onClear={() => setRouteDest(null)}
            />
          </GoogleMap>
        </APIProvider>
      )}

      {/* Top-Left Map Quick Actions + Floating Emergency Button */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => detectCurrentPosition(false)}
          className="akrmna-gold-container px-3 py-2 rounded-xl text-xs font-semibold shadow-md flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5 akrmna-gold-text-accent" />
          <span>My Location</span>
        </button>

        <button
          type="button"
          onClick={() => setEmergencyOpen((o) => !o)}
          className="bg-red-600 hover:bg-red-700 text-white border border-red-400 px-3.5 py-2 rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-white" />
          <span>Emergency SOS</span>
        </button>

        <div className="akrmna-gold-surface px-3 py-2 rounded-xl text-xs font-medium shadow-md hidden sm:flex items-center gap-2">
          <Compass className="w-3.5 h-3.5 akrmna-gold-text-accent" />
          <span className="font-mono-tabular font-bold">{filteredPins.length}</span>
          <span>Active Map Markers</span>
        </div>
      </div>

      {/* Emergency Drawer */}
      {emergencyOpen && (
        <div className="akrmna-gold-container absolute top-16 left-4 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
              <h3 className="font-bold text-sm">Emergency Response ({activeUserCountry})</h3>
            </div>
            <button
              type="button"
              onClick={() => setEmergencyOpen(false)}
              className="p-1 rounded hover:bg-[#b8923a]/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center mb-3">
            <a
              href={`tel:${emergencyNums.police}`}
              className="akrmna-gold-subcard akrmna-gold-tab p-2 rounded-lg transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5 mx-auto text-red-600 dark:text-red-400 mb-1" />
              <div className="text-[11px] akrmna-gold-text-muted">Police</div>
              <div className="font-mono-tabular font-bold text-sm">{emergencyNums.police}</div>
            </a>
            <a
              href={`tel:${emergencyNums.ambulance}`}
              className="akrmna-gold-subcard akrmna-gold-tab p-2 rounded-lg transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5 mx-auto text-red-600 dark:text-red-400 mb-1" />
              <div className="text-[11px] akrmna-gold-text-muted">Ambulance</div>
              <div className="font-mono-tabular font-bold text-sm">{emergencyNums.ambulance}</div>
            </a>
            <a
              href={`tel:${emergencyNums.fire}`}
              className="akrmna-gold-subcard akrmna-gold-tab p-2 rounded-lg transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5 mx-auto text-red-600 dark:text-red-400 mb-1" />
              <div className="text-[11px] akrmna-gold-text-muted">Fire</div>
              <div className="font-mono-tabular font-bold text-sm">{emergencyNums.fire}</div>
            </a>
          </div>

          <button
            type="button"
            onClick={() => detectCurrentPosition(true)}
            className="w-full py-2 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 text-white" />
            <span>Pin & Share My Live Location</span>
          </button>

          {sharedEmergencyPin && (
            <div className="akrmna-gold-subcard mt-3 p-2.5 rounded-lg text-xs space-y-1.5">
              <p className="font-semibold">Shared Pin Coordinates:</p>
              <p className="font-mono-tabular text-[11px]">
                {sharedEmergencyPin.lat.toFixed(5)}, {sharedEmergencyPin.lng.toFixed(5)}
              </p>
              <input
                readOnly
                value={shareEmergencyUrl}
                onClick={(e) => e.currentTarget.select()}
                className="w-full px-2 py-1 text-[11px] font-mono-tabular rounded border"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shareEmergencyUrl);
                  setBannerMessage('Emergency location link copied to clipboard.');
                }}
                className="w-full akrmna-gold-btn py-1.5 rounded font-semibold cursor-pointer"
              >
                Copy Emergency Link
              </button>
            </div>
          )}
        </div>
      )}

      {/* Right-Sided Collapsible Floating Filters */}
      <div className="absolute top-4 right-4 z-20 flex items-start gap-2">
        <button
          type="button"
          onClick={() => setFiltersOpen((o) => !o)}
          className="akrmna-gold-container px-3 py-2 rounded-xl shadow-lg flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          title="Toggle Map Filters"
        >
          <Filter className="w-3.5 h-3.5 text-[#b58d3d]" />
          <span className="hidden sm:inline">{filtersOpen ? 'Hide Filters' : 'Filters'}</span>
          {filtersOpen ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        {filtersOpen && (
          <aside className="akrmna-gold-container w-80 max-w-[calc(100vw-4.5rem)] max-h-[calc(100vh-8rem)] overflow-y-auto rounded-xl p-4 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#b58d3d]/30 pb-2">
              <h3 className="font-cinzel text-sm font-bold">Map Parameters</h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedSections({
                    networking: true,
                    education: true,
                    technology: true,
                    entertainment: true,
                    healthcare: true,
                  });
                  setSelectedTechTypes({
                    ai_function: true,
                    engineering: true,
                  });
                  setHiddenGamePillars({});
                  setSortBy('newest');
                  setDatePreset('all');
                  setScopeFilter('all');
                  setCountryFilter('');
                  setCityFilter('');
                  setPersonFilterId('all');
                }}
                className="text-xs font-semibold akrmna-gold-text-accent hover:underline cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Sort By */}
            <div>
              <label className="block text-xs font-semibold mb-1.5">Sort Order</label>
              <div className="akrmna-gold-subcard grid grid-cols-2 gap-1.5 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSortBy('newest')}
                  className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    sortBy === 'newest' ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
                  }`}
                >
                  Newest
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('popular')}
                  className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    sortBy === 'popular' ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
                  }`}
                >
                  Most Popular
                </button>
              </div>
            </div>

            {/* Person / Creator Filter */}
            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1">
                <UserIcon className="w-3.5 h-3.5 akrmna-gold-text-accent" />
                <span>Filter by Person</span>
              </label>
              <select
                value={personFilterId}
                onChange={(e) => setPersonFilterId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border"
              >
                <option value="all">All Registered Members</option>
                {state.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.city}, {u.country})
                  </option>
                ))}
              </select>
              {personFilterId !== 'all' && (
                <button
                  type="button"
                  onClick={() => navigateToTarget({ section: 'profile', userId: personFilterId })}
                  className="mt-1.5 text-xs font-semibold akrmna-gold-text-accent hover:underline cursor-pointer"
                >
                  Open Selected Member Profile →
                </button>
              )}
            </div>

            {/* Domain Pillars & Pin Type Colors */}
            <div>
              <label className="block text-xs font-semibold mb-1.5">Platform Domains & Pin Colors</label>
              <div className="space-y-1.5 text-xs">
                {[
                  { key: 'networking', label: '1. Networking (Limitless)', hex: PIN_TYPE_COLORS.networking.hex },
                  { key: 'education', label: '2. Education (Tree of Knowledge)', hex: PIN_TYPE_COLORS.education.hex },
                  { key: 'technology', label: '3. Technology (Akrmna Building)', hex: null },
                  { key: 'entertainment', label: '4. Game of Life (10 Pillars)', hex: PIN_TYPE_COLORS.entertainment.hex },
                  { key: 'healthcare', label: '5. Healthcare & Doctors', hex: PIN_TYPE_COLORS.healthcare.hex },
                ].map((sec) => (
                  <div key={sec.key} className="space-y-1">
                    <label className="flex items-center justify-between cursor-pointer gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        {sec.hex ? (
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15 dark:border-white/25"
                            style={{ backgroundColor: sec.hex }}
                          />
                        ) : (
                          <span className="flex items-center shrink-0 -space-x-1">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25"
                              style={{ backgroundColor: PIN_TYPE_COLORS.ai_function.hex }}
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25"
                              style={{ backgroundColor: PIN_TYPE_COLORS.engineering.hex }}
                            />
                          </span>
                        )}
                        <span className="truncate">{sec.label}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedSections[sec.key])}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSelectedSections((prev) => ({ ...prev, [sec.key]: checked }));
                          if (sec.key === 'technology') {
                            setSelectedTechTypes({ ai_function: checked, engineering: checked });
                          }
                        }}
                        style={{ accentColor: sec.hex || '#b8923a' }}
                        className="w-4 h-4 shrink-0"
                      />
                    </label>

                    {sec.key === 'technology' && selectedSections.technology && (
                      <div className="pl-5 space-y-1 text-[11px] akrmna-gold-text-muted">
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: PIN_TYPE_COLORS.ai_function.hex }}
                            />
                            <span>AI Functions</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={selectedTechTypes.ai_function}
                            onChange={(e) =>
                              setSelectedTechTypes((prev) => ({ ...prev, ai_function: e.target.checked }))
                            }
                            className="accent-[#7c3aed]"
                          />
                        </label>
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: PIN_TYPE_COLORS.engineering.hex }}
                            />
                            <span>Physical Engineering</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={selectedTechTypes.engineering}
                            onChange={(e) =>
                              setSelectedTechTypes((prev) => ({ ...prev, engineering: e.target.checked }))
                            }
                            className="accent-[#ea580c]"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                ))}

                {/* Emergency SOS Pin Type Legend */}
                <div className="flex items-center justify-between pt-1 border-t border-[#b8923a]/20 text-[11px] akrmna-gold-text-muted">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0 bg-red-600 border border-white/40" />
                    <span>Emergency SOS Pin</span>
                  </span>
                  <span className="font-semibold text-red-600 dark:text-red-400">SOS</span>
                </div>
              </div>
            </div>

            {/* Game of Life 10 Pillar Visibility & Unique Colors */}
            {selectedSections.entertainment && (
              <div>
                <label className="block text-xs font-semibold mb-1.5">Game of Life 10 Pillars</label>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {GAME_PILLARS.map((gp) => {
                    const pColor = GAME_PILLAR_COLORS[gp.id] || PIN_TYPE_COLORS.entertainment.hex;
                    return (
                      <label key={gp.id} className="flex items-center gap-1.5 cursor-pointer truncate">
                        <input
                          type="checkbox"
                          checked={!hiddenGamePillars[gp.id]}
                          onChange={(e) =>
                            setHiddenGamePillars((prev) => ({
                              ...prev,
                              [gp.id]: !e.target.checked,
                            }))
                          }
                          style={{ accentColor: pColor }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: pColor }}
                        />
                        <span className="truncate">
                          {gp.id}. {gp.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Scope & Location */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold">Scope & Location</label>
              <select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value as typeof scopeFilter)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border"
              >
                <option value="all">All Scopes</option>
                <option value="individual">Individual</option>
                <option value="city">City</option>
                <option value="country">Country</option>
                <option value="global">Global</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={countryFilter}
                  onChange={(e) => setCountryFilter(e.target.value)}
                  placeholder="Country..."
                  className="px-2.5 py-1.5 text-xs rounded-lg border"
                />
                <input
                  type="text"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  placeholder="City..."
                  className="px-2.5 py-1.5 text-xs rounded-lg border"
                />
              </div>
            </div>

            {/* Date Filters */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold">Date Filter</label>
              <select
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value as DateFilterPreset)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="custom">Custom Range</option>
                <option value="ymd">Exact Year / Month / Day</option>
              </select>

              {datePreset === 'custom' && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="px-2 py-1 text-xs rounded border"
                  />
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="px-2 py-1 text-xs rounded border"
                  />
                </div>
              )}

              {datePreset === 'ymd' && (
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    placeholder="YYYY"
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="px-2 py-1 text-xs rounded border"
                  />
                  <input
                    type="text"
                    placeholder="MM"
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    className="px-2 py-1 text-xs rounded border"
                  />
                  <input
                    type="text"
                    placeholder="DD"
                    value={dayFilter}
                    onChange={(e) => setDayFilter(e.target.value)}
                    className="px-2 py-1 text-xs rounded border"
                  />
                </div>
              )}
            </div>

            {/* Matching Pin List Preview */}
            <div className="pt-2 border-t border-[#b58d3d]/30">
              <p className="text-xs font-semibold mb-2">
                Visible Pins ({filteredPins.length})
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {filteredPins.map((pin) => (
                  <button
                    key={`list-${pin.section}-${pin.id}`}
                    type="button"
                    onClick={() => navigateToTarget({ section: pin.section, itemId: pin.id })}
                    className="akrmna-gold-subcard akrmna-gold-tab w-full text-left p-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[11px] akrmna-gold-text-muted">
                      <span className="truncate font-semibold flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: pin.accentHex }}
                        />
                        <span className="truncate">{pin.pillarLabel}</span>
                      </span>
                      <span className="font-mono-tabular shrink-0">
                        {haversineKm(userLocation.lat, userLocation.lng, pin.lat, pin.lng)} km
                      </span>
                    </div>
                    <p className="text-xs font-bold truncate mt-0.5">{pin.title}</p>
                  </button>
                ))}
                {filteredPins.length === 0 && (
                  <p className="text-xs akrmna-gold-text-muted">No pins match current filters.</p>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

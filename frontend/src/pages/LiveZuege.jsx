import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const LIVE_API_BASE = '/api/live-zuege';

const EUROPE_PROVIDERS = [
  { id: 'finland-cargo', label: 'Cargo Finnland · echte Frachtdaten', center: [63.25, 25.7], zoom: 5, detailProvider: 'digitraffic-cargo' },
  { id: 'germany', label: 'Deutschland', center: [51.16, 10.45], zoom: 6, stop: 'berlin-hbf' },
  { id: 'belgium', label: 'Belgien', center: [50.85, 4.35], zoom: 8 },
  { id: 'switzerland', label: 'Schweiz', center: [46.82, 8.23], zoom: 7 },
  { id: 'netherlands', label: 'Niederlande', center: [52.13, 5.29], zoom: 7 },
  { id: 'austria', label: 'Österreich', center: [47.52, 14.55], zoom: 7 },
  { id: 'france', label: 'Frankreich', center: [46.6, 2.4], zoom: 6 },
  { id: 'italy', label: 'Italien', center: [42.8, 12.6], zoom: 6 },
  { id: 'spain', label: 'Spanien', center: [40.4, -3.7], zoom: 6 },
  { id: 'denmark', label: 'Dänemark', center: [56.1, 10.0], zoom: 7 },
  { id: 'norway', label: 'Norwegen', center: [61.0, 8.0], zoom: 5 },
  { id: 'sweden', label: 'Schweden', center: [62.0, 15.0], zoom: 5 },
  { id: 'poland', label: 'Polen', center: [52.0, 19.1], zoom: 6 },
  { id: 'czech-republic', label: 'Tschechien', center: [49.8, 15.5], zoom: 7 },
  { id: 'hungary', label: 'Ungarn', center: [47.16, 19.5], zoom: 7 },
  { id: 'ireland', label: 'Irland', center: [53.35, -6.26], zoom: 7 },
  { id: 'finland', label: 'Finnland · alle Züge', center: [63.25, 25.7], zoom: 5, detailProvider: 'digitraffic' },
];

const INFRASTRUCTURE_LAYERS = [
  { id: 'standard', label: 'Gleise & Betriebsstellen', color: '#334155', opacity: 0.72 },
  { id: 'electrification', label: 'Elektrifizierung', color: '#0f766e', opacity: 0.70 },
  { id: 'maxspeed', label: 'Max. Geschwindigkeit', color: '#b45309', opacity: 0.70 },
  { id: 'gauge', label: 'Spurweite', color: '#7c3aed', opacity: 0.70 },
  { id: 'signals', label: 'Signale & Sicherung', color: '#dc2626', opacity: 0.70 },
];

const formatTime = (value) => {
  if (!value) return '–';
  return new Date(value).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
};

const formatDateTime = (value) => {
  if (!value) return '–';
  return new Date(value).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const rowTime = (row) => row?.actualTime || row?.liveEstimateTime || row?.scheduledTime;

const compactName = (value) => {
  if (!value) return '–';
  return String(value).replace(/,?\s*(Bahnhof|Hauptbahnhof)$/i, '').trim();
};

const normalizeExternalTrain = (train) => ({
  id: train.id || `${train.country}-${train.trainCode}-${train.scheduledDep}`,
  provider: 'trainstracking',
  trainNumber: train.trainCode || train.id,
  displayCode: train.trainCode || train.id,
  name: train.name || train.trainCode || 'Zug',
  status: train.status || 'unknown',
  lat: train.lat === null || train.lat === undefined ? null : Number(train.lat),
  lng: train.lng === null || train.lng === undefined ? null : Number(train.lng),
  speed: train.speed,
  delay: train.delay ?? 0,
  platform: train.platform || '',
  from: train.from || '',
  to: train.to || train.direction || '',
  nextStation: train.nextStation || train.direction || '',
  direction: train.direction || train.to || '',
  scheduledDep: train.scheduledDep || '',
  country: train.country || '',
  lastUpdated: train.lastUpdated,
  hasGps: train.lat !== null
    && train.lat !== undefined
    && train.lng !== null
    && train.lng !== undefined
    && Number.isFinite(Number(train.lat))
    && Number.isFinite(Number(train.lng)),
});

const normalizeDigitrafficTrain = (train) => {
  const coords = train.location?.coordinates || [];
  const lat = coords.length >= 2 ? Number(coords[1]) : null;
  const lng = coords.length >= 2 ? Number(coords[0]) : null;
  return {
    id: `fi-${train.trainNumber}-${train.departureDate}`,
    provider: 'digitraffic',
    trainNumber: train.trainNumber,
    displayCode: `VR ${train.trainNumber}`,
    name: `VR ${train.trainNumber}`,
    status: Number(train.speed) > 0 ? 'running' : 'stopped',
    lat,
    lng,
    speed: train.speed,
    accuracy: train.accuracy,
    delay: 0,
    platform: '',
    from: '',
    to: '',
    nextStation: '',
    direction: '',
    departureDate: train.departureDate,
    country: 'finland',
    lastUpdated: train.timestamp,
    hasGps: Number.isFinite(lat) && Number.isFinite(lng),
  };
};

const normalizeDigitrafficCargoTrain = (train) => {
  const coords = train.location?.location?.coordinates || [];
  const lat = coords.length >= 2 ? Number(coords[1]) : null;
  const lng = coords.length >= 2 ? Number(coords[0]) : null;
  const firstDeparture = train.timeTableRows?.find((row) => row.type === 'DEPARTURE' && row.trainStopping);
  const lastArrival = [...(train.timeTableRows || [])].reverse().find((row) => row.type === 'ARRIVAL' && row.trainStopping);
  const nextRow = (train.timeTableRows || []).find((row) => {
    const time = new Date(rowTime(row)).getTime();
    return Number.isFinite(time) && time > Date.now() && row.trainStopping;
  });

  return {
    id: `fi-cargo-${train.trainNumber}-${train.departureDate}`,
    provider: 'digitraffic-cargo',
    trainNumber: train.trainNumber,
    displayCode: `${train.trainType || 'T'} ${train.trainNumber}`,
    name: `Cargo ${train.trainNumber}`,
    status: train.cancelled ? 'cancelled' : train.runningCurrently ? 'running' : 'scheduled',
    lat,
    lng,
    speed: train.location?.speed,
    accuracy: train.location?.accuracy,
    delay: nextRow?.differenceInMinutes ?? 0,
    platform: nextRow?.commercialTrack || firstDeparture?.commercialTrack || '',
    from: firstDeparture?.stationShortCode || '',
    to: lastArrival?.stationShortCode || '',
    nextStation: nextRow?.stationShortCode || '',
    direction: lastArrival?.stationShortCode || '',
    scheduledDep: formatTime(rowTime(firstDeparture)),
    scheduledArr: formatTime(rowTime(lastArrival)),
    departureDate: train.departureDate,
    country: 'finland',
    category: train.trainCategory,
    trainType: train.trainType,
    runningCurrently: train.runningCurrently,
    cancelled: train.cancelled,
    timeTableRows: train.timeTableRows || [],
    lastUpdated: train.location?.timestamp || null,
    hasGps: Number.isFinite(lat) && Number.isFinite(lng),
  };
};

const normalizeStops = (rows, stationByCode) => {
  const grouped = new Map();

  rows
    .filter((row) => row.trainStopping || row.commercialStop)
    .forEach((row) => {
      if (!grouped.has(row.stationShortCode)) {
        grouped.set(row.stationShortCode, {
          code: row.stationShortCode,
          name: stationByCode[row.stationShortCode]?.stationName || row.stationShortCode,
          lat: stationByCode[row.stationShortCode]?.latitude,
          lng: stationByCode[row.stationShortCode]?.longitude,
          arrival: null,
          departure: null,
          track: row.commercialTrack || '',
          delay: row.differenceInMinutes ?? 0,
          cancelled: row.cancelled,
        });
      }

      const stop = grouped.get(row.stationShortCode);
      if (row.type === 'ARRIVAL') stop.arrival = row;
      if (row.type === 'DEPARTURE') stop.departure = row;
      if (row.commercialTrack) stop.track = row.commercialTrack;
      if (row.differenceInMinutes !== undefined) stop.delay = row.differenceInMinutes;
      if (row.cancelled) stop.cancelled = true;
    });

  return Array.from(grouped.values());
};

const findCurrentSegment = (stops) => {
  const now = Date.now();
  const timedStops = stops
    .map((stop) => ({ ...stop, time: new Date(rowTime(stop.departure || stop.arrival)).getTime() }))
    .filter((stop) => Number.isFinite(stop.time));

  if (!timedStops.length) return { previous: null, next: null };
  const nextIndex = timedStops.findIndex((stop) => stop.time > now);
  if (nextIndex === -1) return { previous: timedStops[timedStops.length - 1], next: null };
  return { previous: timedStops[Math.max(0, nextIndex - 1)], next: timedStops[nextIndex] };
};

function LiveTrainMap({ trains, selectedTrain, routeStops, leafletLoaded, provider, infrastructureLayers = [], onSelectTrain }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const layersRef = useRef([]);

  useEffect(() => {
    if (!leafletLoaded || !window.L || !mapRef.current) return;

    const L = window.L;
    if (!mapInstance.current) {
      mapInstance.current = L.map(mapRef.current, { zoomControl: true, attributionControl: false }).setView(provider.center, provider.zoom);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(mapInstance.current);
    }

    const map = mapInstance.current;
    setTimeout(() => map.invalidateSize(), 0);
    layersRef.current.forEach((layer) => layer.remove());
    layersRef.current = [];

    const bounds = [];
    (infrastructureLayers || []).forEach((layerId) => {
      const config = INFRASTRUCTURE_LAYERS.find((layer) => layer.id === layerId);
      if (!config) return;

      layersRef.current.push(L.tileLayer(`https://tiles.openrailwaymap.org/${config.id}/{z}/{x}/{y}.png`, {
        maxZoom: 19,
        tileSize: 256,
        opacity: config.opacity,
        attribution: 'Rail infrastructure © OpenRailwayMap contributors, © OpenStreetMap contributors',
      }).addTo(map));
    });

    const trainIcon = (train, active) => L.divIcon({
      className: '',
      html: `
        <div class="live-train-marker${active ? ' active' : ''}">
          <i class="bi bi-train-front"></i>
          <span>${train.displayCode}</span>
        </div>
      `,
      iconSize: [active ? 66 : 52, active ? 30 : 25],
      iconAnchor: [active ? 33 : 26, active ? 15 : 12],
    });

    trains.filter((train) => train.hasGps).forEach((train) => {
      const point = [Number(train.lat), Number(train.lng)];
      bounds.push(point);
      const active = train.id === selectedTrain?.id;
      const marker = L.marker(point, { icon: trainIcon(train, active), zIndexOffset: active ? 1000 : 0 })
        .bindTooltip(`${train.displayCode} · ${train.to || train.nextStation || 'Richtung unbekannt'}`, { direction: 'top' })
        .on('click', () => onSelectTrain(train.id));
      layersRef.current.push(marker.addTo(map));
    });

    const routePoints = routeStops.filter((stop) => stop.lat && stop.lng).map((stop) => [stop.lat, stop.lng]);
    if (routePoints.length > 1) {
      routePoints.forEach((point) => bounds.push(point));
      layersRef.current.push(L.polyline(routePoints, {
        color: '#fff',
        weight: 7,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map));
      layersRef.current.push(L.polyline(routePoints, {
        color: '#2f5f8f',
        weight: 3,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map));
    }

    routeStops.forEach((stop, index) => {
      if (!stop.lat || !stop.lng) return;
      const isEnd = index === 0 || index === routeStops.length - 1;
      const dot = L.divIcon({
        className: '',
        html: `<span class="live-stop-dot${isEnd ? ' endpoint' : ''}"></span>`,
        iconSize: [isEnd ? 12 : 8, isEnd ? 12 : 8],
        iconAnchor: [isEnd ? 6 : 4, isEnd ? 6 : 4],
      });
      layersRef.current.push(L.marker([stop.lat, stop.lng], { icon: dot })
        .bindTooltip(`${stop.name} · ${formatTime(rowTime(stop.arrival || stop.departure))}`, { direction: 'top' })
        .addTo(map));
    });

    if (selectedTrain?.hasGps) {
      map.setView([Number(selectedTrain.lat), Number(selectedTrain.lng)], Math.max(provider.zoom, 7), { animate: true });
    } else if (bounds.length > 1) {
      try { map.fitBounds(bounds, { padding: [34, 34] }); } catch (e) { /* no-op */ }
    } else {
      map.setView(provider.center, provider.zoom);
    }
  }, [leafletLoaded, trains, selectedTrain, routeStops, provider, infrastructureLayers, onSelectTrain]);

  return <div ref={mapRef} className="live-trains-map" />;
}

export default function LiveZuege() {
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [providerId, setProviderId] = useState('finland-cargo');
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [trainDetails, setTrainDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [infrastructureLayers, setInfrastructureLayers] = useState(['standard']);

  const provider = useMemo(() => EUROPE_PROVIDERS.find((item) => item.id === providerId) || EUROPE_PROVIDERS[0], [providerId]);

  const toggleInfrastructureLayer = (layerId) => {
    setInfrastructureLayers((current) => (
      current.includes(layerId)
        ? current.filter((id) => id !== layerId)
        : [...current, layerId]
    ));
  };

  useEffect(() => {
    if (window.L) { setLeafletLoaded(true); return; }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => setLeafletLoaded(true);
    document.head.appendChild(script);
  }, []);

  const stationByCode = useMemo(() => stations.reduce((acc, station) => {
    acc[station.stationShortCode] = station;
    return acc;
  }, {}), [stations]);

  const selectedTrain = useMemo(() => trains.find((train) => train.id === selectedId) || null, [trains, selectedId]);

  const routeStops = useMemo(() => (
    (selectedTrain?.timeTableRows || trainDetails?.timeTableRows)
      ? normalizeStops(selectedTrain?.timeTableRows || trainDetails.timeTableRows, stationByCode)
      : []
  ), [selectedTrain, trainDetails, stationByCode]);

  const visibleStops = useMemo(() => routeStops.filter((stop) => {
    const row = stop.arrival || stop.departure;
    return row?.commercialStop || stop.lat;
  }), [routeStops]);

  const currentSegment = useMemo(() => findCurrentSegment(routeStops), [routeStops]);

  const visibleTrains = useMemo(() => {
    const term = query.trim().toLowerCase();
    const sorted = [...trains].sort((a, b) => String(a.displayCode).localeCompare(String(b.displayCode), 'de', { numeric: true }));
    if (!term) return sorted.slice(0, 140);
    return sorted
      .filter((train) => [train.displayCode, train.name, train.from, train.to, train.nextStation].some((value) => String(value || '').toLowerCase().includes(term)))
      .slice(0, 140);
  }, [trains, query]);

  const loadLiveData = useCallback(async () => {
    setLoading(true);
    setError('');
    setTrainDetails(null);
    try {
      if (provider.detailProvider === 'digitraffic') {
        const res = await fetch(`${LIVE_API_BASE}/finland`);
        if (!res.ok) throw new Error(`Live-Positionen konnten nicht geladen werden (${res.status})`);
        const { locations: locationsData, stations: stationsData } = await res.json();
        const normalized = locationsData.map(normalizeDigitrafficTrain).filter((train) => train.hasGps);
        setStations(stationsData);
        setTrains(normalized);
        setSelectedId(normalized[0]?.id || '');
        return;
      }

      if (provider.detailProvider === 'digitraffic-cargo') {
        const res = await fetch(`${LIVE_API_BASE}/finland-cargo`);
        if (!res.ok) throw new Error(`Cargo-Daten konnten nicht geladen werden (${res.status})`);
        const data = await res.json();
        const stationMap = (data.stations || []).reduce((acc, station) => {
          acc[station.stationShortCode] = station;
          return acc;
        }, {});
        const normalized = (data.trains || []).map(normalizeDigitrafficCargoTrain);
        normalized.forEach((train) => {
          train.from = stationMap[train.from]?.stationName || train.from;
          train.to = stationMap[train.to]?.stationName || train.to;
          train.nextStation = stationMap[train.nextStation]?.stationName || train.nextStation;
          train.direction = stationMap[train.direction]?.stationName || train.direction;
        });
        setStations(data.stations || []);
        setTrains(normalized);
        setSelectedId(normalized.find((train) => train.hasGps)?.id || normalized[0]?.id || '');
        return;
      }

      const params = new URLSearchParams({ source: provider.id });
      if (provider.stop) params.set('stop', provider.stop);
      const res = await fetch(`${LIVE_API_BASE}/europe?${params.toString()}`);
      if (!res.ok) throw new Error(`Europäische Live-Daten konnten nicht geladen werden (${res.status})`);
      const data = await res.json();
      const normalized = (data.trains || []).map(normalizeExternalTrain);
      setStations([]);
      setTrains(normalized);
      setSelectedId(normalized.find((train) => train.hasGps)?.id || normalized[0]?.id || '');
    } catch (err) {
      setTrains([]);
      setSelectedId('');
      setError(err.message || 'Live-Daten konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [provider]);

  useEffect(() => { loadLiveData(); }, [loadLiveData]);

  useEffect(() => {
    if (!selectedTrain || selectedTrain.provider !== 'digitraffic') {
      setTrainDetails(null);
      return;
    }

    let cancelled = false;
    const loadDetails = async () => {
      setDetailsLoading(true);
      try {
        const res = await fetch(`${LIVE_API_BASE}/finland/${selectedTrain.departureDate}/${selectedTrain.trainNumber}`);
        if (!res.ok) throw new Error('Details konnten nicht geladen werden.');
        const data = await res.json();
        if (!cancelled) setTrainDetails(Array.isArray(data) ? data[0] : null);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Zugdetails konnten nicht geladen werden.');
          setTrainDetails(null);
        }
      } finally {
        if (!cancelled) setDetailsLoading(false);
      }
    };

    loadDetails();
    return () => { cancelled = true; };
  }, [selectedTrain]);

  const from = visibleStops[0] || { name: selectedTrain?.from };
  const to = visibleStops[visibleStops.length - 1] || { name: selectedTrain?.to };
  const gpsCount = trains.filter((train) => train.hasGps).length;
  const delayedCount = trains.filter((train) => Number(train.delay) > 0).length;
  const runningCount = trains.filter((train) => train.status === 'running' || Number(train.speed) > 0).length;

  return (
    <div className="live-trains-page">
      <div className="page-header live-page-header">
        <div>
          <h1>Cargo Rail Monitor Europa</h1>
          <p>Frachtzüge, Transportstatus, Route, Stopps und Live-Positionen je nach verfügbarer offener Datenquelle</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={loadLiveData} disabled={loading}>
          <i className={`bi ${loading ? 'bi-arrow-repeat' : 'bi-arrow-clockwise'}`} />
          Aktualisieren
        </button>
      </div>

      <div className="live-api-note compact">
        <i className="bi bi-info-circle" />
        Cargo-Hinweis: echte offene Frachtzugdaten sind in Europa nur begrenzt verfügbar. Die Standardansicht nutzt Digitraffic Cargo-Daten. Die Karte enthält zusätzlich europaweite OpenRailwayMap-Infrastruktur-Layer aus OpenStreetMap.
      </div>

      {error && <div className="alert alert-danger live-alert">{error}</div>}

      <div className="svc-stats live-stats">
        <div className="svc-stat">
          <span className="svc-stat-icon" style={{ background: '#e8f0f8', color: '#2f5f8f' }}><i className="bi bi-train-front" /></span>
          <div><div className="svc-stat-label">Cargo-Züge</div><div className="svc-stat-value">{trains.length}</div></div>
        </div>
        <div className="svc-stat">
          <span className="svc-stat-icon" style={{ background: '#e6f4ec', color: '#198754' }}><i className="bi bi-geo-alt" /></span>
          <div><div className="svc-stat-label">Mit Position</div><div className="svc-stat-value">{gpsCount}</div></div>
        </div>
        <div className="svc-stat">
          <span className="svc-stat-icon" style={{ background: '#f7efe2', color: '#b88746' }}><i className="bi bi-clock-history" /></span>
          <div><div className="svc-stat-label">Verspätet</div><div className="svc-stat-value">{delayedCount}</div></div>
        </div>
        <div className="svc-stat">
          <span className="svc-stat-icon" style={{ background: '#ece8ff', color: '#6d4aff' }}><i className="bi bi-broadcast" /></span>
          <div><div className="svc-stat-label">In Fahrt</div><div className="svc-stat-value">{runningCount}</div></div>
        </div>
      </div>

      <div className="live-trains-layout">
        <div className="live-trains-side">
          <div className="card">
            <div className="card-header compact-header">
              <span className="card-title"><i className="bi bi-ui-checks-grid" /> Auswahl</span>
              <span className="badge badge-blue">{provider.label}</span>
            </div>
            <div className="card-body live-selector-body compact-body">
              <div className="form-group">
                <label>Land / Cargo-Datenquelle</label>
                <select className="filter-select" value={providerId} onChange={(event) => setProviderId(event.target.value)}>
                  {EUROPE_PROVIDERS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Cargo-Transport / Zug</label>
                <select className="filter-select" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={loading || !visibleTrains.length}>
                  {visibleTrains.map((train) => (
                    <option key={train.id} value={train.id}>
                      {train.displayCode} · {compactName(train.from)} → {compactName(train.to || train.direction)}{train.category ? ` · ${train.category}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="svc-search live-search">
                <i className="bi bi-search" />
                <input placeholder="Zug, Ziel, Station filtern…" value={query} onChange={(event) => setQuery(event.target.value)} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header compact-header">
              <span className="card-title"><i className="bi bi-layers" /> Infrastruktur Europa</span>
              <span className="badge badge-gray">OpenRailwayMap</span>
            </div>
            <div className="card-body compact-body">
              <div className="infra-layer-list">
                {INFRASTRUCTURE_LAYERS.map((layer) => (
                  <label key={layer.id} className="infra-layer-option">
                    <input
                      type="checkbox"
                      checked={infrastructureLayers.includes(layer.id)}
                      onChange={() => toggleInfrastructureLayer(layer.id)}
                    />
                    <span className="infra-layer-swatch" style={{ background: layer.color }} />
                    <span>{layer.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="card live-telemetry-card">
            <div className="card-header compact-header">
              <span className="card-title"><i className="bi bi-activity" /> Telemetrie</span>
              {detailsLoading && <span className="badge badge-gray">Lädt…</span>}
            </div>
            <div className="card-body compact-body">
              {selectedTrain ? (
                <>
                  <div className="live-train-title">
                    <div>
                      <span>Zug</span>
                      <strong>{selectedTrain.displayCode}</strong>
                    </div>
                    <span className={`badge ${selectedTrain.status === 'running' || Number(selectedTrain.speed) > 0 ? 'badge-green' : 'badge-gray'}`}>
                      {selectedTrain.status === 'running' || Number(selectedTrain.speed) > 0 ? 'Live' : selectedTrain.status}
                    </span>
                  </div>
                  <div className="live-telemetry-grid">
                    <div><span>Position</span><strong>{selectedTrain.hasGps ? `${Number(selectedTrain.lat).toFixed(4)}, ${Number(selectedTrain.lng).toFixed(4)}` : 'nicht verfügbar'}</strong></div>
                    <div><span>Speed</span><strong>{selectedTrain.speed !== undefined ? `${Math.round(selectedTrain.speed || 0)} km/h` : '–'}</strong></div>
                    <div><span>Verspätung</span><strong>{Number(selectedTrain.delay) ? `${selectedTrain.delay} min` : 'pünktlich / –'}</strong></div>
                    <div><span>Typ</span><strong>{selectedTrain.category || selectedTrain.trainType || '–'}</strong></div>
                    <div><span>Abfahrt</span><strong>{selectedTrain.scheduledDep || formatTime(selectedTrain.lastUpdated)}</strong></div>
                    <div><span>Update</span><strong>{formatDateTime(selectedTrain.lastUpdated)}</strong></div>
                  </div>
                  <div className="live-route-summary">
                    <div><span>Richtung</span><strong>{compactName(selectedTrain.from || from?.name)} <i className="bi bi-arrow-right" /> {compactName(selectedTrain.to || selectedTrain.direction || to?.name)}</strong></div>
                    <div><span>Nächster Betriebspunkt</span><strong>{compactName(selectedTrain.nextStation || currentSegment.next?.name || '–')}</strong></div>
                  </div>
                </>
              ) : (
                <div className="empty-state" style={{ padding: 16 }}>
                  <i className="bi bi-train-front empty-icon" />
                  <h3>Kein Zug ausgewählt</h3>
                </div>
              )}
            </div>
          </div>

          <div className="card live-stops-card">
            <div className="card-header compact-header">
              <span className="card-title"><i className="bi bi-signpost" /> Transportweg & Betriebspunkte</span>
              <span className="badge badge-gray">{visibleStops.length || (selectedTrain ? 'Basis' : 0)}</span>
            </div>
            <div className="live-stop-list">
              {visibleStops.length === 0 && selectedTrain && (
                <div className="live-basic-route">
                  <div><span>Von</span><strong>{compactName(selectedTrain.from)}</strong></div>
                  <div><span>Nach</span><strong>{compactName(selectedTrain.to || selectedTrain.direction)}</strong></div>
                  <div><span>Nächster Punkt</span><strong>{compactName(selectedTrain.nextStation)}</strong></div>
                  <p>Dieser Provider liefert aktuell keine vollständige Cargo-Stop-Liste über den öffentlichen Endpoint.</p>
                </div>
              )}
              {visibleStops.length === 0 && !selectedTrain && (
                <div className="empty-state" style={{ padding: 20 }}>
                  <i className="bi bi-map empty-icon" />
                  <h3>Keine Route geladen</h3>
                </div>
              )}
              {visibleStops.map((stop, index) => (
                <div key={`${stop.code}-${index}`} className={`live-stop${stop.cancelled ? ' cancelled' : ''}`}>
                  <span className="live-stop-index">{index + 1}</span>
                  <div className="live-stop-main">
                    <strong>{stop.name}</strong>
                    <span>{stop.code}{stop.track ? ` · Gleis ${stop.track}` : ''}</span>
                  </div>
                  <div className="live-stop-times">
                    <span>An {formatTime(rowTime(stop.arrival))}</span>
                    <span>Ab {formatTime(rowTime(stop.departure))}</span>
                  </div>
                  <span className={`badge ${Number(stop.delay) > 3 ? 'badge-yellow' : 'badge-green'}`}>
                    {Number(stop.delay) ? `${stop.delay} min` : 'ok'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card live-map-card">
          <div className="card-header compact-header">
            <span className="card-title"><i className="bi bi-map" /> Cargo-Karte</span>
            <div className="route-legend">
              <span><i className="route-legend-dot" style={{ background: '#198754' }} /> Live-Position</span>
              <span><i className="route-legend-dot" style={{ background: '#b88746' }} /> Auswahl</span>
              <span><i className="route-legend-dot" style={{ background: '#2f5f8f' }} /> Detailroute</span>
            </div>
          </div>
          <div className="live-map-wrap">
            {leafletLoaded ? (
              <LiveTrainMap
                trains={visibleTrains}
                selectedTrain={selectedTrain}
                routeStops={routeStops}
                leafletLoaded={leafletLoaded}
                provider={provider}
                infrastructureLayers={infrastructureLayers}
                onSelectTrain={setSelectedId}
              />
            ) : (
              <div className="route-map-loading"><span className="builder-spinner" /> Karte wird geladen…</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

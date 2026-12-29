/**
 * Parser untuk file ekspor Google Maps Timeline:
 * 1. Format baru On-Device (`Timeline.json` -> `semanticSegments`)
 * 2. Format Google Takeout (`Semantic Location History` -> `timelineObjects`)
 * 3. Format Google Takeout Mentah (`Records.json` / `Location History.json` -> `locations`)
 */

function parseLatLngString(str) {
  if (!str || typeof str !== 'string') return null;
  const cleaned = str.replace(/°/g, '').trim();
  const parts = cleaned.split(',').map((p) => Number(p.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return { lat: parts[0], lng: parts[1] };
  }
  return null;
}

function haversineKm(a, b) {
  if (!a || !b) return 0;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function toLocalDateAndTime(isoStr) {
  if (!isoStr) return { date: null, time: '' };
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return { date: null, time: '' };
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}` };
}

function ensureDayBucket(map, tanggal) {
  if (!map.has(tanggal)) {
    map.set(tanggal, {
      id: tanggal,
      tanggal,
      sumber: 'maps_timeline',
      jamMulai: '',
      jamSelesai: '',
      jarakKm: 0,
      jumlahPerjalanan: 0,
      titikLokasi: [],
      liveShareUrl: '',
      catatan: '',
    });
  }
  return map.get(tanggal);
}

function updateTimeBounds(bucket, timeStr) {
  if (!timeStr) return;
  if (!bucket.jamMulai || timeStr < bucket.jamMulai) bucket.jamMulai = timeStr;
  if (!bucket.jamSelesai || timeStr > bucket.jamSelesai) bucket.jamSelesai = timeStr;
}

export function parseGoogleTimelineJson(jsonText) {
  const data = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
  const dayMap = new Map();

  // 1. Format baru On-Device: semanticSegments
  if (Array.isArray(data?.semanticSegments)) {
    for (const seg of data.semanticSegments) {
      const start = toLocalDateAndTime(seg.startTime);
      const end = toLocalDateAndTime(seg.endTime);
      if (!start.date) continue;

      const bucket = ensureDayBucket(dayMap, start.date);
      updateTimeBounds(bucket, start.time);
      if (end.date === start.date) updateTimeBounds(bucket, end.time);

      if (seg.visit) {
        const coords = parseLatLngString(seg.visit?.topCandidate?.placeLocation?.latLng);
        const semanticType = seg.visit?.topCandidate?.semanticType || 'Singgah';
        if (coords && bucket.titikLokasi.length < 30) {
          bucket.titikLokasi.push({
            nama: semanticType === 'UNKNOWN' ? 'Titik Singgah' : semanticType,
            lat: Number(coords.lat.toFixed(6)),
            lng: Number(coords.lng.toFixed(6)),
            waktu: start.time,
            tipe: 'visit',
          });
        }
      }

      if (seg.activity) {
        bucket.jumlahPerjalanan += 1;
        const distM = Number(seg.activity.distanceMeters || 0);
        if (distM > 0) {
          bucket.jarakKm += distM / 1000;
        } else {
          const c1 = parseLatLngString(seg.activity?.start?.latLng);
          const c2 = parseLatLngString(seg.activity?.end?.latLng);
          bucket.jarakKm += haversineKm(c1, c2);
        }
      }
    }
  }

  // 2. Format Google Takeout: timelineObjects
  if (Array.isArray(data?.timelineObjects)) {
    for (const obj of data.timelineObjects) {
      if (obj.placeVisit) {
        const pv = obj.placeVisit;
        const start = toLocalDateAndTime(pv.duration?.startTimestamp);
        const end = toLocalDateAndTime(pv.duration?.endTimestamp);
        if (!start.date) continue;

        const bucket = ensureDayBucket(dayMap, start.date);
        updateTimeBounds(bucket, start.time);
        if (end.date === start.date) updateTimeBounds(bucket, end.time);

        const latE7 = pv.location?.latitudeE7;
        const lngE7 = pv.location?.longitudeE7;
        if (Number.isFinite(latE7) && Number.isFinite(lngE7) && bucket.titikLokasi.length < 30) {
          bucket.titikLokasi.push({
            nama: pv.location?.name || pv.location?.address || 'Titik Singgah',
            lat: Number((latE7 / 1e7).toFixed(6)),
            lng: Number((lngE7 / 1e7).toFixed(6)),
            waktu: start.time,
            tipe: 'visit',
          });
        }
      }

      if (obj.activitySegment) {
        const act = obj.activitySegment;
        const start = toLocalDateAndTime(act.duration?.startTimestamp);
        const end = toLocalDateAndTime(act.duration?.endTimestamp);
        if (!start.date) continue;

        const bucket = ensureDayBucket(dayMap, start.date);
        updateTimeBounds(bucket, start.time);
        if (end.date === start.date) updateTimeBounds(bucket, end.time);
        bucket.jumlahPerjalanan += 1;

        const distM = Number(act.distance || 0);
        if (distM > 0) {
          bucket.jarakKm += distM / 1000;
        } else if (act.startLocation && act.endLocation) {
          const c1 = {
            lat: act.startLocation.latitudeE7 / 1e7,
            lng: act.startLocation.longitudeE7 / 1e7,
          };
          const c2 = {
            lat: act.endLocation.latitudeE7 / 1e7,
            lng: act.endLocation.longitudeE7 / 1e7,
          };
          bucket.jarakKm += haversineKm(c1, c2);
        }
      }
    }
  }

  // 3. Format Google Takeout Mentah: locations (Records.json)
  if (Array.isArray(data?.locations)) {
    const prevByDay = new Map();
    for (const loc of data.locations) {
      if (!Number.isFinite(loc.latitudeE7) || !Number.isFinite(loc.longitudeE7)) continue;
      const dt = toLocalDateAndTime(loc.timestamp || Number(loc.timestampMs));
      if (!dt.date) continue;

      const bucket = ensureDayBucket(dayMap, dt.date);
      updateTimeBounds(bucket, dt.time);

      const cur = {
        lat: Number((loc.latitudeE7 / 1e7).toFixed(6)),
        lng: Number((loc.longitudeE7 / 1e7).toFixed(6)),
      };
      const prev = prevByDay.get(dt.date);
      if (prev) {
        const d = haversineKm(prev, cur);
        if (d > 0.05 && d < 120) {
          bucket.jarakKm += d;
        }
      }
      prevByDay.set(dt.date, cur);

      if (bucket.titikLokasi.length < 20) {
        const last = bucket.titikLokasi[bucket.titikLokasi.length - 1];
        if (!last || haversineKm(last, cur) >= 1.2) {
          bucket.titikLokasi.push({
            nama: `Titik ${bucket.titikLokasi.length + 1}`,
            lat: cur.lat,
            lng: cur.lng,
            waktu: dt.time,
            tipe: 'gps',
          });
          bucket.jumlahPerjalanan += 1;
        }
      }
    }
  }

  return Array.from(dayMap.values())
    .map((b) => {
      const firstStop = b.titikLokasi[0];
      const lastStop = b.titikLokasi[b.titikLokasi.length - 1];
      const uniqueNames = [...new Set(b.titikLokasi.map((s) => s.nama).filter(Boolean))];
      return {
        ...b,
        driverId: 'driver-utama',
        driverName: 'Pak Anang',
        startLocation: firstStop ? `${firstStop.nama} (${firstStop.lat}, ${firstStop.lng})` : '',
        endLocation: lastStop ? `${lastStop.nama} (${lastStop.lat}, ${lastStop.lng})` : '',
        routeSummary: uniqueNames.slice(0, 5).join(' → ') || `${b.titikLokasi.length} titik lokasi`,
        status: 'draft',
        jarakKm: Number(b.jarakKm.toFixed(1)),
        catatan: b.catatan || `${b.titikLokasi.length} titik lokasi dari Google Maps Timeline`,
      };
    })
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
}

/**
 * Parser CSV sederhana untuk ekspor lokasi / catatan perjalanan CSV.
 * Kolom yang dikenali (case-insensitive): tanggal/date, driver/nama, jam_mulai/start_time,
 * jam_selesai/end_time, start_location/lokasi_awal, end_location/lokasi_akhir,
 * jarak/distance_km, rute/route_summary, sumber/source, link/raw_location_link.
 */
export function parseTripsCsv(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
  const colIndex = (names) => headers.findIndex((h) => names.some((n) => h.includes(n)));

  const idxDate = colIndex(['trip_date', 'tanggal', 'date']);
  if (idxDate === -1) return [];

  const idxDriver = colIndex(['driver_name', 'driver', 'nama']);
  const idxStart = colIndex(['start_time', 'jam_mulai', 'mulai']);
  const idxEnd = colIndex(['end_time', 'jam_selesai', 'selesai']);
  const idxStartLoc = colIndex(['start_location', 'lokasi_awal', 'asal']);
  const idxEndLoc = colIndex(['end_location', 'lokasi_akhir', 'tujuan']);
  const idxDist = colIndex(['distance_km', 'jarak', 'km']);
  const idxRoute = colIndex(['route_summary', 'rute', 'ringkasan']);
  const idxSource = colIndex(['source', 'sumber']);
  const idxLink = colIndex(['raw_location_link', 'link', 'url', 'maps']);

  const trips = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const rawDate = cols[idxDate];
    if (!rawDate || !/^\d{4}-\d{2}-\d{2}/.test(rawDate)) continue;
    const tanggal = rawDate.slice(0, 10);

    const rawSource = idxSource !== -1 ? cols[idxSource].toLowerCase() : '';
    const sumber = rawSource.includes('family')
      ? 'family_link'
      : rawSource.includes('manual')
      ? 'manual'
      : 'maps_timeline';

    const startLocation = idxStartLoc !== -1 ? cols[idxStartLoc] : '';
    const endLocation = idxEndLoc !== -1 ? cols[idxEndLoc] : '';

    trips.push({
      id: `csv-${tanggal}-${i}`,
      driverId: 'driver-utama',
      driverName: (idxDriver !== -1 && cols[idxDriver]) || 'Pak Anang',
      tanggal,
      jamMulai: idxStart !== -1 ? cols[idxStart].slice(0, 5) : '',
      jamSelesai: idxEnd !== -1 ? cols[idxEnd].slice(0, 5) : '',
      startLocation,
      endLocation,
      jarakKm: idxDist !== -1 ? Number(cols[idxDist]) || 0 : 0,
      routeSummary:
        (idxRoute !== -1 && cols[idxRoute]) ||
        [startLocation, endLocation].filter(Boolean).join(' → '),
      sumber,
      status: 'draft',
      jumlahPerjalanan: 1,
      titikLokasi: [],
      liveShareUrl: idxLink !== -1 ? cols[idxLink] : '',
      catatan: 'Diimpor dari file CSV',
    });
  }

  return trips.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
}

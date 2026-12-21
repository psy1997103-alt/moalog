import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Specimen, SupportedLanguage } from '../types';
import {
  X,
  Search,
  Save,
  Trash2,
  Image as ImageIcon,
  MapPin,
  Crosshair,
  Loader2,
  FileText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import L from 'leaflet';
import { DEFAULT_NEUTRAL_CENTER } from '../data/communityMapData';
import { resolveRepresentativeIndex } from '../utils/representativePhoto';

interface EditSpecimenModalProps {
  specimen: Specimen;
  activeObsIndex?: number;
  initialTab?: 'location' | 'delete';
  language?: SupportedLanguage;
  onClose: () => void;
  onSave: (updated: Specimen) => void;
  onDeleteSpecimen?: (specimenId: string) => void;
  onDeleteObservation?: (specimenId: string, observationIndex: number) => void;
}

interface PlaceSearchCandidate {
  id: string;
  name: string;
  subtitle: string;
  lat: number;
  lng: number;
  city?: string;
  district?: string;
}

function resolveInitialLocation(specimen: Specimen) {
  const coord = specimen.locationCoord;
  if (typeof coord?.lat === 'number' && typeof coord?.lng === 'number') {
    return {
      name: coord.name || specimen.observations?.[0]?.location || '내 발견 위치',
      city: coord.city || '',
      district: coord.district || '',
      lat: coord.lat,
      lng: coord.lng,
    };
  }
  return {
    name: coord?.name || specimen.observations?.[0]?.location || '발견 위치 선택',
    city: coord?.city || '',
    district: coord?.district || '',
    lat: DEFAULT_NEUTRAL_CENTER.lat,
    lng: DEFAULT_NEUTRAL_CENTER.lng,
  };
}

export const EditSpecimenModal: React.FC<EditSpecimenModalProps> = ({
  specimen,
  activeObsIndex = 0,
  initialTab = 'location',
  language = 'ko',
  onClose,
  onSave,
  onDeleteSpecimen,
  onDeleteObservation,
}) => {
  const [activeTab, setActiveTab] = useState<'location' | 'delete'>(
    initialTab === 'delete' ? 'delete' : 'location'
  );

  // Location & Memo Picker States
  const initialLoc = useMemo(() => resolveInitialLocation(specimen), [specimen]);
  const [locName, setLocName] = useState<string>(initialLoc.name);
  const [locCity, setLocCity] = useState<string>(initialLoc.city);
  const [locDistrict, setLocDistrict] = useState<string>(initialLoc.district);
  const [locLat, setLocLat] = useState<number>(initialLoc.lat);
  const [locLng, setLocLng] = useState<number>(initialLoc.lng);
  const [obsMemo, setObsMemo] = useState<string>(
    () => specimen.observations?.[activeObsIndex]?.memo || ''
  );

  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<PlaceSearchCandidate[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);

  const miniMapContainerRef = useRef<HTMLDivElement>(null);
  const miniMapRef = useRef<L.Map | null>(null);
  const miniMarkerRef = useRef<L.Marker | null>(null);

  // Deletion confirm states
  const [confirmDeleteType, setConfirmDeleteType] = useState<'none' | 'single_image' | 'entire_specimen'>('none');
  const [targetObsIndexToDelete, setTargetObsIndexToDelete] = useState<number>(activeObsIndex);

  const reverseGeocodeCoord = async (lat: number, lng: number) => {
    setIsReverseGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=${encodeURIComponent(language || 'ko')}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const addr = data?.address || {};
      const isValidGeoToken = (v?: string) => {
        const t = (v || '').trim();
        return t.length > 1 && !/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(t);
      };
      const city = isValidGeoToken(addr.city)
        ? addr.city
        : isValidGeoToken(addr.province)
        ? addr.province
        : isValidGeoToken(addr.state)
        ? addr.state
        : isValidGeoToken(addr.county)
        ? addr.county
        : '';
      const district = [addr.borough, addr.suburb, addr.quarter, addr.town, addr.village].find((v) =>
        isValidGeoToken(v)
      ) || '';
      const poiName = [data?.name, addr.park, addr.leisure, addr.natural, addr.road, district, city].find((v) =>
        isValidGeoToken(v)
      ) || '';
      const readableLabel = [district, poiName && poiName !== district ? poiName : '']
        .filter(Boolean)
        .join(' ');
      if (isValidGeoToken(readableLabel)) setLocName(readableLabel);
      const cleanCity = city.replace(/특별시|광역시|특별자치시|도$/, '').trim();
      if (isValidGeoToken(cleanCity)) setLocCity(cleanCity);
      if (isValidGeoToken(district)) setLocDistrict(district);
    } catch {
      // Keep current name if reverse geocode fails
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  // Initialize / teardown mini Leaflet map when 'location' tab is active
  useEffect(() => {
    if (activeTab !== 'location') {
      if (miniMapRef.current) {
        miniMapRef.current.remove();
        miniMapRef.current = null;
        miniMarkerRef.current = null;
      }
      return;
    }

    if (!miniMapContainerRef.current || miniMapRef.current) return;

    const map = L.map(miniMapContainerRef.current, {
      center: [locLat, locLng],
      zoom: 15,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      html: `
        <div class="relative flex flex-col items-center">
          <div class="w-8 h-8 rounded-full bg-[#202320] text-white border-2 border-white shadow-lg flex items-center justify-center">
            <div class="w-2.5 h-2.5 rounded-full bg-[#c4eb43]"></div>
          </div>
          <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px] border-t-[#202320] -mt-[1px]"></div>
        </div>
      `,
      className: 'edit-location-pin',
      iconSize: [32, 39],
      iconAnchor: [16, 39],
    });

    const marker = L.marker([locLat, locLng], { icon: pinIcon, draggable: true }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setLocLat(pos.lat);
      setLocLng(pos.lng);
      reverseGeocodeCoord(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      setLocLat(lat);
      setLocLng(lng);
      marker.setLatLng([lat, lng]);
      reverseGeocodeCoord(lat, lng);
    });

    miniMapRef.current = map;
    miniMarkerRef.current = marker;

    setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      map.remove();
      miniMapRef.current = null;
      miniMarkerRef.current = null;
    };
  }, [activeTab]);

  // Sync pin position & pan map whenever coordinates update from search/hotspot/GPS
  useEffect(() => {
    if (miniMapRef.current && miniMarkerRef.current) {
      miniMarkerRef.current.setLatLng([locLat, locLng]);
      miniMapRef.current.panTo([locLat, locLng], { animate: true });
    }
  }, [locLat, locLng]);

  const handleSearchPlaces = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = placeQuery.trim();
    if (!q) {
      setPlaceResults([]);
      return;
    }

    setIsSearchingPlaces(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=${encodeURIComponent(language || 'ko')}&limit=6&q=${encodeURIComponent(q)}`
      );
      if (!res.ok) return;
      const items = await res.json();
      if (Array.isArray(items)) {
        const remoteMatches: PlaceSearchCandidate[] = items.map((item: any, idx: number) => {
          const parts = String(item.display_name || '')
            .split(',')
            .map((p) => p.trim())
            .filter(Boolean);
          const isValidPart = (v?: string) => {
            const t = (v || '').trim();
            return t.length > 1 && !/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(t);
          };
          const shortName = [item.name, parts[0], parts[1]].find((v) => isValidPart(v)) || '선택한 위치';
          const subtitle = parts.slice(0, 3).join(' · ');
          return {
            id: `nom-${item.place_id || idx}`,
            name: shortName,
            subtitle: subtitle || `${Number(item.lat).toFixed(4)}, ${Number(item.lon).toFixed(4)}`,
            lat: Number(item.lat),
            lng: Number(item.lon),
            city: parts.find((p) => /시$|도$|특별시|광역시/.test(p)) || parts[1] || '',
            district: parts.find((p) => /구$|군$|동$|읍$|면$/.test(p)) || '',
          };
        });
        setPlaceResults(remoteMatches.slice(0, 7));
      }
    } catch {
      // Ignore network errors on Nominatim lookup
    } finally {
      setIsSearchingPlaces(false);
    }
  };

  const handleSelectCandidateLocation = (cand: PlaceSearchCandidate) => {
    setLocName(cand.name);
    if (cand.city) setLocCity(cand.city.replace(/특별시|광역시|특별자치시|도$/, ''));
    if (cand.district) setLocDistrict(cand.district);
    setLocLat(cand.lat);
    setLocLng(cand.lng);
    miniMapRef.current?.setView([cand.lat, cand.lng], 15, { animate: true });
    setPlaceResults([]);
    setPlaceQuery('');
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) return;
    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocatingGps(false);
        const { latitude, longitude } = pos.coords;
        setLocLat(latitude);
        setLocLng(longitude);
        miniMapRef.current?.setView([latitude, longitude], 16, { animate: true });
        reverseGeocodeCoord(latitude, longitude);
      },
      () => {
        setIsLocatingGps(false);
      },
      { timeout: 6000, enableHighAccuracy: true }
    );
  };

  const handleSave = () => {
    const cleanLocName = locName.trim() || initialLoc.name;
    const oldLocName = specimen.locationCoord?.name;
    const updatedObservations = (specimen.observations || []).map((obs, idx) => {
      const nextLocation =
        idx === activeObsIndex || (oldLocName && obs.location === oldLocName)
          ? cleanLocName
          : obs.location;
      const nextMemo = idx === activeObsIndex ? obsMemo.trim() : obs.memo;
      return {
        ...obs,
        location: nextLocation,
        memo: nextMemo,
      };
    });

    const updated: Specimen = {
      ...specimen,
      observations: updatedObservations,
      locationCoord: {
        x: specimen.locationCoord?.x ?? 50,
        y: specimen.locationCoord?.y ?? 50,
        ...specimen.locationCoord,
        name: cleanLocName,
        city: locCity.trim() || specimen.locationCoord?.city || '서울',
        district: locDistrict.trim() || specimen.locationCoord?.district,
        lat: locLat,
        lng: locLng,
      },
    };

    onSave(updated);
    onClose();
  };

  const observations =
    specimen.observations && specimen.observations.length > 0
      ? specimen.observations
      : [
          {
            id: 'default-obs',
            photoUrl: specimen.originalImage || specimen.stickerImage || '',
            isRepresentative: true,
            date: '2026.08.14',
            time: '14:20',
            location: specimen.habitatType || '야외 서식지',
          },
        ];

  const repObsIndex = resolveRepresentativeIndex(observations, specimen.originalImage);

  const handleExecuteDeleteObservation = () => {
    if (onDeleteObservation) {
      onDeleteObservation(specimen.id, targetObsIndexToDelete);
    }
    setConfirmDeleteType('none');
    onClose();
  };

  const handleExecuteDeleteSpecimen = () => {
    if (onDeleteSpecimen) {
      onDeleteSpecimen(specimen.id);
    }
    setConfirmDeleteType('none');
    onClose();
  };

  return (
    <div
      id="edit-specimen-modal-backdrop"
      className="fixed inset-0 z-[65] bg-stone-950/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-[#F6F8F6] text-stone-900 rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[88vh] sm:max-h-[84vh] flex flex-col shadow-2xl overflow-hidden relative"
      >
        {/* Header */}
        <div className="p-4 bg-white flex items-center justify-between shrink-0 border-b border-stone-200/60">
          <div>
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <span>{specimen.koreanName} · 위치 및 기록 관리</span>
            </h3>
            <p className="text-[11px] text-stone-500 mt-0.5">
              발견 위치·관찰 메모 수정 또는 사진/도감 삭제를 관리합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full text-stone-400 hover:text-stone-900 hover:bg-stone-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-stone-200 bg-stone-50 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('location')}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border-b-2 ${
              activeTab === 'location'
                ? 'border-emerald-600 text-emerald-800 bg-white'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>위치 · 메모</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('delete')}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border-b-2 ${
              activeTab === 'delete'
                ? 'border-rose-600 text-rose-700 bg-white'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>삭제 관리</span>
          </button>
        </div>

        {/* TAB 1: DISCOVERY LOCATION & MEMO */}
        {activeTab === 'location' && (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5 scrollbar-thin">
              {/* Place Search Form */}
              <form onSubmit={handleSearchPlaces} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={placeQuery}
                    onChange={(e) => setPlaceQuery(e.target.value)}
                    placeholder="장소·주소 검색 (예: 서울숲, 양재천, 한강공원)"
                    className="w-full bg-white rounded-xl pl-8 pr-3 py-2.5 text-xs text-stone-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 border border-stone-200/80 shadow-2xs"
                  />
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
                <button
                  type="submit"
                  disabled={isSearchingPlaces}
                  className="px-3.5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60 flex items-center gap-1"
                >
                  {isSearchingPlaces ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '검색'}
                </button>
              </form>

              {/* Place Search Dropdown Results */}
              {placeResults.length > 0 && (
                <div className="bg-white rounded-2xl border border-stone-200 shadow-sm divide-y divide-stone-100 max-h-44 overflow-y-auto">
                  {placeResults.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => handleSelectCandidateLocation(cand)}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/60 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-stone-900 truncate">{cand.name}</div>
                        <div className="text-[11px] text-stone-500 truncate">{cand.subtitle}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Interactive Leaflet Map Picker */}
              <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-200 h-44 shadow-2xs">
                <div ref={miniMapContainerRef} className="w-full h-full z-0" />

                <button
                  type="button"
                  onClick={handleUseCurrentGps}
                  disabled={isLocatingGps}
                  className="absolute top-2.5 right-2.5 z-[400] px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-xs border border-stone-200 shadow-sm text-[11px] font-bold text-stone-800 flex items-center gap-1 hover:bg-white cursor-pointer"
                >
                  {isLocatingGps ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5 text-emerald-700" />
                  )}
                  <span>현재 위치</span>
                </button>

                <div className="absolute bottom-2 left-2.5 z-[400] px-2.5 py-1 rounded-lg bg-black/65 text-white text-[10px] font-medium pointer-events-none">
                  지도를 누르거나 핀을 끌어 위치를 조정하세요
                </div>
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  className="absolute bottom-2 right-2.5 z-[400] px-1.5 py-0.5 rounded bg-white/85 text-[9.5px] font-medium text-stone-700 hover:text-stone-950"
                >
                  © OpenStreetMap
                </a>
              </div>

              {/* Editable Place Name Label + Coordinate Info */}
              <div className="bg-white rounded-2xl p-3.5 border border-stone-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-stone-700" htmlFor="specimen-location-label">
                    도감 표시 장소 이름
                  </label>
                  <span className="text-[10px] text-stone-400 tabular-nums">
                    {isReverseGeocoding
                      ? '주소 불러오는 중...'
                      : `${locLat.toFixed(4)}, ${locLng.toFixed(4)}`}
                  </span>
                </div>
                <input
                  id="specimen-location-label"
                  type="text"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="예: 서울숲 습지생태원"
                  maxLength={40}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-stone-500 leading-relaxed">
                  도감의 발견 위치를 수정하면 탐험맵 핀과 이 도감으로 작성한 메모의 위치도 함께 맞춰져요.
                </p>
              </div>

              {/* Observation Memo Editor */}
              <div className="bg-white rounded-2xl p-3.5 border border-stone-200/80 space-y-2">
                <label className="text-[11px] font-bold text-stone-700 flex items-center gap-1.5" htmlFor="specimen-obs-memo">
                  <FileText className="w-3.5 h-3.5 text-emerald-700" />
                  <span>관찰 메모 (#{activeObsIndex + 1} 기록)</span>
                </label>
                <textarea
                  id="specimen-obs-memo"
                  rows={3}
                  value={obsMemo}
                  onChange={(e) => setObsMemo(e.target.value)}
                  maxLength={300}
                  placeholder="발견 당시 날씨, 행동, 특징 등 나만의 관찰 기록을 남겨 보세요."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-3 bg-white flex items-center gap-2 shrink-0 border-t border-stone-200/60">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs transition-colors cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-2 py-2.5 rounded-xl bg-stone-900 hover:bg-emerald-800 text-white font-bold text-xs transition-all shadow-md active:scale-98 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>변경사항 저장</span>
              </button>
            </div>
          </>
        )}

        {/* TAB 2: DELETION MANAGEMENT */}
        {activeTab === 'delete' && (
          <div className="flex-1 min-h-0 flex flex-col p-4 space-y-4 overflow-y-auto scrollbar-thin">
            {observations.length > 1 && (
              <div className="bg-white rounded-2xl p-3.5 border border-stone-200/80 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-stone-600" />
                    <span className="text-xs font-bold text-stone-900">
                      개별 사진 삭제 ({observations.length}장)
                    </span>
                  </div>
                  <span className="text-[10px] text-stone-400">사진별 🗑️ 아이콘 터치</span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {observations.map((obs, idx) => {
                    const isRep = idx === repObsIndex;
                    return (
                      <div
                        key={`icon-del-${obs.id || idx}`}
                        className="relative aspect-square rounded-xl overflow-hidden bg-stone-900 border border-stone-200 shadow-xs group"
                      >
                        <img
                          src={obs.photoUrl || specimen.originalImage || undefined}
                          alt=""
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        {isRep && (
                          <div className="absolute top-1 left-1 bg-amber-400 text-stone-950 text-[8px] font-black px-1 py-0.5 rounded shadow">
                            대표
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setTargetObsIndexToDelete(idx);
                            setConfirmDeleteType('single_image');
                          }}
                          className="absolute bottom-1 right-1 p-1.5 rounded-lg bg-rose-600/90 text-white flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
                          title="이 사진 삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-white" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl p-4 border border-rose-200/80 shadow-xs flex items-center justify-between">
              <div className="flex items-center gap-3 pr-2">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-stone-900">도감 전체 삭제</h4>
                  <p className="text-[10px] text-stone-400 mt-0.5">
                    '{specimen.koreanName}' 도감 및 모든 관찰 기록을 바로 삭제합니다
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmDeleteType('entire_specimen')}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-md transition-all active:scale-95 shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>전체 삭제</span>
              </button>
            </div>
          </div>
        )}

        {/* Confirmation Modal Overlay */}
        <AnimatePresence>
          {confirmDeleteType !== 'none' && (
            <div className="absolute inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4">
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-3xl max-w-xs w-full p-5 shadow-2xl text-center space-y-4"
              >
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                  <Trash2 className="w-6 h-6" />
                </div>

                <div>
                  <h4 className="text-sm font-bold text-stone-900">
                    {confirmDeleteType === 'single_image'
                      ? '사진 1장을 삭제할까요?'
                      : '도감 전체를 삭제할까요?'}
                  </h4>
                  <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                    {confirmDeleteType === 'single_image'
                      ? `선택한 #${targetObsIndexToDelete + 1}번 관찰 사진이 삭제됩니다.`
                      : `'${specimen.koreanName}' 도감과 모든 기록이 바로 삭제되며 복구할 수 없습니다.`}
                  </p>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteType('none')}
                    className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs transition-colors cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={
                      confirmDeleteType === 'single_image'
                        ? handleExecuteDeleteObservation
                        : handleExecuteDeleteSpecimen
                    }
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors shadow-md cursor-pointer"
                  >
                    삭제 확인
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

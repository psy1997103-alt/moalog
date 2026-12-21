import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import L from 'leaflet';
import { Specimen, SupportedLanguage } from '../../types';

interface DiscoveryLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  specimen: Specimen;
  activeObsIndex: number;
  language?: SupportedLanguage;
  onSaveLocation: (nextCoord: {
    name: string;
    city: string;
    district: string;
    lat: number;
    lng: number;
  }) => void;
}

const DEFAULT_CENTER = { lat: 37.3948, lng: 127.1112, name: '양재천 둔치 · 영동1교 부근', city: '서울', district: '서초구' };

export const DiscoveryLocationModal: React.FC<DiscoveryLocationModalProps> = ({
  isOpen,
  onClose,
  specimen,
  activeObsIndex,
  language = 'ko',
  onSaveLocation,
}) => {
  const existingCoord = specimen.locationCoord;
  const activeObsLoc = specimen.observations?.[activeObsIndex]?.location || '';
  const hasMetadataLocation = Boolean(
    (typeof existingCoord?.lat === 'number' && typeof existingCoord?.lng === 'number') ||
      (existingCoord?.name && existingCoord.name !== '야외 생태 서식지' && existingCoord.name !== '야생 생태 관찰지') ||
      (activeObsLoc && activeObsLoc !== '야외 생태 서식지' && activeObsLoc !== '서울숲 생태원')
  );

  const [lat, setLat] = useState<number>(existingCoord?.lat ?? DEFAULT_CENTER.lat);
  const [lng, setLng] = useState<number>(existingCoord?.lng ?? DEFAULT_CENTER.lng);
  const [locName, setLocName] = useState<string>(
    existingCoord?.name || activeObsLoc || DEFAULT_CENTER.name
  );
  const [locCity, setLocCity] = useState<string>(existingCoord?.city || DEFAULT_CENTER.city);
  const [locDistrict, setLocDistrict] = useState<string>(existingCoord?.district || DEFAULT_CENTER.district);
  const [hasMovedPin, setHasMovedPin] = useState<boolean>(false);
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinMarkerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLat(existingCoord?.lat ?? DEFAULT_CENTER.lat);
    setLng(existingCoord?.lng ?? DEFAULT_CENTER.lng);
    setLocName(existingCoord?.name || activeObsLoc || DEFAULT_CENTER.name);
    setLocCity(existingCoord?.city || DEFAULT_CENTER.city);
    setLocDistrict(existingCoord?.district || DEFAULT_CENTER.district);
    setHasMovedPin(false);
  }, [isOpen, existingCoord?.lat, existingCoord?.lng, existingCoord?.name, existingCoord?.city, existingCoord?.district, activeObsLoc]);

  const reverseGeocode = async (targetLat: number, targetLng: number) => {
    setIsGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${targetLat}&lon=${targetLng}&accept-language=${encodeURIComponent(language || 'ko')}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const addr = data?.address || {};
      const city = addr.city || addr.province || addr.state || addr.county || '';
      const district = addr.borough || addr.suburb || addr.quarter || addr.town || addr.village || '';
      const poi = data?.name || addr.park || addr.leisure || addr.road || district || city;
      const combined = [district, poi && poi !== district ? poi : ''].filter(Boolean).join(' · ');
      if (combined) setLocName(combined);
      if (city) setLocCity(city.replace(/특별시|광역시|특별자치시|도$/, ''));
      if (district) setLocDistrict(district);
    } catch {
      // keep existing label gracefully
    } finally {
      setIsGeocoding(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        pinMarkerRef.current = null;
      }
      return;
    }
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
    }).addTo(map);

    // Nearby specimen cluster dots (visual context matching C-06j / C-06k)
    const clusterIcon = L.divIcon({
      html: `<div style="width:32px;height:32px;border-radius:9999px;background:#111311;color:#ffffff;border:2.5px solid #ffffff;box-shadow:0 3px 8px rgba(0,0,0,0.22);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;">3</div>`,
      className: 'discovery-cluster-dot',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
    L.marker([lat + 0.0002, lng - 0.0022], { icon: clusterIcon, interactive: false }).addTo(map);
    L.marker([lat + 0.0004, lng + 0.0012], { icon: clusterIcon, interactive: false }).addTo(map);

    // Current position subtle blue dot
    const userDotIcon = L.divIcon({
      html: `<div style="width:14px;height:14px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(37,99,235,0.4);"></div>`,
      className: 'discovery-user-dot',
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    L.marker([lat - 0.0011, lng], { icon: userDotIcon, interactive: false }).addTo(map);

    // Main Black Teardrop Pin
    const pinIcon = L.divIcon({
      html: `
        <svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(0,0,0,0.28));">
          <path d="M17 1C8.716 1 2 7.716 2 16C2 26.8 17 40.5 17 40.5C17 40.5 32 26.8 32 16C32 7.716 25.284 1 17 1Z" fill="#181A18"/>
          <circle cx="17" cy="15.5" r="5.5" fill="#FFFFFF"/>
        </svg>
      `,
      className: 'discovery-main-pin',
      iconSize: [34, 42],
      iconAnchor: [17, 41],
    });

    const marker = L.marker([lat, lng], { icon: pinIcon, draggable: true }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setLat(pos.lat);
      setLng(pos.lng);
      setHasMovedPin(true);
      reverseGeocode(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const next = e.latlng;
      marker.setLatLng(next);
      setLat(next.lat);
      setLng(next.lng);
      setHasMovedPin(true);
      reverseGeocode(next.lat, next.lng);
    });

    mapRef.current = map;
    pinMarkerRef.current = marker;

    setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      map.remove();
      mapRef.current = null;
      pinMarkerRef.current = null;
    };
  }, [isOpen]);

  const canSubmit = hasMetadataLocation || hasMovedPin;
  const ctaLabel = hasMetadataLocation ? '이 위치로 바꾸기' : '이 위치로 정하기';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[125] bg-[#f4f5f4] flex flex-col justify-between overflow-hidden select-none"
        >
          {/* Floating Top Header (C-06j / C-06k) */}
          <header className="relative z-20 bg-white/90 backdrop-blur-md border-b border-[#eceeed] px-4 py-3 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-white border border-[#eceeed] shadow-2xs hover:bg-[#f4f5f4] text-[#202320] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="뒤로가기"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <h2 className="text-[16px] font-bold text-[#202320] tracking-tight">
              발견 위치
            </h2>
            <div className="w-11 h-11" aria-hidden="true" />
          </header>

          {/* Interactive Map Canvas */}
          <div className="flex-1 relative bg-[#e9ede6]">
            <div ref={mapContainerRef} className="w-full h-full z-10" />
          </div>

          {/* Bottom White Sheet Card (C-06j / C-06k) */}
          <div className="relative z-20 bg-white rounded-t-[28px] px-4 pt-4 pb-6 shadow-[0_-8px_28px_rgba(0,0,0,0.08)] shrink-0">
            <div className="max-w-lg mx-auto">
              {/* Inner Info Box */}
              <div className="bg-[#f4f5f4] rounded-[20px] p-3.5 flex items-center gap-3.5">
                {/* Mini Map Thumbnail with Blue Dot */}
                <div className="w-16 h-16 rounded-[14px] overflow-hidden border border-white shadow-xs shrink-0 relative bg-[#ebf0e4]">
                  <svg viewBox="0 0 64 64" className="w-full h-full">
                    <rect width="64" height="64" fill="#f3f4ef" />
                    <path d="M0 14 Q24 22 64 10" stroke="#bde0f5" strokeWidth="6" fill="none" />
                    <path d="M18 0 L18 64 M46 0 L46 64 M0 42 L64 42" stroke="#ffffff" strokeWidth="4" />
                    <path d="M46 0 L46 64" stroke="#fcd38d" strokeWidth="3.5" />
                    <path d="M0 10 L14 64" stroke="#f5dfa0" strokeWidth="4" />
                    <rect x="22" y="24" width="18" height="14" rx="2" fill="#e6ebd9" />
                  </svg>
                  <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#2563eb] border-2 border-white shadow-sm" />
                </div>

                {/* Location Heading & Subtitle */}
                <div className="min-w-0 flex-1">
                  {hasMetadataLocation || hasMovedPin ? (
                    <>
                      <p className="text-[15px] font-bold text-[#202320] truncate">
                        {isGeocoding ? '위치 확인 중...' : locName}
                      </p>
                      <p className="text-[13px] text-[#6d746b] mt-0.5 leading-snug break-keep">
                        {hasMovedPin
                          ? '지도에 핀으로 정한 위치예요 · 확인을 눌러 저장해 주세요'
                          : '사진 메타데이터의 위치예요 · 틀렸다면 바꿔 주세요'}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[15px] font-bold text-[#202320]">
                        발견 위치를 정해 주세요
                      </p>
                      <p className="text-[13px] text-[#6d746b] mt-0.5 leading-snug break-keep">
                        사진에 위치 정보가 없어요 · 지도를 움직여 핀을 놓아 보세요
                      </p>
                    </>
                  )}
                </div>
              </div>

              <p className="text-[12px] text-[#7b8279] mt-3 px-1">
                보호종은 공개할 때 대략적인 범위로만 보여요
              </p>

              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => {
                  onSaveLocation({
                    name: locName,
                    city: locCity,
                    district: locDistrict,
                    lat,
                    lng,
                  });
                }}
                className={`mt-3 w-full h-13 rounded-[16px] text-[15px] font-bold transition-colors ${
                  canSubmit
                    ? 'bg-[#111311] hover:bg-[#262926] text-white cursor-pointer active:scale-[0.99]'
                    : 'bg-[#e5e7e4] text-[#9ea49d] cursor-not-allowed'
                }`}
              >
                {ctaLabel}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

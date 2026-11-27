import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { colors } from '../../design/tokens';
import { t } from '../../i18n';
import type { IncidentStatus } from '../../domain/enums';
import type { Incident } from '../../domain/models';

const STATUS_COLOR: Record<IncidentStatus, string> = {
  NEW: colors.danger,
  IN_PROGRESS: colors.warning,
  CLOSED: colors.success,
};

function markerIcon(status: IncidentStatus, selected: boolean) {
  const size = selected ? 32 : 24;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:999px;background:${STATUS_COLOR[status]};border:4px solid ${selected ? colors.text : colors.surface}"></span>`,
  });
}

/**
 * Leaflet + OpenStreetMap map of incidents, coloured by status. Uses Leaflet
 * directly (no wrapper library) to keep the dependency list to the spec.
 */
export function IncidentMap({ incidents, selectedId, onSelect }: { incidents: Incident[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const fittedRef = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true }).setView([32.88, 13.19], 11);
    // Current OSM tile host (the a/b/c subdomains are deprecated by the tile usage policy).
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // Leaflet measures its container once; re-measure whenever the layout changes
    // (narrow screens, panels opening), otherwise the map stays grey or partly drawn.
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => map.invalidateSize());
    resize?.observe(containerRef.current);
    return () => {
      resize?.disconnect();
      map.remove();
      mapRef.current = null;
      fittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    incidents.forEach((incident) => {
      const marker = L.marker([incident.lat, incident.lng], {
        icon: markerIcon(incident.status, incident.id === selectedId),
        title: t('incidents.marker', { incidentNo: incident.incidentNo, status: t(`enums.incidentStatus.${incident.status}`) }),
        keyboard: true,
        zIndexOffset: incident.id === selectedId ? 1000 : 0,
      });
      marker.on('click', () => onSelectRef.current(incident.id));
      marker.addTo(layer);
    });
    if (!fittedRef.current && incidents.length > 0) {
      const active = incidents.filter((i) => i.status !== 'CLOSED');
      const target = active.length > 0 ? active : incidents;
      map.fitBounds(L.latLngBounds(target.map((i) => [i.lat, i.lng] as [number, number])), { padding: [32, 32], maxZoom: 12 });
      fittedRef.current = true;
    }
  }, [incidents, selectedId]);

  useEffect(() => {
    const selected = incidents.find((i) => i.id === selectedId);
    if (selected && mapRef.current) mapRef.current.panTo([selected.lat, selected.lng]);
  }, [selectedId, incidents]);

  return <div ref={containerRef} role="region" aria-label={t('incidents.map')} className="h-mapHeight w-full rounded-field border border-border" />;
}

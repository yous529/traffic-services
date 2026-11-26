import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { HeartPulse, Send } from 'lucide-react';
import { t } from '../../i18n';
import { cx } from '../../lib/cx';
import { clock } from '../../lib/clock';
import { formatDateTime, fullName } from '../../lib/format';
import { distanceKm } from '../../lib/geo';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { useRepositories } from '../../data';
import type { Incident } from '../../domain/models';
import { Card, DefinitionList } from '../../components/ui/layout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal, ZoomableImage } from '../../components/ui/overlays';
import { EmptyState, LoadingRegion, PanelSkeleton, QueryState, SkeletonBlock } from '../../components/ui/states';
import { RadioGroup } from '../../components/ui/fields';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toast-context';
import { useDrawerParam } from '../../lib/useDrawerParam';
import { IncidentMap } from './IncidentMap';

function elapsed(iso: string) {
  const minutes = Math.max(0, Math.round((clock.now().getTime() - new Date(iso).getTime()) / 60_000));
  return minutes < 120 ? t('incidents.elapsed', { minutes }) : t('incidents.elapsedHours', { hours: Math.round(minutes / 60) });
}

function InjuriesTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-pill border border-danger bg-danger/14 px-2 text-xs font-semibold text-text">
      <HeartPulse size={14} className="text-danger" aria-hidden />
      {t('incidents.injuries')}
    </span>
  );
}

function AssignModal({ incident, onClose }: { incident: Incident; onClose: () => void }) {
  const { users, incidents } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const units = useQuery({ queryKey: ['units'], queryFn: () => users.listUnits() });
  const form = useForm({ unitId: incident.assignedUnitId ?? '' }, { unitId: (v) => (v ? null : t('validation.required')) });
  const submit = form.handleSubmit(async ({ unitId }) => {
    try {
      const updated = await incidents.assign(incident.id, unitId);
      toast.success(t('incidents.assigned', { unit: updated.assignedUnitName ?? '' }));
      onClose();
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });
  return (
    <Modal
      open
      wide
      title={t('incidents.assignTitle', { incidentNo: incident.incidentNo })}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            {t('common.cancel')}
          </Button>
          <Button loading={form.submitting} onClick={() => void submit()}>
            {t('incidents.manualAssign')}
          </Button>
        </>
      }
    >
      <QueryState query={units} skeleton={<PanelSkeleton lines={4} />}>
        {(data) => (
          <RadioGroup
            legend={t('incidents.unit')}
            name="unit"
            value={form.values.unitId}
            onChange={(v) => form.setValue('unitId', v)}
            error={form.errors.unitId}
            options={[...data]
              .map((u) => ({ unit: u, km: distanceKm(u.lat, u.lng, incident.lat, incident.lng) }))
              .sort((a, b) => a.km - b.km)
              .map(({ unit, km }) => ({ value: unit.id, label: unit.name, description: t('incidents.distanceKm', { km: km.toFixed(1) }) }))}
          />
        )}
      </QueryState>
    </Modal>
  );
}

function IncidentDetails({ id }: { id: string }) {
  const { incidents } = useRepositories();
  const [assigning, setAssigning] = useState(false);
  const detail = useQuery({ queryKey: ['incident', id], queryFn: () => incidents.get(id) });
  return (
    <QueryState query={detail} skeleton={<PanelSkeleton lines={6} />}>
      {(incident) => (
        <Card
          title={t('incidents.details', { incidentNo: incident.incidentNo })}
          actions={
            <>
              <StatusBadge kind="incident" value={incident.status} />
              {incident.hasInjuries && <InjuriesTag />}
              {incident.status !== 'CLOSED' && (
                <Button icon={<Send size={18} aria-hidden />} onClick={() => setAssigning(true)}>
                  {t('incidents.manualAssign')}
                </Button>
              )}
            </>
          }
        >
          <div className="grid grid-cols-3 gap-6">
            <div className="col-span-2 flex flex-col gap-4">
              <div>
                <h3 className="mb-1 text-sm text-textMuted">{t('incidents.description')}</h3>
                <p className="text-base text-text">{incident.description}</p>
              </div>
              <DefinitionList
                columns={3}
                items={[
                  { label: t('violations.location'), value: incident.locationLabel },
                  { label: t('common.date'), value: `${formatDateTime(incident.createdAt)} (${elapsed(incident.createdAt)})` },
                  { label: t('incidents.reporter'), value: `${fullName(incident.reporterName)} — ${incident.reporterPhone}` },
                  { label: t('incidents.assignedUnit'), value: incident.assignedUnitName ?? t('incidents.unassigned') },
                  { label: t('incidents.distance'), value: incident.distanceKm !== undefined ? t('incidents.distanceKm', { km: incident.distanceKm }) : t('common.noValue') },
                ]}
              />
              <div>
                <h3 className="mb-2 text-sm text-textMuted">{t('incidents.images')}</h3>
                {incident.images.length === 0 ? (
                  <p className="text-sm text-textMuted">{t('incidents.noImages')}</p>
                ) : (
                  <div className="flex gap-3">
                    {incident.images.map((src, i) => (
                      <ZoomableImage key={i} src={src} alt={`${t('common.image')} ${i + 1}`} className="h-thumb w-thumb" />
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-text">{t('incidents.assignmentLog')}</h3>
              {incident.assignmentLog.length === 0 ? (
                <p className="text-sm text-textMuted">{t('incidents.noLog')}</p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {[...incident.assignmentLog].reverse().map((entry, i) => (
                    <li key={i} className="rounded-field border border-border p-3 text-sm">
                      <span className="block font-semibold text-text">{entry.unitName}</span>
                      <span className="block text-textMuted">{entry.manual ? t('incidents.manualAssigned', { by: entry.by }) : t('incidents.autoAssigned')}</span>
                      <span className="block text-xs text-textMuted">{formatDateTime(entry.at)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
          {assigning && <AssignModal incident={incident} onClose={() => setAssigning(false)} />}
        </Card>
      )}
    </QueryState>
  );
}

export default function IncidentsPage() {
  const { incidents } = useRepositories();
  const selection = useDrawerParam();
  const list = useQuery({ queryKey: ['incidents'], queryFn: () => incidents.list(), refetchInterval: 30_000 });

  return (
    <div className="flex flex-col gap-6">
      <QueryState
        query={list}
        skeleton={
          <LoadingRegion>
            <div className="grid grid-cols-3 gap-4">
              <SkeletonBlock className="col-span-2 h-mapHeight" />
              <SkeletonBlock className="h-mapHeight" />
            </div>
          </LoadingRegion>
        }
      >
        {(data) => {
          const active = data.filter((i) => i.status !== 'CLOSED');
          return (
            <div className="grid grid-cols-3 gap-4">
              <Card className="col-span-2" title={t('incidents.map')}>
                <IncidentMap incidents={data} selectedId={selection.id} onSelect={selection.open} />
              </Card>
              <Card title={t('incidents.active')}>
                {active.length === 0 ? (
                  <EmptyState title={t('incidents.noActive')} body="" />
                ) : (
                  <ul className="flex max-h-mapHeight flex-col gap-2 overflow-y-auto">
                    {active.map((incident) => (
                      <li key={incident.id}>
                        <button
                          type="button"
                          onClick={() => selection.open(incident.id)}
                          aria-pressed={incident.id === selection.id}
                          className={cx(
                            'flex w-full flex-col gap-1 rounded-field border p-3 text-start',
                            incident.id === selection.id ? 'border-primary bg-primary/14' : 'border-border bg-surface hover:bg-bg',
                          )}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-text" dir="ltr">
                              {incident.incidentNo}
                            </span>
                            <StatusBadge kind="incident" value={incident.status} />
                          </span>
                          <span className="text-sm text-text">{incident.locationLabel}</span>
                          <span className="flex items-center gap-2 text-xs text-textMuted">
                            {elapsed(incident.createdAt)}
                            {incident.distanceKm !== undefined && ` • ${t('incidents.distanceKm', { km: incident.distanceKm })}`}
                            {incident.hasInjuries && <InjuriesTag />}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          );
        }}
      </QueryState>
      {selection.id ? <IncidentDetails key={selection.id} id={selection.id} /> : <Card><EmptyState title={t('incidents.selectHint')} body="" /></Card>}
    </div>
  );
}

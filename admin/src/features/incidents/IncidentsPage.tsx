import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { HeartPulse, Send } from 'lucide-react';
import { t } from '../../i18n';
import { cx } from '../../lib/cx';
import { clock } from '../../lib/clock';
import { formatDateTime, fullName } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { useRepositories } from '../../data';
import type { Incident, Unit } from '../../domain/models';
import { UNIT_STATUSES, type UnitStatus } from '../../domain/enums';
import { Alert, Card, DefinitionList } from '../../components/ui/layout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal, ZoomableImage } from '../../components/ui/overlays';
import { EmptyState, LoadingRegion, PanelSkeleton, QueryState, SkeletonBlock } from '../../components/ui/states';
import { RadioGroup, SelectField, TextArea } from '../../components/ui/fields';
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

/**
 * Dispatch is automatic (nearest available unit). The operator overrides it only with
 * context the system lacks, choosing from the ranked units and giving a reason.
 */
function ReassignModal({ incident, onClose }: { incident: Incident; onClose: () => void }) {
  const { incidents } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const candidates = useQuery({ queryKey: ['incident-candidates', incident.id], queryFn: () => incidents.candidates(incident.id) });
  const form = useForm(
    { unitId: '', reason: '' },
    {
      unitId: (v) => (v ? null : t('validation.required')),
      reason: (v) => (v.trim().length >= 5 ? null : t('validation.required')),
    },
  );
  const submit = form.handleSubmit(async ({ unitId, reason }) => {
    try {
      const updated = await incidents.reassign(incident.id, unitId, reason.trim());
      toast.success(t('incidents.reassigned', { unit: updated.assignedUnitName ?? '' }));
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
      title={t('incidents.reassignTitle', { incidentNo: incident.incidentNo })}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            {t('common.cancel')}
          </Button>
          <Button loading={form.submitting} onClick={() => void submit()}>
            {t('incidents.reassign')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Alert tone="primary">{t('incidents.reassignHint')}</Alert>
        <QueryState query={candidates} skeleton={<PanelSkeleton lines={4} />}>
          {(data) => (
            <RadioGroup
              legend={t('incidents.unit')}
              name="unit"
              value={form.values.unitId}
              onChange={(v) => form.setValue('unitId', v)}
              error={form.errors.unitId}
              options={data
                .filter((c) => c.status !== 'OFF_DUTY' && c.unitId !== incident.assignedUnitId)
                .map((c) => ({
                  value: c.unitId,
                  label: c.recommended ? `${c.name} — ${t('incidents.recommended')}` : c.name,
                  description: t('incidents.candidateLine', {
                    area: c.area,
                    status: t(`enums.unitStatus.${c.status}`),
                    km: c.distanceKm.toFixed(1),
                    open: c.openIncidents,
                  }),
                }))}
            />
          )}
        </QueryState>
        <TextArea
          label={t('incidents.reassignReason')}
          hint={t('incidents.reassignReasonHint')}
          value={form.values.reason}
          onChange={(v) => form.setValue('reason', v)}
          error={form.errors.reason}
          required
          rows={3}
        />
      </div>
    </Modal>
  );
}

/** Operator context the system cannot see: mark a unit busy (pursuit) or out of service. */
function UnitsCard() {
  const { users, incidents } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const units = useQuery({ queryKey: ['units'], queryFn: () => users.listUnits(), refetchInterval: 30_000 });
  const change = async (unit: Unit, status: UnitStatus) => {
    try {
      await incidents.setUnitStatus(unit.id, status);
      toast.success(t('incidents.unitStatusChanged', { unit: unit.name }));
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <Card title={t('incidents.units')}>
      <p className="mb-3 text-sm text-textMuted">{t('incidents.unitsHint')}</p>
      <QueryState query={units} skeleton={<PanelSkeleton lines={4} />}>
        {(data) => (
          <ul className="grid grid-cols-3 gap-3">
            {data.map((unit) => (
              <li key={unit.id} className="flex flex-col gap-2 rounded-field border border-border p-3">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-text">{unit.name}</span>
                  <StatusBadge kind="unit" value={unit.status} />
                </span>
                <SelectField
                  label={t('incidents.unit')}
                  hideLabel
                  value={unit.status}
                  onChange={(v) => void change(unit, v as UnitStatus)}
                  options={UNIT_STATUSES.map((st) => ({ value: st, label: t(`enums.unitStatus.${st}`) }))}
                />
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </Card>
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
                <Button variant="secondary" icon={<Send size={18} aria-hidden />} onClick={() => setAssigning(true)}>
                  {t('incidents.reassign')}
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
                  { label: t('incidents.assignedUnit'), value: incident.assignedUnitName ?? t('incidents.waitingUnit') },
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
                      {entry.reason && <span className="block text-text">{t('incidents.logReason', { reason: entry.reason })}</span>}
                      <span className="block text-xs text-textMuted">{formatDateTime(entry.at)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
          {assigning && <ReassignModal incident={incident} onClose={() => setAssigning(false)} />}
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
      <UnitsCard />
    </div>
  );
}

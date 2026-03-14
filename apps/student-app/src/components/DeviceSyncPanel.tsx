import { formatTimestamp } from '../lib/lesson-state'
import type {
  CurriculumPackManifest,
  DeviceSyncStatus,
  LearnerRecord,
  SeedAssignment,
} from '../lib/types'

type DeviceSyncPanelProps = {
  activeAssignmentId: string | null
  assignments: SeedAssignment[]
  deviceId: string
  learner: LearnerRecord | null
  packs: CurriculumPackManifest[]
  syncErrorMessage: string | null
  syncStatus: DeviceSyncStatus
  lastSyncedAt: string | null
  unsyncedSummaryCount: number
  onDeviceIdChange: (value: string) => void
  onOpenAssignment: (assignment: SeedAssignment) => void
  onSync: () => void
}

export function DeviceSyncPanel({
  activeAssignmentId,
  assignments,
  deviceId,
  learner,
  packs,
  syncErrorMessage,
  syncStatus,
  lastSyncedAt,
  unsyncedSummaryCount,
  onDeviceIdChange,
  onOpenAssignment,
  onSync,
}: DeviceSyncPanelProps) {
  return (
    <section className="panel sync-panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">0. Device sync</span>
          <h2>Receive signed seeds and sync learner progress.</h2>
        </div>
        <span className={`status-pill status-pill--${syncStatus}`}>
          {syncStatus === 'syncing'
            ? 'Syncing'
            : syncStatus === 'ready'
              ? 'Synced'
              : syncStatus === 'error'
                ? 'Sync error'
                : 'Idle'}
        </span>
      </div>

      <div className="sync-controls">
        <label className="field-label" htmlFor="device-id">
          Device ID
        </label>
        <input
          id="device-id"
          className="seed-file-input"
          value={deviceId}
          onChange={(event) => onDeviceIdChange(event.target.value)}
        />
        <button className="primary-button" type="button" onClick={onSync}>
          Sync device
        </button>
      </div>

      <div className="sync-meta">
        <span>{learner ? `${learner.name} / Grade ${learner.grade}` : 'No learner linked yet'}</span>
        <span>{lastSyncedAt ? `Last sync: ${formatTimestamp(lastSyncedAt)}` : 'Never synced'}</span>
        <span>{unsyncedSummaryCount} summaries waiting</span>
      </div>

      {syncErrorMessage ? (
        <div className="callout callout--error" role="alert">
          <strong>Device sync failed.</strong> {syncErrorMessage}
        </div>
      ) : null}

      <div className="sync-pack-strip">
        {packs.length === 0 ? (
          <span className="helper-copy">No packs synced yet.</span>
        ) : (
          packs.map((pack: CurriculumPackManifest) => (
            <span className="tag" key={`${pack.packId}-${pack.version}`}>
              {pack.packId}@{pack.version}
            </span>
          ))
        )}
      </div>

      <div className="assignment-list">
        {assignments.length === 0 ? (
          <p className="history-empty">
            No signed seeds have been synced to this device yet.
          </p>
        ) : (
          assignments.map((assignment) => (
            <button
              className={`history-card ${assignment.assignmentId === activeAssignmentId ? 'history-card--active' : ''}`}
              key={assignment.assignmentId}
              type="button"
              onClick={() => onOpenAssignment(assignment)}
            >
              <div className="history-card__header">
                <strong>{assignment.envelope.envelope.seed.raw}</strong>
                <span>{formatTimestamp(assignment.createdAt)}</span>
              </div>
              <p className="history-card__seed">
                Pack {assignment.envelope.envelope.pack.packId}@
                {assignment.envelope.envelope.pack.version}
              </p>
              <div className="history-card__metrics">
                <span>{assignment.envelope.envelope.delivery.channel}</span>
                <span>{assignment.deviceId}</span>
              </div>
            </button>
          ))
        )}
      </div>
    </section>
  )
}

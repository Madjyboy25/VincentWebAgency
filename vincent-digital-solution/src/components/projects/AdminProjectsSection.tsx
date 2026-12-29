import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  ExternalLink,
  Eye,
  FolderKanban,
  FolderPlus,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { setProjectArchived, subscribeToAllProjects } from '../../services/projectService';
import type { ManagedProjectStatus, ProjectRecord } from '../../types/project';
import {
  formatDateString,
  formatManagedProjectStatus,
} from '../../utils/projectUtils';
import {
  formatCurrency,
  formatFirebaseError,
  formatTimestamp,
} from '../../utils/referralUtils';
import AdminProjectDetailPanel, { type ProjectDetailTab } from './AdminProjectDetailPanel';
import CreateProjectForm from './CreateProjectForm';

type ProjectFilter = 'active' | ManagedProjectStatus | 'archived';

interface AdminProjectsSectionProps {
  adminUid: string;
  adminEmail: string;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const STATUS_DOT: Record<ManagedProjectStatus, string> = {
  pending: 'bg-amber-500',
  in_progress: 'bg-blue-600',
  on_hold: 'bg-slate-400',
  completed: 'bg-emerald-600',
  cancelled: 'bg-red-600',
};

const STATUS_TEXT: Record<ManagedProjectStatus, string> = {
  pending: 'text-amber-800',
  in_progress: 'text-blue-800',
  on_hold: 'text-slate-700',
  completed: 'text-emerald-800',
  cancelled: 'text-red-700',
};

export default function AdminProjectsSection({
  adminUid,
  adminEmail,
  onNotify,
}: AdminProjectsSectionProps) {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [mode, setMode] = useState<'list' | 'create' | 'detail'>('list');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [detailInitialTab, setDetailInitialTab] = useState<ProjectDetailTab>('overview');

  const [filter, setFilter] = useState<ProjectFilter>('active');
  const [search, setSearch] = useState('');
  const [copiedTrackingId, setCopiedTrackingId] = useState<string | null>(null);

  const [archiveTarget, setArchiveTarget] = useState<ProjectRecord | null>(null);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    setLoading(true);
    setDataError(null);
    const unsubscribe = subscribeToAllProjects(
      (list) => {
        setProjects(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setDataError(formatFirebaseError(err));
      }
    );
    return unsubscribe;
  }, []);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const stats = useMemo(() => {
    const active = projects.filter((p) => !p.archived);
    const archived = projects.filter((p) => p.archived).length;
    return {
      total: active.length,
      archived,
      pending: active.filter((p) => p.status === 'pending').length,
      in_progress: active.filter((p) => p.status === 'in_progress').length,
      on_hold: active.filter((p) => p.status === 'on_hold').length,
      completed: active.filter((p) => p.status === 'completed').length,
      cancelled: active.filter((p) => p.status === 'cancelled').length,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const term = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter === 'archived') {
        if (!p.archived) return false;
      } else {
        if (p.archived) return false;
        if (filter !== 'active' && p.status !== filter) return false;
      }

      if (!term) return true;
      return [
        p.trackingId,
        p.businessName,
        p.clientName,
        p.clientEmail,
        p.title,
        p.category,
        p.referralCode || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [projects, filter, search]);

  const openProjectDetail = (projectId: string, tab: ProjectDetailTab) => {
    setSelectedProjectId(projectId);
    setDetailInitialTab(tab);
    setMode('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyId = async (trackingId: string) => {
    try {
      await navigator.clipboard.writeText(trackingId);
      setCopiedTrackingId(trackingId);
      onNotify('info', `Copied Project ID ${trackingId}.`);
      setTimeout(() => setCopiedTrackingId((prev) => (prev === trackingId ? null : prev)), 2000);
    } catch {
      onNotify('error', 'Unable to copy Project ID to clipboard.');
    }
  };

  const handleConfirmArchiveToggle = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      const nextArchived = !archiveTarget.archived;
      await setProjectArchived(adminUid, adminEmail, archiveTarget.id, nextArchived);
      onNotify(
        'success',
        nextArchived
          ? `Project ${archiveTarget.trackingId} archived.`
          : `Project ${archiveTarget.trackingId} restored to active projects.`
      );
      setArchiveTarget(null);
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setArchiving(false);
    }
  };

  if (mode === 'create') {
    return (
      <CreateProjectForm
        adminUid={adminUid}
        adminEmail={adminEmail}
        onCancel={() => setMode('list')}
        onCreatedAndOpen={(projectDocId) => openProjectDetail(projectDocId, 'overview')}
        onNotify={onNotify}
      />
    );
  }

  if (mode === 'detail' && selectedProject) {
    return (
      <AdminProjectDetailPanel
        key={`${selectedProject.id}-${detailInitialTab}`}
        project={selectedProject}
        initialTab={detailInitialTab}
        adminUid={adminUid}
        adminEmail={adminEmail}
        onBack={() => {
          setMode('list');
          setSelectedProjectId(null);
        }}
        onNotify={onNotify}
      />
    );
  }

  return (
    <div className="space-y-6">
      {dataError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800 flex items-start gap-3"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">Projects Firestore Permission or Connection Notice</p>
            <p className="text-xs mt-1">{dataError}</p>
          </div>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white rounded-[2rem] border border-slate-200 p-5 md:p-6 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-orange-600">
            Client Delivery &amp; Progress Tracking
          </p>
          <h2 className="text-xl md:text-2xl font-display font-extrabold text-blue-950 mt-0.5 flex items-center gap-2">
            <FolderKanban size={22} className="text-blue-950" />
            Project Management
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Create client projects, generate unique tracking IDs, update milestones, and respond to
            client revision requests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMode('create')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-orange-600 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <FolderPlus size={16} />
          Create Project
        </button>
      </div>

      {/* 6 Required Project Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Projects</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-blue-950">
            {stats.total}
          </p>
          {stats.archived > 0 && (
            <p className="text-[11px] text-slate-400 mt-0.5">+{stats.archived} archived</p>
          )}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Pending Projects</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-amber-700">
            {stats.pending}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">In Progress</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-blue-700">
            {stats.in_progress}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">On Hold</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-600">
            {stats.on_hold}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Completed</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {stats.completed}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Cancelled</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-red-700">
            {stats.cancelled}
          </p>
        </div>
      </div>

      {/* Searchable & Filterable Project Table */}
      <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-5 md:p-6 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
            {(
              [
                ['active', 'All Active'],
                ['pending', 'Pending'],
                ['in_progress', 'In Progress'],
                ['on_hold', 'On Hold'],
                ['completed', 'Completed'],
                ['cancelled', 'Cancelled'],
                ['archived', `Archived (${stats.archived})`],
              ] as [ProjectFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  filter === key
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full xl:w-80">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Project ID, client, business, title..."
              aria-label="Search projects"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FolderKanban size={36} className="mx-auto text-slate-300" />
            <p className="text-base font-bold text-slate-900">
              {projects.length === 0
                ? 'No projects created yet'
                : 'No projects match your current filter or search'}
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {projects.length === 0
                ? 'Create your first client project to generate a unique Project ID and share live progress tracking.'
                : 'Try adjusting your status filter or clearing the search field.'}
            </p>
            {projects.length === 0 && (
              <button
                type="button"
                onClick={() => setMode('create')}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                <FolderPlus size={16} />
                Create First Project
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1120px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Project ID</th>
                  <th className="py-3.5 px-4">Business Name</th>
                  <th className="py-3.5 px-4">Client Name</th>
                  <th className="py-3.5 px-4">Project Title</th>
                  <th className="py-3.5 px-4">Project Price</th>
                  <th className="py-3.5 px-4">Project Status</th>
                  <th className="py-3.5 px-4">Creation Date</th>
                  <th className="py-3.5 px-4">Expected Delivery</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProjects.map((project) => (
                  <tr
                    key={project.id}
                    className="hover:bg-slate-50/70 transition-colors align-top"
                  >
                    {/* Project ID */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs text-blue-950 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-lg">
                          {project.trackingId}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyId(project.trackingId)}
                          title="Copy Project ID"
                          aria-label={`Copy Project ID ${project.trackingId}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-950 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          {copiedTrackingId === project.trackingId ? (
                            <Check size={14} className="text-emerald-600" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </div>
                      <a
                        href={`/track-project?id=${encodeURIComponent(project.trackingId)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        Client view
                        <ExternalLink size={11} />
                      </a>
                    </td>

                    {/* Business Name */}
                    <td className="py-4 px-4">
                      {project.businessName ? (
                        <span className="font-semibold text-slate-900">{project.businessName}</span>
                      ) : (
                        <span className="text-xs italic text-slate-400">Individual client</span>
                      )}
                      {project.referralCode && (
                        <div className="text-[11px] text-orange-700 font-semibold mt-0.5">
                          Ref: <span className="font-mono">{project.referralCode}</span>
                        </div>
                      )}
                    </td>

                    {/* Client Name */}
                    <td className="py-4 px-4">
                      <div className="font-medium text-slate-900">{project.clientName}</div>
                      <div className="text-xs text-slate-500">{project.clientEmail}</div>
                    </td>

                    {/* Project Title */}
                    <td className="py-4 px-4 max-w-[230px]">
                      <div className="font-semibold text-blue-950 leading-snug">
                        {project.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span>{project.category}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono font-semibold text-blue-900 tabular-nums">
                          {project.overallProgress}%
                        </span>
                      </div>
                    </td>

                    {/* Project Price */}
                    <td className="py-4 px-4 whitespace-nowrap font-mono font-bold tabular-nums text-blue-950">
                      {formatCurrency(project.agreedPrice)}
                    </td>

                    {/* Project Status */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                          STATUS_TEXT[project.status]
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${STATUS_DOT[project.status]}`}
                        />
                        {formatManagedProjectStatus(project.status)}
                      </span>
                      {project.archived && (
                        <span className="block text-[11px] font-semibold text-slate-500 mt-0.5">
                          Archived
                        </span>
                      )}
                    </td>

                    {/* Creation Date */}
                    <td className="py-4 px-4 whitespace-nowrap text-xs text-slate-600 font-mono">
                      {formatTimestamp(project.createdAt)}
                    </td>

                    {/* Expected Delivery Date */}
                    <td className="py-4 px-4 whitespace-nowrap text-xs text-slate-700 font-medium">
                      {project.expectedDeliveryDate
                        ? formatDateString(project.expectedDeliveryDate)
                        : '—'}
                    </td>

                    {/* Actions */}
                    <td className="py-4 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openProjectDetail(project.id, 'overview')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-950 hover:text-blue-950 transition-colors cursor-pointer"
                          title="View Project"
                        >
                          <Eye size={13} />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => openProjectDetail(project.id, 'overview')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-950 hover:text-blue-950 transition-colors cursor-pointer"
                          title="Edit Project Details"
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openProjectDetail(project.id, 'updates')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-orange-500 hover:text-orange-600 transition-colors cursor-pointer"
                          title="Post Progress Update or Deliverable"
                        >
                          <MessageSquarePlus size={13} />
                          Update
                        </button>
                        <button
                          type="button"
                          onClick={() => openProjectDetail(project.id, 'milestones')}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-950 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-900 transition-colors cursor-pointer"
                          title="Manage Milestones, Requests & Notes"
                        >
                          <SlidersHorizontal size={13} />
                          Manage
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(project)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-300 hover:text-red-700 transition-colors cursor-pointer"
                          title={project.archived ? 'Restore Project' : 'Archive Project'}
                        >
                          {project.archived ? (
                            <>
                              <ArchiveRestore size={13} />
                              Restore
                            </>
                          ) : (
                            <>
                              <Archive size={13} />
                              Archive
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal: Archive / Restore */}
      {archiveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-display font-bold text-blue-950">
                  {archiveTarget.archived ? 'Restore Project?' : 'Archive Project?'}
                </h3>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  {archiveTarget.trackingId} — {archiveTarget.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              {archiveTarget.archived
                ? 'Restoring this project will return it to active project counts and re-enable client revision requests (if the project is not cancelled).'
                : 'Archiving moves this project out of active counts and pauses new client edit requests while preserving all history and tracking records.'}
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={archiving}
                onClick={() => setArchiveTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archiving}
                onClick={handleConfirmArchiveToggle}
                className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer ${
                  archiveTarget.archived
                    ? 'bg-blue-950 hover:bg-blue-900'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {archiving ? <Loader2 size={14} className="animate-spin" /> : null}
                {archiveTarget.archived ? 'Confirm Restore' : 'Confirm Archive'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

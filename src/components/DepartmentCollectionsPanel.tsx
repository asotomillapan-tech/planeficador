import React, { useState } from 'react';
import {
  Check,
  CopyPlus,
  Edit3,
  FolderKanban,
  FolderPlus,
  Loader2,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CollabRoom,
  FriendConnection,
  LessonPlan,
  PlanCollection,
} from '../types';

interface DepartmentCollectionsPanelProps {
  collections: PlanCollection[];
  activeCollectionId: string | null;
  currentUserId?: string;
  plans: LessonPlan[];
  collabRooms: CollabRoom[];
  friends: FriendConnection[];
  onSelectCollection: (collectionId: string | null) => void;
  onCreateCollection: (payload: {
    name: string;
    description: string;
    department: string;
    levelScope: string;
    semester: string;
    color: string;
    planIds: string[];
    roomIds: string[];
    sharedWithIds: string[];
  }) => Promise<void>;
  onUpdateCollection: (
    collectionId: string,
    payload: {
      name: string;
      description: string;
      department: string;
      levelScope: string;
      semester: string;
      color: string;
      planIds: string[];
      roomIds: string[];
      sharedWithIds: string[];
    }
  ) => Promise<void>;
  onDeleteCollection: (collectionId: string) => Promise<void>;
  onCloneCollection: (collectionId: string) => Promise<number>;
}

const FOLDER_COLORS = [
  { hex: '#0F0F0F', label: 'Obsidian' },
  { hex: '#3B5200', label: 'Volt Oscuro' },
  { hex: '#2E2E2E', label: 'Charcoal' },
  { hex: '#525252', label: 'Grafito' },
  { hex: '#808080', label: 'Gris Medio' },
];

export const DepartmentCollectionsPanel: React.FC<DepartmentCollectionsPanelProps> = ({
  collections,
  activeCollectionId,
  currentUserId,
  plans,
  collabRooms,
  friends,
  onSelectCollection,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection,
  onCloneCollection,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Departamento de Educación Física');
  const [levelScope, setLevelScope] = useState('5° a 8° Básico');
  const [semester, setSemester] = useState('1° Semestre');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#0F0F0F');
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [selectedSharedIds, setSelectedSharedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [clonedFeedback, setClonedFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const acceptedFriends = friends.filter((f) => f.status === 'connected');

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setDepartment('Departamento de Educación Física');
    setLevelScope('Multi-nivel');
    setSemester('1° Semestre');
    setDescription('');
    setColor('#0F0F0F');
    setSelectedPlanIds([]);
    setSelectedRoomIds([]);
    setSelectedSharedIds([]);
    setModalOpen(true);
  };

  const openEditModal = (col: PlanCollection) => {
    setEditingId(col.id);
    setName(col.name);
    setDepartment(col.department || 'Departamento de Educación Física');
    setLevelScope(col.levelScope || '');
    setSemester(col.semester || '');
    setDescription(col.description || '');
    setColor(col.color || '#0F0F0F');
    setSelectedPlanIds(col.planIds);
    setSelectedRoomIds(col.roomIds);
    setSelectedSharedIds(col.sharedWithIds);
    setModalOpen(true);
  };

  const toggleId = (list: string[], id: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        department: department.trim(),
        levelScope: levelScope.trim(),
        semester: semester.trim(),
        color,
        planIds: selectedPlanIds,
        roomIds: selectedRoomIds,
        sharedWithIds: selectedSharedIds,
      };
      if (editingId) {
        await onUpdateCollection(editingId, payload);
      } else {
        await onCreateCollection(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleClone = async (col: PlanCollection) => {
    setCloningId(col.id);
    try {
      const count = await onCloneCollection(col.id);
      setClonedFeedback(
        count > 0
          ? `Se clonaron ${count} ${count === 1 ? 'planificación' : 'planificaciones'} de "${col.name}" a tu biblioteca.`
          : `"${col.name}" no tiene planificaciones listas para clonar.`
      );
      window.setTimeout(() => setClonedFeedback(null), 4000);
    } finally {
      setCloningId(null);
    }
  };

  const activeCollection = collections.find((c) => c.id === activeCollectionId) || null;

  return (
    <section
      data-testid="department-collections-section"
      className="rounded-[26px] border border-[#E5E5E5] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#F4F4F4] text-[#0F0F0F]">
            <FolderKanban className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-[#0F0F0F]">
              Carpetas de Departamento
            </h2>
            <p className="text-xs text-[#808080]">
              Agrupa paquetes por semestre o ciclo y compártelos con tu equipo para clonarlos en 1 clic.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="new-collection-btn"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-semibold text-[#0F0F0F] hover:bg-[#E5E5E5] whitespace-nowrap"
        >
          <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Nueva carpeta
        </button>
      </div>

      {clonedFeedback && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#EEF8F2] px-3.5 py-2 text-xs font-medium text-[#3B5200]">
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{clonedFeedback}</span>
        </div>
      )}

      {collections.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-4 py-4 text-xs text-[#808080]">
          Aún no tienes carpetas departamentales. Crea una para organizar unidades del semestre o compartir paquetes con tu equipo.
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onSelectCollection(null)}
            className={`rounded-2xl border px-3.5 py-2 text-left text-xs font-semibold transition-all whitespace-nowrap ${
              activeCollectionId === null
                ? 'border-[#0F0F0F] bg-[#0F0F0F] text-white'
                : 'border-[#E5E5E5] bg-[#F4F4F4] text-[#525252] hover:border-[#D4D4D4]'
            }`}
          >
            Todas las carpetas
          </button>

          {collections.map((col) => {
            const isSelected = activeCollectionId === col.id;
            const totalItems = col.planIds.length + col.roomIds.length;
            const isOwner = !currentUserId || col.ownerId === currentUserId;
            return (
              <button
                key={col.id}
                type="button"
                data-testid={`collection-card-${col.id}`}
                onClick={() => onSelectCollection(isSelected ? null : col.id)}
                className={`group flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-left transition-all ${
                  isSelected
                    ? 'border-[#0F0F0F] bg-[#0F0F0F] text-white'
                    : 'border-[#E5E5E5] bg-white hover:border-[#0F0F0F]/30 text-[#0F0F0F]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: isSelected ? '#C7FF2E' : col.color || '#0F0F0F' }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight truncate max-w-[200px]">
                    {col.name}
                  </p>
                  <p
                    className={`mt-0.5 text-[10px] tabular-nums ${
                      isSelected ? 'text-white/75' : 'text-[#808080]'
                    }`}
                  >
                    {totalItems} {totalItems === 1 ? 'plan' : 'planes'}
                    {col.semester ? ` · ${col.semester}` : ''}
                    {!isOwner ? ` · Compartida por ${col.ownerName}` : col.sharedWithIds.length > 0 ? ` · ${col.sharedWithIds.length} colegas` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Active collection detail bar */}
      {activeCollection && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-[#F4F4F4] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#0F0F0F]">{activeCollection.name}</span>
              {activeCollection.department && (
                <span className="text-[11px] text-[#808080]">· {activeCollection.department}</span>
              )}
              {activeCollection.levelScope && (
                <span className="text-[11px] text-[#808080]">· {activeCollection.levelScope}</span>
              )}
            </div>
            {activeCollection.description && (
              <p className="mt-1 text-xs text-[#525252]">{activeCollection.description}</p>
            )}
            <p className="mt-1 text-[11px] text-[#808080]">
              Responsable: <strong className="text-[#0F0F0F]">{activeCollection.ownerName}</strong>
              {activeCollection.sharedWithIds.length > 0 && (
                <> · Compartida con {activeCollection.sharedWithIds.length} docente(s)</>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeCollection.ownerId !== currentUserId && (
              <button
                type="button"
                data-testid="clone-collection-btn"
                disabled={cloningId === activeCollection.id}
                onClick={() => void handleClone(activeCollection)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F0F0F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2E] disabled:opacity-60 whitespace-nowrap"
              >
                {cloningId === activeCollection.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Clonar paquete a mi biblioteca
              </button>
            )}

            {activeCollection.ownerId === currentUserId && (
              <>
                <button
                  type="button"
                  onClick={() => openEditModal(activeCollection)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#0F0F0F] border border-[#E5E5E5] hover:bg-[#FAFAFA] whitespace-nowrap"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Editar / Compartir
                </button>
                {confirmDeleteId === activeCollection.id ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteCollection(activeCollection.id);
                      setConfirmDeleteId(null);
                      onSelectCollection(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                  >
                    Confirmar eliminar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeCollection.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-medium text-red-600 border border-[#E5E5E5] hover:bg-red-50 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Eliminar
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Collection Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Editar carpeta de departamento' : 'Nueva carpeta de departamento'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F0F0F]/40 backdrop-blur-[2px] p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-[28px] bg-white p-6 shadow-[0_24px_64px_rgba(17,18,20,0.22)] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F0F0F]">
                  {editingId ? 'Editar carpeta de departamento' : 'Nueva carpeta de departamento'}
                </h3>
                <p className="mt-0.5 text-xs text-[#808080]">
                  Organiza planificaciones por semestre o unidad y compártelas con colegas del establecimiento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#808080] hover:bg-[#F4F4F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#808080]">
                  Nombre de la carpeta *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Unidad 1 Atletismo — 2° Ciclo 2026"
                  className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#808080]">
                  Departamento / Establecimiento
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Depto. Educación Física"
                  className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#808080]">Niveles</label>
                  <input
                    type="text"
                    value={levelScope}
                    onChange={(e) => setLevelScope(e.target.value)}
                    placeholder="5° a 8° Básico"
                    className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#808080]">Periodo</label>
                  <input
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="1° Semestre"
                    className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#808080]">
                  Descripción breve
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Paquete base alineado a UTP y evaluación diagnóstica..."
                  className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Color selector */}
            <div>
              <span className="block text-[11px] font-semibold text-[#808080]">Color identificador</span>
              <div className="mt-1.5 flex items-center gap-2">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setColor(c.hex)}
                    aria-label={c.label}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      color === c.hex ? 'ring-2 ring-offset-2 ring-[#0F0F0F] scale-110' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            {/* Select Personal Plans */}
            <div>
              <span className="block text-[11px] font-semibold text-[#808080]">
                Planificaciones personales incluidas ({selectedPlanIds.length})
              </span>
              {plans.length === 0 ? (
                <p className="mt-1 text-[11px] text-[#808080]">No hay planificaciones personales creadas aún.</p>
              ) : (
                <div className="mt-1.5 max-h-36 overflow-y-auto rounded-2xl border border-[#E5E5E5] divide-y divide-[#F4F4F4]">
                  {plans.map((p) => {
                    const checked = selectedPlanIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#FAFAFA]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(selectedPlanIds, p.id, setSelectedPlanIds)}
                          className="h-3.5 w-3.5 rounded accent-[#0F0F0F]"
                        />
                        <span className="truncate font-medium text-[#0F0F0F] flex-1">
                          {p.title || 'Sin título'}
                        </span>
                        <span className="font-mono text-[10px] text-[#808080] shrink-0">
                          {p.level}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Select Collab Rooms */}
            {collabRooms.length > 0 && (
              <div>
                <span className="block text-[11px] font-semibold text-[#808080]">
                  Salas colaborativas incluidas ({selectedRoomIds.length})
                </span>
                <div className="mt-1.5 max-h-28 overflow-y-auto rounded-2xl border border-[#E5E5E5] divide-y divide-[#F4F4F4]">
                  {collabRooms.map((r) => {
                    const checked = selectedRoomIds.includes(r.id);
                    return (
                      <label
                        key={r.id}
                        className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#FAFAFA]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(selectedRoomIds, r.id, setSelectedRoomIds)}
                          className="h-3.5 w-3.5 rounded accent-[#3B5200]"
                        />
                        <Users className="h-3 w-3 text-[#3B5200] shrink-0" aria-hidden="true" />
                        <span className="truncate font-medium text-[#0F0F0F] flex-1">{r.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Share with Colleagues */}
            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#808080]">
                <Share2 className="h-3 w-3" aria-hidden="true" />
                Compartir con colegas ({selectedSharedIds.length})
              </span>
              {acceptedFriends.length === 0 ? (
                <p className="mt-1 text-[11px] text-[#808080]">
                  Agrega colegas en la Comunidad para compartir carpetas en tiempo real.
                </p>
              ) : (
                <div className="mt-1.5 max-h-32 overflow-y-auto rounded-2xl border border-[#E5E5E5] divide-y divide-[#F4F4F4]">
                  {acceptedFriends.map((f) => {
                    const checked = selectedSharedIds.includes(f.id);
                    return (
                      <label
                        key={f.id}
                        className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#FAFAFA]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(selectedSharedIds, f.id, setSelectedSharedIds)}
                          className="h-3.5 w-3.5 rounded accent-[#0F0F0F]"
                        />
                        <span className="truncate font-medium text-[#0F0F0F] flex-1">{f.name}</span>
                        <span className="font-mono text-[10px] text-[#808080]">{f.handle}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-2xl bg-[#F4F4F4] px-4 py-2 text-xs font-semibold text-[#525252] hover:bg-[#E5E5E5]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0F0F0F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2E] disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {editingId ? 'Guardar cambios' : 'Crear carpeta'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};

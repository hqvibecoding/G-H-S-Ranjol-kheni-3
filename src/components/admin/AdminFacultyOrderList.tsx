import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, GripVertical, Trash2 } from 'lucide-react';
import type { FacultyMember } from '../../types/portal';
import {
  moveFacultyStepWithinRole,
  normalizeStaffRole,
  reorderFacultyWithinRole,
  sortFacultyByRoleOrder,
  type FacultyOrderUpdate,
} from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';

interface AdminFacultyOrderListProps {
  faculty: FacultyMember[];
  disabled?: boolean;
  onEdit: (member: FacultyMember) => void;
  onDelete: (member: FacultyMember) => void;
  onCommitOrder: (updates: FacultyOrderUpdate[]) => Promise<void>;
}

export function AdminFacultyOrderList({
  faculty,
  disabled = false,
  onEdit,
  onDelete,
  onCommitOrder,
}: AdminFacultyOrderListProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragStateRef = useRef<{
    id: string;
    hoverId: string | null;
    pointerId: number;
  } | null>(null);

  const orderedMembers = useMemo(() => sortFacultyByRoleOrder(faculty), [faculty]);

  const busy = disabled || savingOrder;

  const commitUpdates = async (updates: FacultyOrderUpdate[]) => {
    if (updates.length === 0 || busy) return;
    setSavingOrder(true);
    try {
      await onCommitOrder(updates);
    } finally {
      setSavingOrder(false);
    }
  };

  const findTargetIdAtY = (clientY: number, currentDraggedId: string): string | null => {
    if (orderedMembers.length === 0) return null;
    for (const member of orderedMembers) {
      const el = rowRefs.current[member.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientY >= rect.top && clientY <= rect.bottom) {
        return member.id;
      }
    }
    const firstEl = rowRefs.current[orderedMembers[0].id];
    const lastEl = rowRefs.current[orderedMembers[orderedMembers.length - 1].id];
    if (firstEl && clientY < firstEl.getBoundingClientRect().top) {
      return orderedMembers[0].id;
    }
    if (lastEl && clientY > lastEl.getBoundingClientRect().bottom) {
      return orderedMembers[orderedMembers.length - 1].id;
    }
    return currentDraggedId;
  };

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    member: FacultyMember
  ) => {
    if (busy) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      id: member.id,
      hoverId: member.id,
      pointerId: e.pointerId,
    };
    setDraggingId(member.id);
    setHoverTargetId(member.id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    const targetId = findTargetIdAtY(e.clientY, drag.id);
    if (targetId && targetId !== drag.hoverId) {
      drag.hoverId = targetId;
      setHoverTargetId(targetId);
    }
  };

  const finishDrag = async (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore release errors */
    }
    const draggedId = drag.id;
    const targetId = drag.hoverId;
    dragStateRef.current = null;
    setDraggingId(null);
    setHoverTargetId(null);

    if (targetId && targetId !== draggedId) {
      const updates = reorderFacultyWithinRole(faculty, draggedId, targetId);
      if (updates.length > 0) {
        await commitUpdates(updates);
      }
    }
  };

  if (orderedMembers.length === 0) {
    return (
      <div className="space-y-3">
        <h3 className="font-display text-xl font-semibold text-slate-950">
          Uploaded Teachers &amp; Staff (0)
        </h3>
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
          No teachers or staff added yet. Fill the form above and click Save Staff Member.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5" data-testid="admin-faculty-order-list">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xl font-semibold text-slate-950">
          Uploaded Teachers &amp; Staff ({orderedMembers.length})
        </h3>
        <p className="text-xs text-slate-500">
          All staff (HR, Teacher, Clerk, Peon, Cooking Staff) in one ranking — hold{' '}
          <GripVertical className="inline w-3.5 h-3.5 -mt-0.5 text-slate-600" aria-hidden="true" />{' '}
          to drag up/down.
        </p>
      </div>

      <div className="space-y-2.5">
        {orderedMembers.map((f, idx) => {
          const isDragging = draggingId === f.id;
          const isDropTarget =
            draggingId !== null && draggingId !== f.id && hoverTargetId === f.id;
          const canMoveUp = idx > 0 && !busy;
          const canMoveDown = idx < orderedMembers.length - 1 && !busy;
          const positionNum = idx + 1;
          const roleLabel = normalizeStaffRole(f.teachingLevel);

          return (
            <div
              key={f.id}
              ref={(el) => {
                rowRefs.current[f.id] = el;
              }}
              data-testid={`faculty-order-row-${f.id}`}
              className={`glass-surface rounded-2xl p-3 sm:p-4 flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3.5 border transition-all ${
                isDragging
                  ? 'border-blue-600 bg-blue-50/90 shadow-lg ring-2 ring-blue-300/70 scale-[1.01] z-10'
                  : isDropTarget
                  ? 'border-blue-500 border-dashed bg-blue-50/60 ring-2 ring-blue-200'
                  : 'border-white'
              }`}
            >
              {/* Hold Drag Handle + Unified Position Badge */}
              <div className="flex items-center gap-1.5 shrink-0">
                {orderedMembers.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Hold and drag to reorder ${f.fullName}`}
                    title="Hold and drag to reorder"
                    disabled={busy}
                    onPointerDown={(e) => handlePointerDown(e, f)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                    className={`touch-none select-none min-w-[36px] min-h-[44px] rounded-xl flex items-center justify-center border transition-colors ${
                      isDragging
                        ? 'bg-blue-700 border-blue-800 text-white cursor-grabbing'
                        : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-blue-800 hover:border-blue-300 cursor-grab active:cursor-grabbing'
                    } disabled:opacity-50`}
                  >
                    <GripVertical className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <span
                  data-testid={`faculty-position-badge-${f.id}`}
                  className="min-w-[32px] h-8 px-1.5 rounded-lg bg-blue-800 text-white text-xs font-mono-tabular font-bold flex items-center justify-center shadow-sm"
                  title={`Overall position #${positionNum}`}
                >
                  #{positionNum}
                </span>
              </div>

              {/* Avatar */}
              <LazyImage
                src={f.photoUrl}
                alt={f.fullName}
                imgWidth={160}
                fallbackType="faculty"
                fallbackName={f.fullName}
                portraitTheme={f.portraitTheme}
                wrapperClassName="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-white shadow-sm bg-slate-100 shrink-0"
                className="w-full h-full object-cover object-top"
              />

              {/* Details */}
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  <span
                    className={`font-semibold ${
                      roleLabel === 'Cooking Staff'
                        ? 'text-amber-700'
                        : roleLabel === 'Clerk'
                        ? 'text-indigo-700'
                        : roleLabel === 'Peon'
                        ? 'text-emerald-700'
                        : 'text-blue-800'
                    }`}
                  >
                    {roleLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {f.experienceYears === 0
                      ? 'Fresher'
                      : f.experienceYears === 1
                      ? '1 yr'
                      : `${f.experienceYears} yrs`}
                  </span>
                  {f.isSample && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-semibold uppercase tracking-wide">
                      Demo
                    </span>
                  )}
                </div>
                <h4 className="font-display text-base sm:text-lg font-semibold text-slate-950 truncate">
                  {f.fullName}
                </h4>
                <p className="text-xs text-slate-600 line-clamp-1">{f.subject}</p>
              </div>

              {/* Quick Up/Down + Edit/Delete */}
              <div className="w-full sm:w-auto flex flex-row items-center justify-between sm:justify-end gap-1.5 shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-200/70">
                {orderedMembers.length > 1 ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move ${f.fullName} up`}
                      disabled={!canMoveUp}
                      onClick={() => commitUpdates(moveFacultyStepWithinRole(faculty, f.id, 'up'))}
                      className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white text-slate-700 flex items-center justify-center hover:bg-blue-50 hover:text-blue-800 hover:border-blue-300 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${f.fullName} down`}
                      disabled={!canMoveDown}
                      onClick={() => commitUpdates(moveFacultyStepWithinRole(faculty, f.id, 'down'))}
                      className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white text-slate-700 flex items-center justify-center hover:bg-blue-50 hover:text-blue-800 hover:border-blue-300 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="sm:hidden" />
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onEdit(f)}
                    className="inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(f)}
                    className="inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

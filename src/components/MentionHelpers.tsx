import React from 'react';
import { MentionCandidate, parseTextWithMentions } from '../utils/mentionsLogic';
import { UserAvatar } from './UserAvatar';

interface MentionTextProps {
  text: string;
  onDarkBg?: boolean;
}

/**
 * Safely renders text with highlighted `@handle` mentions using pure JSX spans (never innerHTML).
 */
export const MentionText: React.FC<MentionTextProps> = ({ text, onDarkBg = false }) => {
  const segments = parseTextWithMentions(text);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.type === 'mention' ? (
          <span
            key={idx}
            className={`font-semibold ${
              onDarkBg
                ? 'text-[#E8EE63] underline decoration-[#E8EE63]/40 underline-offset-2'
                : 'text-[#503BB0] bg-[#F3F0FF] px-1 rounded'
            }`}
          >
            {seg.value}
          </span>
        ) : (
          <React.Fragment key={idx}>{seg.value}</React.Fragment>
        )
      )}
    </>
  );
};

interface MentionSuggestionsPopoverProps {
  candidates: MentionCandidate[];
  activeIndex: number;
  onSelect: (candidate: MentionCandidate) => void;
}

export const MentionSuggestionsPopover: React.FC<MentionSuggestionsPopoverProps> = ({
  candidates,
  activeIndex,
  onSelect,
}) => {
  if (candidates.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Mencionar colega"
      data-testid="mention-suggestions-popover"
      className="absolute bottom-full left-0 right-0 mb-1.5 z-30 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_12px_32px_rgba(17,18,20,0.14)]"
    >
      <div className="px-3 py-1.5 text-[10px] font-semibold text-[#6B7280] border-b border-[#F3F4F6]">
        Mencionar docente · Enter para insertar
      </div>
      <div className="max-h-48 overflow-y-auto py-1">
        {candidates.map((c, idx) => (
          <button
            key={c.id}
            type="button"
            role="option"
            aria-selected={idx === activeIndex}
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(c);
            }}
            className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${
              idx === activeIndex ? 'bg-[#F4F5F7]' : 'hover:bg-[#F9FAFB]'
            }`}
          >
            <UserAvatar
              name={c.name}
              initials={c.avatarInitials || c.name.slice(0, 2).toUpperCase()}
              color={c.avatarColor || '#111214'}
              avatarUrl={c.avatarUrl}
              size="xs"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#111214]">{c.name}</p>
              <p className="truncate font-mono text-[10px] text-[#6B7280]">{c.handle}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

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
                ? 'text-[#C7FF2E] underline decoration-[#C7FF2E]/40 underline-offset-2'
                : 'text-[#3B5200] bg-[#F2FFCC] px-1 rounded'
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
      className="absolute bottom-full left-0 right-0 mb-1.5 z-30 overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-[0_12px_32px_rgba(17,18,20,0.14)]"
    >
      <div className="px-3 py-1.5 text-[10px] font-semibold text-[#808080] border-b border-[#F4F4F4]">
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
              idx === activeIndex ? 'bg-[#F4F4F4]' : 'hover:bg-[#FAFAFA]'
            }`}
          >
            <UserAvatar
              name={c.name}
              initials={c.avatarInitials || c.name.slice(0, 2).toUpperCase()}
              color={c.avatarColor || '#0F0F0F'}
              avatarUrl={c.avatarUrl}
              size="xs"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#0F0F0F]">{c.name}</p>
              <p className="truncate font-mono text-[10px] text-[#808080]">{c.handle}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

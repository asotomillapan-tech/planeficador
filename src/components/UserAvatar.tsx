import React from 'react';

interface UserAvatarProps {
  name?: string;
  initials: string;
  color?: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-xs',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  initials,
  color = '#111214',
  avatarUrl,
  size = 'md',
  className = '',
}) => {
  const sizeCls = SIZE_CLASSES[size];
  const safeSrc =
    avatarUrl && /^data:image\/(jpeg|png|webp);base64,/.test(avatarUrl) ? avatarUrl : null;

  if (safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={name ? `Foto de perfil de ${name}` : 'Foto de perfil'}
        className={`${sizeCls} rounded-full object-cover shrink-0 border border-[#E8EAF0] bg-[#F6F7F9] ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeCls} rounded-full shrink-0 flex items-center justify-center font-display font-bold text-white select-none ${className}`}
      style={{ backgroundColor: color || '#111214' }}
      aria-label={name ? `Avatar de ${name}` : undefined}
    >
      {(initials || 'PE').slice(0, 2).toUpperCase()}
    </div>
  );
};

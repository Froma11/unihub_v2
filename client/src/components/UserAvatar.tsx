import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';

interface UserAvatarProps {
  src?: string | null;
  alt?: string;
  sizeClass?: string;
  roundedClass?: string;
  iconClass?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  alt = 'Аватар',
  sizeClass = 'w-10 h-10',
  roundedClass = 'rounded-full',
  iconClass = 'w-1/2 h-1/2',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth <= 2 || e.currentTarget.naturalHeight <= 2) {
            setImgFailed(true);
          }
        }}
        className={`${sizeClass} ${roundedClass} object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${roundedClass} bg-gradient-to-br from-emerald-500/20 to-teal-500/15 border border-emerald-500/35 text-brand-green dark:text-emerald-300 flex items-center justify-center shrink-0`}
      aria-label={alt}
    >
      <User className={iconClass} />
    </div>
  );
};

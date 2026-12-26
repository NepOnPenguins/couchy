import { useState } from 'react';

interface AvatarProps {
  /** Full name or username; the first letters are shown when there is no photo. */
  name: string;
  /** Full address of the profile picture (see photoSrc). */
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/** The profile picture in a circle, or the initials when there is none (or it fails to load). */
export function Avatar({ name, photoUrl, size = 'md', className }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const src = photoUrl && photoUrl !== failedUrl ? photoUrl : null;
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toLocaleUpperCase())
      .join('') || '?';
  return (
    <span className={`avatar avatar--${size}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {src ? <img src={src} alt="" className="avatar__img" loading="lazy" onError={() => setFailedUrl(src)} /> : initials}
    </span>
  );
}

interface AvatarProps {
  /** Full name or username; the first letters are shown. */
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/** Initials in a green circle. Profile photos are not stored yet, so this stands in for them. */
export function Avatar({ name, size = 'md', className }: AvatarProps) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toLocaleUpperCase())
      .join('') || '?';
  return (
    <span className={`avatar avatar--${size}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {initials}
    </span>
  );
}

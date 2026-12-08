import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

interface DropdownProps {
  /** Accessible name of the button. */
  label: string;
  /** What the button shows (an icon, an avatar). */
  trigger: ReactNode;
  triggerClassName?: string;
  panelClassName?: string;
  /** Gets a function that closes the panel (for links and buttons inside it). */
  children: (close: () => void) => ReactNode;
}

/** A button that shows a panel below it. Closes on Escape, on a click outside, and on close(). */
export function Dropdown({ label, trigger, triggerClassName, panelClassName, children }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="dropdown" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={triggerClassName}
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      <div id={panelId} className={`dropdown__panel${panelClassName ? ` ${panelClassName}` : ''}`} hidden={!open}>
        {open && children(() => setOpen(false))}
      </div>
    </div>
  );
}

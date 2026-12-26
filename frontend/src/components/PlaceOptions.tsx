import type { ReactNode } from 'react';
import type { FoundPlace } from '../services/geocodingService';

interface PlaceOptionsProps {
  /** Also the start of each option's id: `${id}-0`, for aria-activedescendant. */
  id: string;
  label: string;
  open: boolean;
  places: FoundPlace[];
  active: number;
  onActive: (index: number) => void;
  onChoose: (place: FoundPlace) => void;
  /** A note instead of places, such as "Loading…". */
  children?: ReactNode;
}

/** The list of suggestions under a place field. */
export function PlaceOptions({ id, label, open, places, active, onActive, onChoose, children }: PlaceOptionsProps) {
  return (
    <ul id={id} role="listbox" aria-label={label} className="combobox__list" hidden={!open}>
      {children}
      {places.map((place, index) => (
        <li
          key={place.id}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === active}
          className={index === active ? 'combobox__option combobox__option--active' : 'combobox__option'}
          // mousedown, not click: the input's blur would close the list first.
          onMouseDown={(event) => {
            event.preventDefault();
            onChoose(place);
          }}
          onMouseEnter={() => onActive(index)}
        >
          <span className="combobox__name">{place.name}</span>
          <span className="combobox__detail">{place.detail}</span>
        </li>
      ))}
    </ul>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { photoSrc } from '../../api/photos';
import type { PhotoResponse } from '../../api/types';
import { MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_TYPES } from './profileForm';

type PhotoProblem = 'createProfile.photo.notImage' | 'createProfile.photo.tooBig';

/** Why a picked file cannot be uploaded, or null when it is fine. */
function checkPhoto(file: File): PhotoProblem | null {
  if (!PHOTO_TYPES.includes(file.type)) return 'createProfile.photo.notImage';
  if (file.size > MAX_PHOTO_BYTES) return 'createProfile.photo.tooBig';
  return null;
}

/**
 * Previews of picked files (object URLs). Each one is freed when its photo is removed or
 * replaced, and all of them when the page closes.
 */
function usePreviews() {
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const created = urls.current;
    return () => {
      for (const url of created) URL.revokeObjectURL(url);
      created.clear();
    };
  }, []);
  return {
    create(file: File) {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return url;
    },
    free(url: string | null | undefined) {
      if (url && urls.current.delete(url)) URL.revokeObjectURL(url);
    },
  };
}

/**
 * The profile picture: the saved one, or a newly picked file. The page uploads `file` when the
 * form is saved and then calls `markSaved` with the address the API returned.
 */
export function useAvatar(savedUrl: string | null, onEdit?: () => void) {
  const { t } = useTranslation();
  const previews = usePreviews();
  const [saved, setSaved] = useState(savedUrl);
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [problem, setProblem] = useState<PhotoProblem | null>(null);

  function choosePhoto(file: File | undefined) {
    setProblem(null);
    if (!file) return;
    const fileProblem = checkPhoto(file);
    if (fileProblem) {
      setProblem(fileProblem);
      return;
    }
    previews.free(picked?.url);
    setPicked({ file, url: previews.create(file) });
    onEdit?.();
  }

  function markSaved(url: string) {
    previews.free(picked?.url);
    setPicked(null);
    setSaved(url);
  }

  return {
    /** What to show: the picked file, else the saved picture, else null. */
    photoUrl: picked?.url ?? photoSrc(saved),
    /** A newly picked file that still has to be uploaded. */
    file: picked?.file ?? null,
    photoError: problem ? t(problem) : null,
    choosePhoto,
    markSaved,
  };
}

export type AvatarPhoto = ReturnType<typeof useAvatar>;

/** A gallery photo: saved (savedId) or picked and not uploaded yet (file). */
export interface GalleryItem {
  key: string;
  /** Full address to show it. */
  url: string;
  savedId: string | null;
  file: File | null;
}

const fromSaved = (photos: PhotoResponse[]): GalleryItem[] =>
  photos.map((photo) => ({ key: photo.id, url: photoSrc(photo.url), savedId: photo.id, file: null }));

let nextKey = 0;

/**
 * The 3 to 6 gallery photos. Changes stay here until the page saves them in one request
 * (PUT me/photos with `keepIds` and `newFiles`) and calls `markSaved` with the result.
 */
export function usePhotoGallery(saved: PhotoResponse[], onEdit?: () => void) {
  const { t } = useTranslation();
  const previews = usePreviews();
  const [items, setItems] = useState<GalleryItem[]>(() => fromSaved(saved));
  const [changed, setChanged] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function add(files: FileList | File[] | null) {
    setProblem(null);
    if (!files || files.length === 0) return;
    const added: GalleryItem[] = [];
    for (const file of Array.from(files)) {
      const fileProblem = checkPhoto(file);
      if (fileProblem) {
        setProblem(t(fileProblem));
        continue;
      }
      if (items.length + added.length >= MAX_PHOTOS) {
        setProblem(t('createProfile.photos.tooMany', { max: MAX_PHOTOS }));
        break;
      }
      added.push({ key: `new-${nextKey++}`, url: previews.create(file), savedId: null, file });
    }
    if (added.length === 0) return;
    setItems([...items, ...added]);
    setChanged(true);
    onEdit?.();
  }

  function remove(key: string) {
    setProblem(null);
    const item = items.find((candidate) => candidate.key === key);
    if (!item) return;
    if (item.file) previews.free(item.url);
    setItems(items.filter((candidate) => candidate.key !== key));
    setChanged(true);
    onEdit?.();
  }

  function markSaved(photos: PhotoResponse[]) {
    for (const item of items) if (item.file) previews.free(item.url);
    setItems(fromSaved(photos));
    setChanged(false);
  }

  return {
    items,
    /** True when something was added or removed since loading or the last save. */
    changed,
    problem,
    keepIds: items.flatMap((item) => (item.savedId ? [item.savedId] : [])),
    newFiles: items.flatMap((item) => (item.file ? [item.file] : [])),
    add,
    remove,
    markSaved,
  };
}

export type PhotoGallery = ReturnType<typeof usePhotoGallery>;

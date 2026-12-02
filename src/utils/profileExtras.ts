/** Extra, optional profile details the diner chooses to add. Kept on this phone (per account) for now. */
export interface ProfileExtras {
  avatar?: string; // small square JPEG as a data URL
  bio?: string;
  birthday?: string; // YYYY-MM-DD
  city?: string;
  diet?: string;
  cuisines?: string[];
}
const key = (id: string) => `menuz_profile_extras_v1:${id}`;

export function getExtras(id: string): ProfileExtras {
  try { return JSON.parse(localStorage.getItem(key(id)) || '{}'); } catch { return {}; }
}
export function saveExtras(id: string, e: ProfileExtras) {
  try { localStorage.setItem(key(id), JSON.stringify(e)); } catch { /* storage full: ignore */ }
}

/** Crop to a centred square and shrink so it stays small. */
export function fileToAvatar(file: File, size = 360): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      c.getContext('2d')!.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

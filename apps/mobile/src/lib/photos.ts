/** Bundled stock photos (Unsplash License, see assets/photos/CREDITS.md). Replace with real farm photos later. */
export const PHOTOS = {
  ponds: [
    require("../../assets/photos/pond-farm.jpg"),
    require("../../assets/photos/pond-palms.jpg"),
    require("../../assets/photos/pond-fields.jpg"),
    require("../../assets/photos/pond-sunset.jpg"),
  ],
  aerator: require("../../assets/photos/pond-aerator.jpg"),
  product: require("../../assets/photos/product-shrimp.jpg"),
  harvest: require("../../assets/photos/harvest-shrimp.jpg"),
  species: require("../../assets/photos/species-shrimp.jpg"),
  underwater: require("../../assets/photos/underwater.jpg"),
};

/** Stable photo for a record, so the same pond always shows the same picture. */
export function pondPhoto(key: string | number | undefined | null) {
  const s = String(key ?? "");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PHOTOS.ponds[h % PHOTOS.ponds.length];
}

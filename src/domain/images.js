/**
 * Browser-side image measurement. The backend re-checks every artwork record,
 * so this only gives the editor immediate feedback before an upload.
 */

/** Natural width/height of an image file, read in the browser. */
export function readImageDimensions(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    image.src = url;
  });
}

/** The ratio as a readable label, e.g. "2:3". */
export function ratioLabel(ratio) {
  if (!ratio) return "";
  const known = [
    { value: 2 / 3, label: "2:3" },
    { value: 16 / 9, label: "16:9" },
    { value: 4 / 5, label: "4:5" },
  ];
  const match = known.find((row) => Math.abs(row.value - ratio) < 0.001);
  return match?.label ?? "";
}
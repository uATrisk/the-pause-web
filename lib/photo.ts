const WIDTH = 640;
const HEIGHT = 800;

/**
 * Makes a small upright picture from any photo, in the browser. The original never leaves the device,
 * so its place and date are not sent either. Gives a JPEG as base64.
 */
export async function smallPhoto(file: File): Promise<string> {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const scale = Math.max(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight);
    const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const paint = canvas.getContext("2d")!;
    paint.fillStyle = "#fffaf0";
    paint.fillRect(0, 0, WIDTH, HEIGHT);
    // Faces are usually above the middle, so more is cut from the bottom.
    paint.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 3, w, h);
    return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
  } finally {
    URL.revokeObjectURL(address);
  }
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Tipografías de NeoPep CL para las imágenes al compartir (Inter para texto, Montserrat para títulos). OFL.
export async function ogFonts() {
  const [inter, montserrat] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Inter-Regular.woff")),
    readFile(join(process.cwd(), "assets/fonts/Montserrat-Bold.woff")),
  ]);
  return [
    { name: "Inter", data: inter, weight: 400 as const, style: "normal" as const },
    { name: "Montserrat", data: montserrat, weight: 700 as const, style: "normal" as const },
  ];
}

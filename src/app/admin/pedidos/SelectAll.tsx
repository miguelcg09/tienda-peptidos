"use client";

// Marca o desmarca todos los pedidos que se pueden eliminar (casillas del formulario "borrar-varios").
export function SelectAll() {
  return (
    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="h-4 w-4"
        onChange={(e) => document.querySelectorAll<HTMLInputElement>('input[form="borrar-varios"]').forEach((c) => (c.checked = e.currentTarget.checked))}
      />
      Marcar todos
    </label>
  );
}

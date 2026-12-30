export function ShareBar({ share }: { share: number }) {
  return (
    <span aria-hidden="true" className="w-16 max-sheet:hidden">
      <span
        className="block h-1.5 min-w-px rounded-mark bg-bar forced-color-adjust-none forced-colors:bg-[CanvasText]"
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}

import { LongList } from "./long-list";

export function NoteList({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null;
  return (
    <div>
      <LongList items={notes}>
        {(shown) => (
          <ul className="grid gap-1 px-1 text-soft sheet:px-0">
            {shown.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
      </LongList>
    </div>
  );
}

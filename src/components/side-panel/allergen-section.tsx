import { useId, useState } from "react";
import { ALLERGENS, type Allergen } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { ShowAllButton } from "../show-all-button";

type AllergenSectionProps = { marked: Allergen[] | null; onChange: (marked: Allergen[] | null) => void };

export function AllergenSection({ marked, onChange }: AllergenSectionProps) {
  const { messages, format } = useLocalization();
  const text = messages.storeroom.allergens;
  const names = messages.shopFloor.oven.allergens;
  const [isOpen, setIsOpen] = useState(false);
  const noteId = useId();
  const describe = () => {
    if (marked === null) return text.notMarked;
    return marked.length > 0 ? format.list(marked.map((allergen) => names[allergen])) : text.none;
  };

  function mark(allergen: Allergen, isMarked: boolean) {
    const others = (marked ?? []).filter((one) => one !== allergen);
    const next = ALLERGENS.filter((one) => others.includes(one) || (isMarked && one === allergen));
    onChange(next.length > 0 ? next : null);
  }

  return (
    <div>
      <ShowAllButton
        isOpen={isOpen}
        label={text.marked(describe())}
        onToggle={() => setIsOpen(!isOpen)}
        className="text-left"
      />
      {isOpen && (
        <fieldset aria-describedby={noteId} className="pt-1 pb-3">
          <legend className="sr-only">{text.title}</legend>
          <p id={noteId} className="mb-2 text-note text-soft">
            {text.note}
          </p>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((allergen) => (
              <AllergenMark
                key={allergen}
                label={names[allergen]}
                isMarked={marked?.includes(allergen) ?? false}
                onChange={(isMarked) => mark(allergen, isMarked)}
              />
            ))}
            <AllergenMark
              label={text.noneOfThese}
              isMarked={marked?.length === 0}
              onChange={(isMarked) => onChange(isMarked ? [] : null)}
            />
          </div>
        </fieldset>
      )}
    </div>
  );
}

type AllergenMarkProps = { label: string; isMarked: boolean; onChange: (isMarked: boolean) => void };

function AllergenMark({ label, isMarked, onChange }: AllergenMarkProps) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center rounded-control border border-field px-3 -outline-offset-2 outline-accent hover:bg-tint has-checked:border-accent has-checked:bg-band has-checked:font-semibold has-focus-visible:outline-2 forced-colors:has-checked:border-4">
      <input
        type="checkbox"
        checked={isMarked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        className="sr-only"
      />
      <span className="first-letter:uppercase">{label}</span>
    </label>
  );
}

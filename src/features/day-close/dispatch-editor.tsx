import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { MAX_UNITS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import type { DispatchedUnits, DispatchLine } from "./dispatch-lines";

type DispatchEditorProps = {
  title: string;
  lines: DispatchLine[];
  nameOf: (line: DispatchLine) => string;
  producedUnits?: number;
  onSaved: (units: DispatchedUnits) => void;
};

export function DispatchEditor({ title, lines, nameOf, producedUnits, onSaved }: DispatchEditorProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const { changes, change } = usePanel();
  const unitsOf = ({ key, units }: DispatchLine) => changes[key] ?? units;
  const total = lines.reduce((sum, line) => sum + unitsOf(line), 0);
  const missing = producedUnits === undefined ? 0 : total - producedUnits;
  return (
    <EditorPanel
      title={title}
      description={producedUnits === undefined ? undefined : text.bakedUnits(format.units(producedUnits))}
      saveLabel={text.useNumbers}
      warning={missing > 0 ? text.missingUnits(messages.unitCount(missing, format.units(missing))) : undefined}
      onSave={async () => onSaved(Object.fromEntries(lines.map((line) => [line.key, unitsOf(line)])))}
    >
      <p className="flex items-baseline gap-3 border-b border-line-soft pb-3">
        <span role="status" className="text-total font-semibold">
          {format.units(total)}
        </span>
        <span className="text-soft">{messages.units(total)}</span>
      </p>
      <ul>
        {lines
          .filter(({ order }) => order.units > 0)
          .map((line) => {
            const units = unitsOf(line);
            const { order, product, customer } = line;
            const isEdited = units !== order.units;
            return (
              <QuantityRow
                key={line.key}
                name={nameOf(line)}
                note={isEdited ? text.orderedUnits(format.units(order.units)) : undefined}
                label={text.dispatchedLabel(product.name, customer.shortName)}
                value={units}
                step={product.orderStep}
                maximum={MAX_UNITS}
                isEdited={isEdited}
                onChange={(typed) => change(line.key, typed, line.units)}
              />
            );
          })}
      </ul>
    </EditorPanel>
  );
}

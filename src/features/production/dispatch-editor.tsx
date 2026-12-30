import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { UnitsTotal } from "@/components/side-panel/units-total";
import { usePanel } from "@/components/side-panel/use-panel";
import { MAX_UNITS } from "@/domain/production-run";
import { describeUnits } from "@/i18n/describe-units";
import { useLocalization } from "@/i18n/localization-provider";
import type { CountedRow } from "./counted-numbers";
import type { DispatchLine } from "./dispatch-lines";

type DispatchEditorProps = {
  title: string;
  lines: DispatchLine[];
  nameOf: (line: DispatchLine) => string;
  producedUnits?: number;
  onSaved: (rows: CountedRow[]) => void;
};

export function DispatchEditor({ title, lines, nameOf, producedUnits, onSaved }: DispatchEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const { changes, change } = usePanel();
  const unitsOf = ({ key, units }: DispatchLine) => changes[key] ?? units;
  const total = lines.reduce((sum, line) => sum + unitsOf(line), 0);
  const missing = producedUnits === undefined ? 0 : total - producedUnits;
  return (
    <EditorPanel
      title={title}
      description={producedUnits === undefined ? undefined : text.bakedUnits(format.units(producedUnits))}
      saveLabel={text.useNumbers}
      warning={missing > 0 ? text.missingUnits(missing, describeUnits(localization, missing)) : undefined}
      onSave={async () =>
        onSaved(lines.map((line) => ({ key: line.key, counted: unitsOf(line), expected: line.order.units })))
      }
    >
      <UnitsTotal units={total} />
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
                onChange={(typed, isRefused) => change(line.key, typed, line.units, isRefused)}
              />
            );
          })}
      </ul>
    </EditorPanel>
  );
}

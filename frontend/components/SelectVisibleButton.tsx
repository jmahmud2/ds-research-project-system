/** Toggle every row currently on screen (search filter), not the whole table. */
import { Button } from "@/components/ui";

export function SelectVisibleButton({
  count,
  allChecked,
  onToggle,
}: {
  count: number;
  allChecked: boolean;
  onToggle: () => void;
}) {
  return (
    <Button onClick={onToggle} disabled={count === 0}>
      {allChecked ? "Clear selection" : `Select all visible (${count})`}
    </Button>
  );
}

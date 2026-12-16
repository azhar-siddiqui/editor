import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { IconGripVertical } from "@tabler/icons-react";
import { cn } from "cn";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface SortableListProps<T> {
  items: readonly T[];
  getId: (item: T) => string;
  /** Receives the items in their new order. */
  onReorder: (items: T[]) => void;
  /** Render a row; put `handle` where the drag grip should go. */
  renderItem: (item: T, handle: ReactNode) => ReactNode;
  className?: string;
}

/**
 * A vertical list the user can reorder by dragging a grip, or with the keyboard
 * (focus the grip, Space to lift, arrows to move, Space to drop).
 */
export function DataTableSortableList<T>({
  items,
  getId,
  onReorder,
  renderItem,
  className,
}: SortableListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map(getId);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onReorder(arrayMove([...items], from, to));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className={cn("flex flex-col gap-2", className)}>
          {items.map((item) => (
            <SortableRow key={getId(item)} id={getId(item)}>
              {(attributes, listeners) =>
                renderItem(item, <DragHandle attributes={attributes} listeners={listeners} />)
              }
            </SortableRow>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({
  id,
  children,
}: {
  id: string;
  children: (attributes: DraggableAttributes, listeners: DraggableSyntheticListeners) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("flex items-center gap-2", isDragging && "relative z-10 opacity-80")}
    >
      {children(attributes, listeners)}
    </li>
  );
}

function DragHandle({
  attributes,
  listeners,
}: {
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Drag to reorder"
            className="shrink-0 text-muted-foreground"
            {...attributes}
            {...listeners}
          />
        }
      >
        <IconGripVertical />
      </TooltipTrigger>
      <TooltipContent>Drag to reorder (or Space, then arrow keys)</TooltipContent>
    </Tooltip>
  );
}


"use client";

import type { WorkPossibility, TaskStatus } from "@/lib/types";
import { WorkPossibilityItem } from "./work-possibility-item";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";


interface WorkPossibilityListProps {
  workPossibilities: WorkPossibility[];
  allWorkPossibilities: WorkPossibility[];
  onEdit: (item: WorkPossibility) => void;
  onDelete: (id: string) => void;
  onCycleTaskStatus: (itemId: string, currentStatus: TaskStatus | undefined) => Promise<void>;
  onOpenDelayDialog: (taskId: string, taskDescription: string) => void;
  onOpenAdvanceDialog: (taskId: string, taskDescription: string) => void;
  isLoading?: boolean;
}

export function WorkPossibilityList({
  workPossibilities,
  allWorkPossibilities,
  onEdit,
  onDelete,
  onCycleTaskStatus,
  onOpenDelayDialog,
  onOpenAdvanceDialog,
  isLoading,
}: WorkPossibilityListProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
           <Skeleton key={i} className="h-[60px] w-full rounded-md bg-muted/50" />
        ))}
      </div>
    );
  }

  if (workPossibilities.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        No work possibilities added for this date yet.
      </p>
    );
  }

  return (
    <ScrollArea className="h-[60vh] md:h-[calc(100vh-450px)] min-h-[200px] pr-3">
      <div className="space-y-3">
        {workPossibilities.map((item) => (
          <WorkPossibilityItem
            key={item.id}
            item={item}
            allWorkPossibilities={allWorkPossibilities}
            onEdit={onEdit}
            onDelete={onDelete}
            onCycleTaskStatus={onCycleTaskStatus}
            onOpenDelayDialog={onOpenDelayDialog}
            onOpenAdvanceDialog={onOpenAdvanceDialog}
          />
        ))}
      </div>
    </ScrollArea>
  );
}

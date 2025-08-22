
"use client";

import * as React from "react";
import type { WorkPossibility, TaskStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Edit3, Trash2, CalendarDays, CheckCircle2, Loader2, Circle, Layers, Users, SkipForward, Network, SkipBack } from "lucide-react";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";

interface WorkPossibilityItemProps {
  item: WorkPossibility;
  allWorkPossibilities: WorkPossibility[];
  onEdit: (item: WorkPossibility) => void;
  onDelete: (id: string) => void;
  onCycleTaskStatus: (itemId: string, currentStatus: TaskStatus | undefined) => Promise<void>;
  onOpenDelayDialog: (taskId: string, taskDescription: string) => void;
  onOpenAdvanceDialog: (taskId: string, taskDescription: string) => void;
}

const statusDisplayConfig: Record<TaskStatus | 'default', { label: string; Icon: React.ElementType; buttonClasses: string; iconClasses: string }> = {
  todo: { label: "To Do", Icon: Circle, buttonClasses: "border-slate-400 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700", iconClasses: "text-slate-400" },
  inprogress: { label: "In Progress", Icon: Loader2, buttonClasses: "border-blue-500 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-800", iconClasses: "text-blue-500" },
  completed: { label: "Completed", Icon: CheckCircle2, buttonClasses: "border-green-500 text-green-600 hover:bg-green-100 dark:hover:bg-green-800", iconClasses: "text-green-500" },
  default: { label: "To Do", Icon: Circle, buttonClasses: "border-slate-400 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700", iconClasses: "text-slate-400" },
};


export function WorkPossibilityItem({ item, allWorkPossibilities, onEdit, onDelete, onCycleTaskStatus, onOpenDelayDialog, onOpenAdvanceDialog }: WorkPossibilityItemProps) {
  const [isCyclingStatus, setIsCyclingStatus] = React.useState(false);

  const { durationDays, remainingWorkingDays, status, projectPhase, availableResources } = item;
  let durationText = "";

  if (durationDays && durationDays > 0) {
    if (durationDays > 1 && remainingWorkingDays !== undefined ) {
      durationText = `${remainingWorkingDays} working day${remainingWorkingDays !== 1 ? 's' : ''} remaining`;
    } else {
      durationText = `${durationDays} working day${durationDays !== 1 ? 's' : ''} total`;
    }
  }

  const handleCycleStatus = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click or other parent events
    if (isCyclingStatus) return;
    setIsCyclingStatus(true);
    try {
      await onCycleTaskStatus(item.id, item.status);
    } catch (error) {
      // Error toast is handled in page.tsx
      console.error("Failed to cycle status from item:", error);
    } finally {
      setIsCyclingStatus(false);
    }
  };
  
  const currentDisplayStatus = item.status || 'todo';
  const displayConfig = statusDisplayConfig[currentDisplayStatus] || statusDisplayConfig.default;

  const dependencies = React.useMemo(() => {
    return (item.dependsOn || [])
      .map(depId => allWorkPossibilities.find(task => task.id === depId))
      .filter((task): task is WorkPossibility => !!task);
  }, [item.dependsOn, allWorkPossibilities]);


  return (
    <Card className="mb-3 shadow-sm hover:shadow-md transition-shadow duration-150 bg-card">
      <CardContent className="p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="flex-grow w-full sm:w-auto">
          <p className={cn(
            "text-sm text-card-foreground break-words",
            status === 'completed' && "line-through text-muted-foreground"
          )}>
            {item.description}
          </p>

          {(projectPhase || availableResources) && (
            <div className="mt-1.5 space-y-0.5">
              {projectPhase && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Layers className="h-3 w-3 text-card-foreground/60" />
                  <span>Phase: {projectPhase}</span>
                </div>
              )}
              {availableResources && (
                 <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="h-3 w-3 text-card-foreground/60" />
                  <span>Resources: {availableResources}</span>
                </div>
              )}
            </div>
          )}
          
          {dependencies.length > 0 && (
            <div className="mt-2 pt-2 border-t border-dashed">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                  <Network className="h-3.5 w-3.5" />
                  <span>Depends on:</span>
                </div>
                <ul className="pl-5 mt-1 space-y-0.5">
                  {dependencies.map(dep => (
                    <li key={dep.id} className="text-xs text-muted-foreground list-disc list-outside">
                      {dep.description}
                    </li>
                  ))}
                </ul>
            </div>
          )}


          <div className="flex flex-wrap gap-2 mt-2 items-center">
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "text-xs flex items-center gap-1 h-auto py-0.5 px-1.5 cursor-pointer transition-all duration-150 ease-in-out",
                displayConfig.buttonClasses,
                isCyclingStatus && "opacity-50 cursor-not-allowed"
              )}
              onClick={handleCycleStatus}
              disabled={isCyclingStatus}
              aria-label={`Cycle status for ${item.description}. Current status: ${displayConfig.label}`}
            >
              {isCyclingStatus ? (
                <Loader2 className={cn("h-3 w-3 animate-spin", displayConfig.iconClasses)} />
              ) : (
                <displayConfig.Icon className={cn("h-3 w-3", displayConfig.iconClasses, item.status === 'inprogress' && 'animate-spin')} />
              )}
              <span className="ml-1">{displayConfig.label}</span>
            </Button>
            {item.category && (
              <Badge variant="secondary" className="text-xs">
                {item.category}
              </Badge>
            )}
            {durationText && (
               <Badge variant="outline" className="text-xs flex items-center gap-1">
                <CalendarDays className="h-3 w-3" />
                {durationText}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex space-x-1.5 shrink-0 self-end sm:self-center mt-2 sm:mt-0">
          <Button
            variant="outline"
            size="icon"
            onClick={(e) => { e.stopPropagation(); onOpenAdvanceDialog(item.id, item.description);}}
            aria-label="Advance work possibility by 1 day"
            className="h-8 w-8 border-cyan-600/50 text-cyan-600 hover:bg-cyan-500/10"
            title="Advance 1 Day"
            disabled={isCyclingStatus}
          >
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={(e) => { e.stopPropagation(); onOpenDelayDialog(item.id, item.description);}}
            aria-label="Delay work possibility by 1 day"
            className="h-8 w-8 border-amber-600/50 text-amber-600 hover:bg-amber-500/10"
            title="Delay 1 Day"
            disabled={isCyclingStatus}
          >
            <SkipForward className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={(e) => { e.stopPropagation(); onEdit(item);}}
            aria-label="Edit work possibility"
            className="h-8 w-8 border-primary/50 text-primary hover:bg-primary/10"
            disabled={isCyclingStatus}
          >
            <Edit3 className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={(e) => { e.stopPropagation(); onDelete(item.id);}}
            aria-label="Delete work possibility"
            className="h-8 w-8 border-destructive/50 text-destructive hover:bg-destructive/10"
            disabled={isCyclingStatus}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

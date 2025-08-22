
"use client";

import { Badge } from "@/components/ui/badge";
import { Circle, Loader2, CheckCircle2 } from "lucide-react";
import type { TaskStatus } from "@/lib/types";

interface DailyStatusCounts {
  todo: number;
  inprogress: number;
  completed: number;
  total: number;
}

interface DailyStatusSummaryProps {
  summary: DailyStatusCounts | null;
}

interface StatusDisplayConfig {
  label: string;
  icon: React.ElementType;
  colorClasses: string; // Tailwind classes for badge color
  iconColorClasses: string; // Tailwind classes for icon color
  count: (summary: DailyStatusCounts) => number;
}

const statusConfig: Record<Exclude<TaskStatus, undefined>, StatusDisplayConfig> = {
  todo: {
    label: "To Do",
    icon: Circle,
    colorClasses: "border-slate-400 text-slate-500 bg-slate-50 dark:bg-slate-800",
    iconColorClasses: "text-slate-400",
    count: (summary) => summary.todo,
  },
  inprogress: {
    label: "In Progress",
    icon: Loader2,
    colorClasses: "border-blue-500 text-blue-600 bg-blue-50 dark:bg-blue-900/50",
    iconColorClasses: "text-blue-500",
    count: (summary) => summary.inprogress,
  },
  completed: {
    label: "Completed",
    icon: CheckCircle2,
    colorClasses: "border-green-500 text-green-600 bg-green-50 dark:bg-green-900/50",
    iconColorClasses: "text-green-500",
    count: (summary) => summary.completed,
  },
};

export function DailyStatusSummary({ summary }: DailyStatusSummaryProps) {
  if (!summary || summary.total === 0) {
    return null;
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2 items-center">
      {(Object.keys(statusConfig) as TaskStatus[]).map((statusKey) => {
        const config = statusConfig[statusKey];
        const count = config.count(summary);
        if (count > 0) {
          return (
            <Badge
              key={statusKey}
              variant="outline"
              className={`text-xs flex items-center gap-1.5 py-1 px-2 ${config.colorClasses}`}
            >
              <config.icon className={`h-3 w-3 ${config.iconColorClasses} ${statusKey === 'inprogress' ? 'animate-spin' : ''}`} />
              {config.label}: {count}
            </Badge>
          );
        }
        return null;
      })}
    </div>
  );
}

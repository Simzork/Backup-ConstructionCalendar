
"use client";

import * as React from "react";
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  isSameMonth,
  isToday as dateFnsIsToday,
  startOfWeek as dateFnsStartOfWeek,
  endOfWeek as dateFnsEndOfWeek,
  getISOWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight, Circle, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/lib/types";


export interface CalendarDayTaskInfo {
  id: string;
  description: string;
  category?: string;
  status: TaskStatus;
}

interface CalendarViewProps {
  currentMonthDate: Date;
  selectedDate: string | null; // YYYY-MM-DD
  datesWithWork: Map<string, CalendarDayTaskInfo[]>;
  highlightedTaskDates?: string[]; // Array of YYYY-MM-DD strings
  onMonthChange: (newMonthDate: Date) => void;
  onDateSelect: (date: string | null) => void;
}

const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const categoryColorMap: Record<string, string> = {
  "Afbraakwerken": "bg-orange-500",
  "Metselwerken": "bg-stone-500",
  "Deadline": "bg-slate-800",
  "Lift": "bg-sky-500",
  "Schrijnwerk": "bg-lime-500",
  "Sanitair": "bg-blue-500",
  "Elektriciteitswerken": "bg-yellow-400",
  "Ruwbouw": "bg-red-500",
  "Opmeten": "bg-teal-500",
  "Algemene werken": "bg-gray-400",
  "Glas": "bg-cyan-400",
  "Vloerplaat": "bg-rose-500",
  "Deuren": "bg-lime-600",
  "Ramen": "bg-green-500",
  "Verlichting": "bg-yellow-500",
  "Trap": "bg-fuchsia-500",
  "Afwerking": "bg-purple-500",
  "Vloertegels": "bg-amber-700",
  "Wandtegels": "bg-sky-300",
  "Natuursteen": "bg-zinc-500",
  "Toestellen": "bg-slate-400",
  "Vakantie": "bg-pink-400",
  "Raamdeco": "bg-indigo-400",
  "Parket": "bg-yellow-700",
  "Pleisterwerken": "bg-neutral-300",
  "Afmonteren Elektriciteit": "bg-amber-400",
  "Afmonteren Sanitair": "bg-blue-400",
  "Vloerisolatie": "bg-rose-300",
  "Chape/Pur": "bg-orange-300",
  "Schildertechniek": "bg-violet-500",
};
const defaultCategoryColor = "bg-primary";

const statusIconMap: Record<TaskStatus, { Icon: React.ElementType; color: string }> = {
  todo: { Icon: Circle, color: "text-slate-500" },
  inprogress: { Icon: Loader2, color: "text-blue-500" },
  completed: { Icon: CheckCircle2, color: "text-green-500" },
};

function getCategoryDotColor(category?: string): string {
  if (category && categoryColorMap[category]) {
    return categoryColorMap[category];
  }
  return defaultCategoryColor;
}

const getDayStatusHighlightClass = (tasks: CalendarDayTaskInfo[] | undefined): string => {
  if (!tasks || tasks.length === 0) return "";
  
  if (tasks.some(t => t.status === 'inprogress')) {
    return "border-blue-500/80";
  }
  if (tasks.some(t => t.status === 'todo')) {
    return "border-slate-500/80";
  }
  if (tasks.every(t => t.status === 'completed')) {
    return "border-green-500/80";
  }
  return "border-slate-500/80"; // Default if a mix of 'todo' and 'completed'
};


export function CalendarView({
  currentMonthDate,
  selectedDate,
  datesWithWork,
  highlightedTaskDates = [], // Default to empty array
  onMonthChange,
  onDateSelect,
}: CalendarViewProps) {
  const firstDayOfMonth = startOfMonth(currentMonthDate);
  const lastDayOfMonth = endOfMonth(currentMonthDate);

  const firstDayOfGrid = dateFnsStartOfWeek(firstDayOfMonth, { weekStartsOn: 1 });
  const lastDayOfGrid = dateFnsEndOfWeek(lastDayOfMonth, { weekStartsOn: 1 });

  const daysToDisplay = eachDayOfInterval({
    start: firstDayOfGrid,
    end: lastDayOfGrid,
  });

  const handlePrevMonth = () => {
    onMonthChange(subMonths(currentMonthDate, 1));
  };

  const handleNextMonth = () => {
    onMonthChange(addMonths(currentMonthDate, 1));
  };

  const handleDateClick = (day: Date) => {
    onDateSelect(format(day, "yyyy-MM-dd"));
  };

  const weeks: Date[][] = [];
  for (let i = 0; i < daysToDisplay.length; i += 7) {
    weeks.push(daysToDisplay.slice(i, i + 7));
  }

  return (
    <div className="p-4 bg-card rounded-lg shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <Button variant="outline" size="icon" onClick={handlePrevMonth} aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <h2 className="text-xl font-semibold text-foreground">
          {format(currentMonthDate, "MMMM yyyy")}
        </h2>
        <Button variant="outline" size="icon" onClick={handleNextMonth} aria-label="Next month">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
      <div className="grid grid-cols-[auto_repeat(7,minmax(0,1fr))] gap-1 text-center text-sm text-muted-foreground mb-2">
        <div className="font-medium p-2 text-muted-foreground/70">Wk</div>
        {dayNames.map((name) => (
          <div key={name} className="font-medium p-2">{name}</div>
        ))}
      </div>
      {weeks.map((week, weekIndex) => {
        const weekNumber = getISOWeek(week[0]); 
        return (
          <div key={`week-${weekIndex}`} className="grid grid-cols-[auto_repeat(7,minmax(0,1fr))] gap-1 mt-1">
            <div className="flex items-center justify-center text-xs font-medium text-muted-foreground/70 p-2">
              {weekNumber}
            </div>
            {week.map((day) => {
              const dayStr = format(day, "yyyy-MM-dd");
              const dayTasks = datesWithWork.get(dayStr);
              const dayHasWork = dayTasks && dayTasks.length > 0;
              const dayStatusClass = getDayStatusHighlightClass(dayTasks);

              const dayIsSelected = selectedDate === dayStr;
              const dayIsToday = dateFnsIsToday(day);
              const dayIsInCurrentMonth = isSameMonth(day, currentMonthDate);
              const dayOfWeekNum = getDay(day); 
              const isWeekend = dayOfWeekNum === 0 || dayOfWeekNum === 6;
              const isHighlighted = highlightedTaskDates.includes(dayStr);
              
              const dayClasses: string[] = [];
              if (dayIsSelected) {
                dayClasses.push("bg-primary text-primary-foreground hover:bg-primary/90");
              } else if (isHighlighted) {
                dayClasses.push("ring-2 ring-accent ring-offset-background ring-offset-1 bg-accent/20");
              } else if (dayIsToday) {
                dayClasses.push("bg-accent/30 text-accent-foreground font-semibold border-accent");
              } else if (isWeekend && dayIsInCurrentMonth) {
                dayClasses.push("bg-primary/10 dark:bg-primary/20 hover:bg-accent/20 text-foreground");
              } else if (dayIsInCurrentMonth) {
                dayClasses.push("bg-card hover:bg-accent/10 text-foreground");
              } else {
                dayClasses.push("bg-card text-muted-foreground opacity-50 hover:bg-muted/50");
              }

              return (
                <button
                  key={dayStr}
                  onClick={() => handleDateClick(day)}
                  className={cn(
                    "p-1 h-16 rounded-md text-left align-top transition-colors duration-150 ease-in-out relative focus:z-10 overflow-hidden",
                    dayHasWork ? `border-2 ${dayStatusClass}` : 'border',
                    "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1",
                    ...dayClasses
                  )}
                  aria-pressed={dayIsSelected}
                  aria-label={format(day, "MMMM d, yyyy")}
                >
                  <span className={cn(
                    "absolute top-1 right-1.5 text-xs font-medium",
                    dayIsSelected ? "text-primary-foreground" : dayIsInCurrentMonth ? "text-foreground/80" : "text-muted-foreground/60"
                  )}>
                    {format(day, "d")}
                  </span>

                  {dayHasWork && dayTasks && (
                    <Popover>
                      <PopoverTrigger asChild onClick={(e) => e.stopPropagation()} >
                        <div className="mt-3.5 space-y-0.5 px-1 cursor-default group">
                          <p className={cn(
                              "text-[10px] leading-tight truncate font-medium group-hover:underline",
                               (dayIsSelected || isHighlighted) ? "text-primary-foreground/90" : dayIsInCurrentMonth ? "text-foreground/90" : "text-muted-foreground/70"
                          )}>
                            {dayTasks.length > 1 ? `${dayTasks.length} tasks` : dayTasks[0].description}
                          </p>
                          <div className="flex space-x-0.5 items-center h-2">
                            {dayTasks.length === 1 && (
                              <span
                                className={cn(
                                  "block h-1.5 w-1.5 rounded-full",
                                  (dayIsSelected || isHighlighted) ? "bg-primary-foreground/80" : getCategoryDotColor(dayTasks[0].category)
                                )}
                                title={dayTasks[0].category || 'Task'}
                              />
                            )}
                            {dayTasks.length > 1 &&
                              Array.from(new Set(dayTasks.map(t => t.category))).slice(0, 3).map((category, index) => (
                                <span
                                  key={index}
                                  className={cn(
                                    "block h-1.5 w-1.5 rounded-full",
                                    (dayIsSelected || isHighlighted) ? "bg-primary-foreground/80" : getCategoryDotColor(category)
                                  )}
                                  title={category || 'Task'}
                                />
                              ))}
                          </div>
                        </div>
                      </PopoverTrigger>
                      <PopoverContent 
                        className="w-60 p-2 text-sm shadow-md rounded-md bg-popover text-popover-foreground" 
                        side="top" 
                        align="center"
                        onClick={(e) => e.stopPropagation()} 
                      >
                        <div className="font-semibold mb-1.5 text-center text-xs text-popover-foreground/80">{format(day, "EEEE, MMM d")}</div>
                        {dayTasks.length > 0 ? (
                          <ul className="space-y-1 max-h-40 overflow-y-auto">
                            {dayTasks.map(task => {
                              const Status = statusIconMap[task.status];
                              return (
                                <li key={task.id} className="flex items-start gap-1.5 p-1.5 rounded hover:bg-accent/10">
                                  <Status.Icon className={cn("h-3 w-3 shrink-0 mt-0.5", Status.color, task.status === 'inprogress' && 'animate-spin')} />
                                  <span className={cn("block h-2 w-2 rounded-full shrink-0 mt-1", getCategoryDotColor(task.category))} title={task.category} />
                                  <span className={cn("text-xs leading-tight", task.status === 'completed' && 'line-through text-muted-foreground')}>{task.description}</span>
                                </li>
                              )
                            })}
                          </ul>
                        ) : null}
                      </PopoverContent>
                    </Popover>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

    

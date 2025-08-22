
"use client";

import * as React from "react";
import { format, parseISO, startOfDay } from "date-fns";
import { Download, Plus, Upload, FileText, SkipBack, SkipForward } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Logo } from "@/components/logo";
import { CalendarView } from "@/components/calendar/calendar-view";
import type { CalendarDayTaskInfo } from "@/components/calendar/calendar-view";
import { WorkPossibilityList } from "@/components/work-management/work-possibility-list";
import { WorkPossibilityDialog } from "@/components/work-management/work-possibility-dialog";
import { DailyStatusSummary } from "@/components/work-management/daily-status-summary";
import type { WorkPossibility, TaskStatus } from "@/lib/types";
import { calculateWorkingDates } from "@/lib/date-utils";
import {
  addWorkPossibility,
  deleteWorkPossibility,
  updateWorkPossibility,
  getAllWorkPossibilities,
  exportAllWorkPossibilitiesToIcs,
  exportProjectTimelineToHtml,
  removeCategoryFromWorkItems,
  importWorkPossibilitiesFromIcs,
  delayWorkPossibility,
  advanceWorkPossibility,
} from "./actions";
import { ThemeToggleButton } from "@/components/theme-toggle-button";

const baseConstructionCategories = [
  "Afbraakwerken", "Metselwerken", "Deadline", "Lift", "Schrijnwerk", "Sanitair",
  "Elektriciteitswerken", "Ruwbouw", "Opmeten", "Algemene werken", "Glas", "Vloerplaat", "Deuren",
  "Ramen", "Verlichting", "Trap", "Afwerking",
  "Vloertegels", "Wandtegels", "Natuursteen", "Toestellen", "Vakantie", "Raamdeco", "Parket", 
  "Pleisterwerken", "Afmonteren Elektriciteit", "Afmonteren Sanitair", "Vloerisolatie", 
  "Chape/Pur", "Schildertechniek"
].sort((a, b) => a.localeCompare(b));

interface DailyStatusCounts {
  todo: number;
  inprogress: number;
  completed: number;
  total: number;
}

export default function WerfkalenderPage() {
  const { toast } = useToast();

  const [currentMonthDate, setCurrentMonthDate] = React.useState<Date>(startOfDay(new Date()));
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);

  const [allWorkItems, setAllWorkItems] = React.useState<WorkPossibility[]>([]);
  const [isLoadingWorkItems, setIsLoadingWorkItems] = React.useState(true);

  const [showDialog, setShowDialog] = React.useState(false);
  const [editingWorkPossibility, setEditingWorkPossibility] = React.useState<WorkPossibility | null>(null);
  const [highlightedTaskDates, setHighlightedTaskDates] = React.useState<string[]>([]);
  
  const [availableCategories, setAvailableCategories] = React.useState<string[]>(baseConstructionCategories);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [delayingTaskId, setDelayingTaskId] = React.useState<string | null>(null);
  const [delayingTaskDescription, setDelayingTaskDescription] = React.useState<string>("");
  const [advancingTaskId, setAdvancingTaskId] = React.useState<string | null>(null);
  const [advancingTaskDescription, setAdvancingTaskDescription] = React.useState<string>("");

  // State for filtering
  const [statusFilter, setStatusFilter] = React.useState<TaskStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');


  const handleAddNewCategory = (newCategory: string): boolean => {
    if (newCategory && !availableCategories.includes(newCategory)) {
      const updatedCategories = [...availableCategories, newCategory].sort((a, b) => a.localeCompare(b));
      setAvailableCategories(updatedCategories);
      toast({ title: "Category Added", description: `"${newCategory}" has been added for this session.` });
      return true;
    } else if (availableCategories.includes(newCategory)) {
      toast({ title: "Category Exists", description: `"${newCategory}" already exists.`, variant: "destructive" });
      return false;
    }
    return false;
  };

  const handleDeleteCategory = async (categoryToDelete: string) => {
    if (!categoryToDelete || !availableCategories.includes(categoryToDelete)) {
      toast({ title: "Error", description: "Category not found or cannot be deleted.", variant: "destructive" });
      return;
    }

    const updatedCategories = availableCategories.filter(c => c !== categoryToDelete);
    setAvailableCategories(updatedCategories);
    
    if (editingWorkPossibility?.category === categoryToDelete) {
        setEditingWorkPossibility(prev => prev ? {...prev, category: undefined} : null);
    }
    
    if (categoryFilter === categoryToDelete) {
        setCategoryFilter('all');
    }

    try {
      await removeCategoryFromWorkItems(categoryToDelete);
      toast({ title: "Category Deleted", description: `"${categoryToDelete}" has been removed for this session.` });
      await refetchAllWorkItems(); 
    } catch (error) {
      console.error("Failed to delete category from server:", error);
      toast({ title: "Server Error", description: "Could not fully remove category from all tasks.", variant: "destructive" });
    }
  };

  const refetchAllWorkItems = React.useCallback(() => {
    setIsLoadingWorkItems(true);
    getAllWorkPossibilities()
      .then(allItems => {
        setAllWorkItems(allItems);
      })
      // Errors will be caught by the nearest error boundary
      .finally(() => {
        setIsLoadingWorkItems(false);
      });
  }, []);

  React.useEffect(() => {
    refetchAllWorkItems();
  }, [refetchAllWorkItems]);
  
  const filteredAllItems = React.useMemo(() => {
    return allWorkItems
      .filter(item => statusFilter === 'all' || (item.status || 'todo') === statusFilter)
      .filter(item => categoryFilter === 'all' || item.category === categoryFilter);
  }, [allWorkItems, statusFilter, categoryFilter]);
  
  const datesWithWorkForCalendar = React.useMemo(() => {
    const datesMap = new Map<string, CalendarDayTaskInfo[]>();
    filteredAllItems.forEach(wp => {
      if (!wp.date) return;
      const effectiveDuration = wp.durationDays && wp.durationDays > 0 ? wp.durationDays : 1;
      const workingDates = calculateWorkingDates(wp.date, effectiveDuration);
      workingDates.forEach(d => {
        const dayData = datesMap.get(d) || [];
        dayData.push({
          id: wp.id,
          description: wp.description,
          category: wp.category,
          status: wp.status || 'todo',
        });
        datesMap.set(d, dayData);
      });
    });
    return datesMap;
  }, [filteredAllItems]);

  const workItemsForSelectedDate = React.useMemo(() => {
    if (!selectedDate) return [];
    
    const items = filteredAllItems.filter(wp => {
      if (!wp.date) return false;
      const effectiveDuration = wp.durationDays && wp.durationDays > 0 ? wp.durationDays : 1;
      const workingDates = calculateWorkingDates(wp.date, effectiveDuration);
      return workingDates.includes(selectedDate);
    });
  
    return items.map(item => {
      if (item.durationDays && item.durationDays > 0 && selectedDate) {
        const allWorkingDates = calculateWorkingDates(item.date, item.durationDays);
        const currentDayIndex = allWorkingDates.indexOf(selectedDate);
        if (currentDayIndex !== -1) {
          return {
            ...item,
            currentWorkingDayNumber: currentDayIndex + 1,
            remainingWorkingDays: item.durationDays - (currentDayIndex),
          };
        }
      }
      return item;
    });
  }, [filteredAllItems, selectedDate]);

  const dailyStatusSummary = React.useMemo(() => {
    if (!selectedDate) return null;
    const summary: DailyStatusCounts = { todo: 0, inprogress: 0, completed: 0, total: workItemsForSelectedDate.length };
    workItemsForSelectedDate.forEach(item => {
      const status = item.status || 'todo';
      summary[status]++;
    });
    return summary;
  }, [workItemsForSelectedDate, selectedDate]);


  React.useEffect(() => {
    if (editingWorkPossibility && editingWorkPossibility.date && editingWorkPossibility.durationDays) {
      const datesToHighlight = calculateWorkingDates(editingWorkPossibility.date, editingWorkPossibility.durationDays);
      setHighlightedTaskDates(datesToHighlight);
    } else {
      setHighlightedTaskDates([]);
    }
  }, [editingWorkPossibility]);

  const handleMonthChange = (newMonthDate: Date) => {
    setCurrentMonthDate(newMonthDate);
  };

  const handleDateSelect = (date: string | null) => {
    setSelectedDate(date);
    // When a date is selected, we don't reset global filters anymore
  };

  const handleOpenAddDialog = () => {
    setEditingWorkPossibility(null); 
    setShowDialog(true);
  };

  const handleEditWorkPossibility = (item: WorkPossibility) => {
    setEditingWorkPossibility(item);
    setShowDialog(true);
  };

  const handleDeleteWorkPossibility = async (id: string) => {
    try {
      await deleteWorkPossibility(id);
      toast({ title: "Success", description: "Work possibility deleted." });
      if (editingWorkPossibility?.id === id) {
        setEditingWorkPossibility(null); 
      }
      refetchAllWorkItems();
    } catch (error) {
      console.error("Failed to delete work possibility:", error);
      toast({ title: "Error", description: "Could not delete work possibility.", variant: "destructive" });
    }
  };

  const handleSaveWorkPossibility = async (data: Omit<WorkPossibility, 'id' | 'date'> & { id?: string }) => {
    if (!selectedDate && !data.id) { 
         toast({ title: "Error", description: "Please select a start date on the calendar.", variant: "destructive" });
         return;
    }
    
    const itemDate = data.id ? (allWorkItems.find(t => t.id === data.id)?.date) : selectedDate;

    if (!itemDate) {
        toast({ title: "Error", description: "Date information is missing.", variant: "destructive" });
        return;
    }

    try {
      if (data.id) { 
        await updateWorkPossibility(data.id, data);
        toast({ title: "Success", description: "Work possibility updated." });
      } else { 
        await addWorkPossibility({ ...data, date: itemDate });
        toast({ title: "Success", description: "Work possibility added." });
      }
      setShowDialog(false);
      setEditingWorkPossibility(null);
      refetchAllWorkItems();
    } catch (error) {
      console.error("Failed to save work possibility:", error);
      toast({ title: "Error", description: "Could not save work possibility.", variant: "destructive" });
    }
  };

  const handleCloseDialog = () => {
    setShowDialog(false);
    setEditingWorkPossibility(null);
  };

  const handleExportToOutlook = async () => {
    toast({ title: "Exporting...", description: "Generating ICS file for Outlook." });
    try {
      const icsData = await exportAllWorkPossibilitiesToIcs();
      if (icsData) {
        const blob = new Blob([icsData], { type: "text/calendar;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "werfkalender_schedule.ics";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        toast({ title: "Export Successful", description: "ICS file downloaded." });
      } else {
        toast({ title: "Export Failed", description: "No data to export or error generating file.", variant: "destructive" });
      }
    } catch (error) {
      console.error("Failed to export to Outlook:", error);
      toast({ title: "Export Error", description: "Could not generate ICS file.", variant: "destructive" });
    }
  };

  const handleExportProjectTimelineToHtml = async () => {
    toast({ title: "Exporting HTML...", description: `Generating project timeline HTML report.` });
    try {
      const htmlData = await exportProjectTimelineToHtml();
      if (htmlData) {
        const blob = new Blob([htmlData], { type: "text/html;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `werfkalender_project_timeline.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        toast({ title: "Export Successful", description: "HTML report downloaded." });
      } else {
        toast({ title: "Export Failed", description: "No data to export or error generating HTML file.", variant: "destructive" });
      }
    } catch (error) {
      console.error("Failed to export project timeline to HTML:", error);
      toast({ title: "Export Error", description: "Could not generate HTML report.", variant: "destructive" });
    }
  };


  const handleImportButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFromIcsFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    toast({ title: "Importing...", description: "Processing ICS file." });
    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result as string;
      if (content) {
        try {
          const importResult = await importWorkPossibilitiesFromIcs(content);
          toast({ title: "Import Successful", description: `${importResult.importedCount} tasks imported.` });
          refetchAllWorkItems(); 
        } catch (error) {
          console.error("Failed to import from ICS:", error);
          toast({ title: "Import Error", description: "Could not import tasks from ICS file. Ensure it's a valid .ics format.", variant: "destructive" });
        }
      } else {
        toast({ title: "Import Error", description: "Could not read file content.", variant: "destructive" });
      }
    };
    reader.onerror = () => {
      toast({ title: "Import Error", description: "Failed to read the file.", variant: "destructive" });
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCycleTaskStatus = async (itemId: string, currentStatus: TaskStatus | undefined) => {
    let nextStatus: TaskStatus;
    if (currentStatus === 'todo') {
      nextStatus = 'inprogress';
    } else if (currentStatus === 'inprogress') {
      nextStatus = 'completed';
    } else { // 'completed' or undefined
      nextStatus = 'todo';
    }

    try {
      await updateWorkPossibility(itemId, { status: nextStatus });
      toast({ title: "Status Updated", description: `Task status changed to ${nextStatus}.` });
      await refetchAllWorkItems();
    } catch (error) {
      console.error("Failed to cycle task status:", error);
      toast({ title: "Error", description: "Could not update task status.", variant: "destructive" });
    }
  };

  const handleOpenDelayDialog = (taskId: string, taskDescription: string) => {
    setDelayingTaskId(taskId);
    setDelayingTaskDescription(taskDescription);
  };

  const handleConfirmDelay = async () => {
    if (!delayingTaskId) return;
    try {
      const updatedTask = await delayWorkPossibility(delayingTaskId, 1); // Delay by 1 working day
      if (updatedTask) {
        toast({ title: "Task Delayed", description: `"${updatedTask.description}" has been delayed by 1 working day.` });
      } else {
        toast({ title: "Error", description: "Could not delay the task.", variant: "destructive" });
      }
      await refetchAllWorkItems();
    } catch (error) {
      console.error("Failed to delay task:", error);
      toast({ title: "Error", description: "An error occurred while delaying the task.", variant: "destructive" });
    } finally {
      setDelayingTaskId(null);
      setDelayingTaskDescription("");
    }
  };

  const handleOpenAdvanceDialog = (taskId: string, taskDescription: string) => {
    setAdvancingTaskId(taskId);
    setAdvancingTaskDescription(taskDescription);
  };

  const handleConfirmAdvance = async () => {
    if (!advancingTaskId) return;
    try {
      const updatedTask = await advanceWorkPossibility(advancingTaskId, 1); // Advance by 1 working day
      if (updatedTask) {
        toast({ title: "Task Advanced", description: `"${updatedTask.description}" has been advanced by 1 working day.` });
      } else {
        toast({ title: "Error", description: "Could not advance the task.", variant: "destructive" });
      }
      await refetchAllWorkItems();
    } catch (error) {
      console.error("Failed to advance task:", error);
      toast({ title: "Error", description: "An error occurred while advancing the task.", variant: "destructive" });
    } finally {
      setAdvancingTaskId(null);
      setAdvancingTaskDescription("");
    }
  };

  const formattedSelectedDate = selectedDate ? format(parseISO(selectedDate), "MMMM d, yyyy") : "Select a Date";

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between max-w-screen-2xl mx-auto px-4 md:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              accept=".ics"
              onChange={handleImportFromIcsFile}
              className="hidden"
              aria-hidden="true"
            />
            <Button variant="outline" onClick={handleImportButtonClick} className="h-9" title="Import ICS">
              <Upload className="h-4 w-4" />
              <span className="hidden md:inline ml-2">Import ICS</span>
            </Button>
            <Button variant="outline" onClick={handleExportToOutlook} className="h-9" title="Export Outlook">
              <Download className="h-4 w-4" />
              <span className="hidden md:inline ml-2">Export Outlook</span>
            </Button>
            <Button variant="outline" onClick={handleExportProjectTimelineToHtml} className="h-9" title="Export Timeline">
              <FileText className="h-4 w-4" />
              <span className="hidden md:inline ml-2">Export Timeline</span>
            </Button>
            <ThemeToggleButton />
          </div>
        </div>
      </header>

      <main className="flex-grow container max-w-screen-2xl mx-auto p-4 md:p-6 lg:p-8">
        <Accordion type="single" collapsible className="w-full mb-6" defaultValue="filters">
          <Card className="shadow-sm">
            <AccordionItem value="filters" className="border-b-0">
              <AccordionTrigger className="px-6">
                <div className="text-left">
                  <CardTitle>Global Filters</CardTitle>
                  <CardDescription>Filter the entire project calendar by status or category.</CardDescription>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6">
                <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
                  <div className="w-full sm:w-auto flex-grow space-y-2">
                      <Label>Status</Label>
                      <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as TaskStatus | 'all')}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Filter by status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Statuses</SelectItem>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="inprogress">In Progress</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                  </div>
                  <div className="w-full sm:w-auto flex-grow space-y-2">
                      <Label>Category</Label>
                      <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Filter by category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Categories</SelectItem>
                          {availableCategories.map(cat => (
                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Card>
        </Accordion>
        
        <div className="grid md:grid-cols-[minmax(0,_2fr)_minmax(0,_1fr)] gap-6">
          <section className="space-y-6">
            <CalendarView
              currentMonthDate={currentMonthDate}
              onMonthChange={handleMonthChange}
              selectedDate={selectedDate}
              onDateSelect={handleDateSelect}
              datesWithWork={datesWithWorkForCalendar}
              highlightedTaskDates={highlightedTaskDates}
            />
          </section>

          <aside className="lg:sticky lg:top-20 h-fit">
            <Card className="shadow-lg bg-card">
              <CardHeader>
                <CardTitle className="text-card-foreground">
                  {formattedSelectedDate}
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  {selectedDate
                    ? "Manage construction tasks and possibilities."
                    : "Click a date on the calendar to manage tasks."}
                </CardDescription>
                {selectedDate && dailyStatusSummary && dailyStatusSummary.total > 0 && (
                  <DailyStatusSummary summary={dailyStatusSummary} />
                )}
              </CardHeader>
              <CardContent>
                {selectedDate ? (
                  <>
                    <Button onClick={handleOpenAddDialog} className="mb-4 w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                      <Plus className="mr-2 h-4 w-4" /> Add Work Possibility
                    </Button>
                    <WorkPossibilityList
                      workPossibilities={workItemsForSelectedDate}
                      allWorkPossibilities={allWorkItems}
                      onEdit={handleEditWorkPossibility}
                      onDelete={handleDeleteWorkPossibility}
                      onCycleTaskStatus={handleCycleTaskStatus}
                      onOpenDelayDialog={handleOpenDelayDialog}
                      onOpenAdvanceDialog={handleOpenAdvanceDialog}
                      isLoading={isLoadingWorkItems}
                    />
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No date selected.
                  </p>
                )}
              </CardContent>
            </Card>
          </aside>
        </div>
      </main>
      
      {showDialog && (selectedDate || editingWorkPossibility?.id) && ( 
        <WorkPossibilityDialog
          isOpen={showDialog}
          onClose={handleCloseDialog}
          onSubmit={handleSaveWorkPossibility}
          initialData={editingWorkPossibility}
          selectedDate={selectedDate ?? editingWorkPossibility?.date ?? format(new Date(), "yyyy-MM-dd")}
          allTasks={allWorkItems}
          availableCategories={availableCategories}
          onAddNewCategory={handleAddNewCategory}
          onDeleteCategory={handleDeleteCategory}
          key={editingWorkPossibility?.id || 'new'}
        />
      )}

      {advancingTaskId && (
        <AlertDialog open={!!advancingTaskId} onOpenChange={(open) => { if (!open) setAdvancingTaskId(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Advance Task</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to advance the task "{advancingTaskDescription}" by 1 working day?
                This will shift its start date earlier, respecting weekends.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setAdvancingTaskId(null)}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmAdvance}>Confirm Advance</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {delayingTaskId && (
        <AlertDialog open={!!delayingTaskId} onOpenChange={(open) => { if (!open) setDelayingTaskId(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delay Task</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delay the task "{delayingTaskDescription}" by 1 working day?
                This will shift its start date forward, respecting weekends.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDelayingTaskId(null)}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDelay}>Confirm Delay</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
    

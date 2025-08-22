
"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { WorkPossibility, TaskStatus } from "@/lib/types";
import { Loader2, Plus, Trash2, Check, ChevronsUpDown, X } from "lucide-react";
import { format, parseISO } from "date-fns";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const workPossibilitySchema = z.object({
  description: z.string().min(3, "Name must be at least 3 characters long.").max(200, "Name must be at most 200 characters."),
  category: z.string().optional(),
  durationDays: z.coerce.number().int().min(1).max(365).optional(),
  status: z.enum(['todo', 'inprogress', 'completed']).optional(),
  projectPhase: z.string().max(100, "Max 100 characters.").optional(),
  availableResources: z.string().max(300, "Max 300 characters.").optional(),
  dependsOn: z.array(z.string()).optional(),
});

type WorkPossibilityFormData = z.infer<typeof workPossibilitySchema>;

interface WorkPossibilityDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<WorkPossibility, 'id' | 'date'> & { id?: string }) => Promise<void>;
  initialData?: Partial<WorkPossibility> | null;
  selectedDate: string;
  allTasks: WorkPossibility[];
  availableCategories: string[];
  onAddNewCategory: (newCategory: string) => boolean;
  onDeleteCategory: (categoryToDelete: string) => Promise<void>;
}

const NO_CATEGORY_FORM_VALUE = "";
const NO_CATEGORY_SELECT_ITEM_VALUE = "__NO_CATEGORY_SENTINEL__";

const statusOptions: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'inprogress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export function WorkPossibilityDialog({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  selectedDate,
  allTasks,
  availableCategories,
  onAddNewCategory,
  onDeleteCategory,
}: WorkPossibilityDialogProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [newCategoryName, setNewCategoryName] = React.useState("");
  const [categoryToDelete, setCategoryToDelete] = React.useState<string>("");
  const [isDeletingCategory, setIsDeletingCategory] = React.useState(false);

  const form = useForm<WorkPossibilityFormData>({
    resolver: zodResolver(workPossibilitySchema),
    defaultValues: {
      description: initialData?.description || "",
      category: initialData?.category || NO_CATEGORY_FORM_VALUE,
      durationDays: initialData?.durationDays || 1,
      status: initialData?.status || 'todo',
      projectPhase: initialData?.projectPhase || "",
      availableResources: initialData?.availableResources || "",
      dependsOn: initialData?.dependsOn || [],
    },
  });

  React.useEffect(() => {
    if (isOpen) {
      form.reset({
        description: initialData?.description || "",
        category: initialData?.category || NO_CATEGORY_FORM_VALUE,
        durationDays: initialData?.durationDays || 1,
        status: initialData?.status || 'todo',
        projectPhase: initialData?.projectPhase || "",
        availableResources: initialData?.availableResources || "",
        dependsOn: initialData?.dependsOn || [],
      });
      setNewCategoryName("");
      setCategoryToDelete("");
    }
  }, [isOpen, initialData, form]);

  const handleInternalAddNewCategory = () => {
    if (newCategoryName.trim()) {
      const added = onAddNewCategory(newCategoryName.trim());
      if (added) {
        form.setValue("category", newCategoryName.trim());
        setNewCategoryName("");
      }
    }
  };

  const handleInternalDeleteCategory = async () => {
    if (!categoryToDelete) {
      toast({ title: "Select Category", description: "Please select a category to delete.", variant: "destructive" });
      return;
    }
    setIsDeletingCategory(true);
    await onDeleteCategory(categoryToDelete);
    if (form.getValues("category") === categoryToDelete) {
        form.setValue("category", NO_CATEGORY_FORM_VALUE);
    }
    setCategoryToDelete("");
    setIsDeletingCategory(false);
  };

  const handleSubmit = async (data: WorkPossibilityFormData) => {
    setIsSubmitting(true);
    const submissionData: Omit<WorkPossibility, 'id' | 'date'> & { 
      id?: string; 
      category?: string; 
      durationDays?: number; 
      status?: TaskStatus;
      projectPhase?: string;
      availableResources?: string;
      dependsOn?: string[];
    } = {
      description: data.description,
      category: data.category === NO_CATEGORY_FORM_VALUE ? undefined : data.category,
      durationDays: data.durationDays || 1,
      status: data.status || 'todo',
      projectPhase: data.projectPhase || undefined,
      availableResources: data.availableResources || undefined,
      dependsOn: data.dependsOn || [],
    };
    if (initialData?.id) {
      submissionData.id = initialData.id;
    }
    await onSubmit(submissionData);
    setIsSubmitting(false);
  };

  const formattedDate = selectedDate ? format(parseISO(selectedDate), "MMMM d, yyyy") : "";
  const durationOptions = Array.from({ length: 365 }, (_, i) => i + 1);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg bg-card">
        <DialogHeader>
          <DialogTitle>{initialData?.id ? "Edit" : "Add"} Work Possibility</DialogTitle>
          <DialogDescription>
            {initialData?.id ? "Update the details for this work possibility." : `Add a new work possibility starting ${formattedDate}.`}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <div className="max-h-[65vh] overflow-y-auto space-y-4 pr-6 -mr-6 py-2">
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="e.g., Foundation Pouring, Install HVAC Unit"
                        className="resize-none h-24 bg-background border-input"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select
                      onValueChange={(value) => field.onChange(value as TaskStatus)}
                      value={field.value || 'todo'}
                    >
                      <FormControl>
                        <SelectTrigger className="bg-background border-input">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {statusOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="projectPhase"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project Phase (Optional)</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., Foundation, Framing, Finishing" 
                        {...field} 
                        className="bg-background border-input"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="availableResources"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Available Resources (Optional)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="e.g., 3-person crew, excavator, specific materials" 
                        {...field} 
                        className="resize-none h-20 bg-background border-input"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />


              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select
                      value={field.value === NO_CATEGORY_FORM_VALUE ? NO_CATEGORY_SELECT_ITEM_VALUE : field.value}
                      onValueChange={(selectedValue) => {
                        field.onChange(selectedValue === NO_CATEGORY_SELECT_ITEM_VALUE ? NO_CATEGORY_FORM_VALUE : selectedValue);
                      }}
                    >
                      <FormControl>
                        <SelectTrigger className="bg-background border-input">
                          <SelectValue placeholder="Select a category (optional)" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NO_CATEGORY_SELECT_ITEM_VALUE}>No Category</SelectItem>
                        {availableCategories.sort((a, b) => a.localeCompare(b)).map((category) => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Separator className="my-4" />
              <div className="text-sm font-medium text-foreground mb-2">Manage Categories</div>
              <div className="space-y-2 p-3 border rounded-md bg-muted/30">
                <div className="space-y-1">
                  <FormLabel htmlFor="newCategoryInput" className="text-xs">Add New Category</FormLabel>
                  <div className="flex items-center space-x-2">
                    <Input
                      id="newCategoryInput"
                      placeholder="Type new category name"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      className="bg-background border-input flex-grow h-9"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleInternalAddNewCategory}
                      disabled={!newCategoryName.trim() || isSubmitting || isDeletingCategory}
                      className="shrink-0 h-9"
                    >
                      <Plus className="mr-1 h-4 w-4" /> Add
                    </Button>
                  </div>
                </div>
                {availableCategories.length > 0 && (
                  <div className="space-y-1 pt-2">
                    <FormLabel htmlFor="deleteCategorySelect" className="text-xs">Delete Category</FormLabel>
                    <div className="flex items-center space-x-2">
                      <Select
                        value={categoryToDelete}
                        onValueChange={setCategoryToDelete}
                      >
                        <SelectTrigger id="deleteCategorySelect" className="bg-background border-input flex-grow h-9">
                          <SelectValue placeholder="Select category to delete" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableCategories.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {cat}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                       <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={!categoryToDelete || isSubmitting || isDeletingCategory}
                            className="shrink-0 h-9"
                          >
                            {isDeletingCategory ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />}
                             Delete
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will delete the category "{categoryToDelete}". This action cannot be undone and will remove the category from all existing work items.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel disabled={isDeletingCategory}>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={handleInternalDeleteCategory}
                              disabled={isDeletingCategory}
                              className="bg-destructive hover:bg-destructive/90"
                            >
                              {isDeletingCategory ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                              Confirm Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                )}
              </div>
              <Separator className="my-4" />

              <FormField
                control={form.control}
                name="durationDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration (Working Days)</FormLabel>
                    <Select
                      onValueChange={(value) => field.onChange(parseInt(value, 10))}
                      value={String(field.value || 1)}
                    >
                      <FormControl>
                        <SelectTrigger className="bg-background border-input">
                          <SelectValue placeholder="Select duration" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {durationOptions.map((days) => (
                          <SelectItem key={days} value={String(days)}>
                            {days} day{days > 1 ? 's' : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="dependsOn"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Depends On (Prerequisites)</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className={cn(
                              "w-full justify-between h-auto min-h-10",
                              !field.value?.length && "text-muted-foreground"
                            )}
                          >
                            <div className="flex gap-1 flex-wrap">
                              {field.value && field.value.length > 0
                                ? allTasks
                                  .filter(t => field.value?.includes(t.id))
                                  .map((task) => (
                                      <Badge
                                        variant="secondary"
                                        key={task.id}
                                        className="mr-1"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const newValue = field.value?.filter((id) => id !== task.id);
                                          field.onChange(newValue);
                                        }}
                                      >
                                        {task.description}
                                        <X className="ml-1 h-3 w-3 cursor-pointer" />
                                      </Badge>
                                    ))
                                : "Select tasks..."}
                            </div>
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command>
                          <CommandInput placeholder="Search tasks..." />
                          <CommandEmpty>No task found.</CommandEmpty>
                          <CommandList>
                              <CommandGroup>
                              {allTasks
                                .filter((task) => !initialData?.id || task.id !== initialData.id)
                                .map((task) => (
                                  <CommandItem
                                    key={task.id}
                                    value={task.description}
                                    onSelect={() => {
                                      const isSelected = field.value?.includes(task.id);
                                      const newValue = isSelected
                                        ? field.value?.filter((id) => id !== task.id)
                                        : [...(field.value || []), task.id];
                                      field.onChange(newValue);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        field.value?.includes(task.id)
                                          ? "opacity-100"
                                          : "opacity-0"
                                      )}
                                    />
                                    {task.description}
                                  </CommandItem>
                                ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting || isDeletingCategory}>
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isSubmitting || isDeletingCategory} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {initialData?.id ? "Save Changes" : "Add Possibility"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

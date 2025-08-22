"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getAiSuggestionsAction } from "@/app/actions";
import type { SuggestWorkPossibilitiesInput, SuggestWorkPossibilitiesOutput } from "@/ai/flows/suggest-work-possibilities";
import { useToast } from "@/hooks/use-toast";
import { Lightbulb, Loader2, Plus, Sparkles, Wand2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, parseISO } from "date-fns";

const suggestionsSchema = z.object({
  projectPhase: z.string().min(3, "Project phase is required.").max(100, "Max 100 characters."),
  availableResources: z.string().min(3, "Available resources are required.").max(200, "Max 200 characters."),
  historicalData: z.string().max(300, "Max 300 characters.").optional(),
});

type SuggestionsFormData = z.infer<typeof suggestionsSchema>;

interface AiSuggestionsPanelProps {
  selectedDate: string; // YYYY-MM-DD
  onSuggestionSelect: (suggestionText: string) => void;
}

export function AiSuggestionsPanel({ selectedDate, onSuggestionSelect }: AiSuggestionsPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [suggestions, setSuggestions] = React.useState<SuggestWorkPossibilitiesOutput | null>(null);
  const { toast } = useToast();
  
  const formattedDate = selectedDate ? format(parseISO(selectedDate), "MMMM d, yyyy") : "";


  const form = useForm<SuggestionsFormData>({
    resolver: zodResolver(suggestionsSchema),
    defaultValues: {
      projectPhase: "",
      availableResources: "",
      historicalData: "",
    },
  });

  const handleGetSuggestions = async (data: SuggestionsFormData) => {
    setIsLoading(true);
    setSuggestions(null);
    try {
      const input: SuggestWorkPossibilitiesInput = {
        date: selectedDate,
        projectPhase: data.projectPhase,
        availableResources: data.availableResources,
        historicalData: data.historicalData || "", 
      };
      const result = await getAiSuggestionsAction(input);
      setSuggestions(result);
      if (result.suggestedTasks.length === 0 || result.suggestedTasks[0].startsWith("Error fetching")) {
        toast({
          title: "AI Suggestions",
          description: result.reasoning || "No suggestions could be generated or an error occurred.",
          variant: "destructive",
        });
      } else {
         toast({
          title: "AI Suggestions Received",
          description: "Review the suggestions below.",
        });
      }
    } catch (error) {
      console.error("Failed to get AI suggestions:", error);
      toast({
        title: "Error",
        description: "Could not fetch AI suggestions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="shadow-lg bg-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-card-foreground">
          <Sparkles className="h-6 w-6 text-primary" />
          AI Work Suggestions
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          Get AI-powered task suggestions based on project context for {formattedDate}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleGetSuggestions)} className="space-y-4">
            <FormField
              control={form.control}
              name="projectPhase"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-card-foreground">Current Project Phase</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Foundation, Framing, Interior Finishing" {...field} className="bg-background border-input" />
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
                  <FormLabel className="text-card-foreground">Available Resources for {formattedDate}</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., 5-person crew, crane access, all concrete materials" className="resize-none bg-background border-input h-20" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="historicalData"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-card-foreground">Specific Historical Data/Constraints (Optional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., Similar project X took 3 days for this phase. Rain forecasted." className="resize-none bg-background border-input h-20" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={isLoading} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="mr-2 h-4 w-4" />
              )}
              Get Suggestions
            </Button>
          </form>
        </Form>

        {suggestions && (
          <div className="mt-6">
            <h3 className="text-lg font-semibold mb-2 text-card-foreground">Suggested Tasks:</h3>
            {suggestions.suggestedTasks.length > 0 && !suggestions.suggestedTasks[0].startsWith("Error fetching") ? (
              <>
                <ScrollArea className="h-[150px] rounded-md border border-input p-3 bg-background">
                  <ul className="space-y-2">
                    {suggestions.suggestedTasks.map((task, index) => (
                      <li key={index} className="flex items-start justify-between gap-2 p-2 rounded-md hover:bg-accent/20 transition-colors">
                        <span className="text-sm text-foreground flex-grow">{task}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onSuggestionSelect(task)}
                          className="text-primary hover:text-primary/80 shrink-0 px-2 py-1 h-auto"
                          aria-label={`Add suggestion: ${task}`}
                        >
                          <Plus className="mr-1 h-3 w-3" /> Add
                        </Button>
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
                {suggestions.reasoning && (
                   <div className="mt-4 p-3 bg-primary/10 border border-primary/20 rounded-md text-sm text-primary">
                    <p className="font-semibold mb-1">AI Reasoning:</p>
                    <p className="opacity-90">{suggestions.reasoning}</p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground p-3 border border-input rounded-md bg-background">{suggestions.reasoning || "No suggestions available or an error occurred."}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

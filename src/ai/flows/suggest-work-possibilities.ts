// 'use server';

/**
 * @fileOverview Suggests work possibilities based on project phase and available resources.
 *
 * - suggestWorkPossibilities - A function that suggests work possibilities for a given date.
 * - SuggestWorkPossibilitiesInput - The input type for the suggestWorkPossibilities function.
 * - SuggestWorkPossibilitiesOutput - The return type for the suggestWorkPossibilities function.
 */

'use server';

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestWorkPossibilitiesInputSchema = z.object({
  date: z.string().describe('The date for which to suggest work possibilities (YYYY-MM-DD).'),
  projectPhase: z.string().describe('The current phase of the construction project.'),
  availableResources: z.string().describe('A description of the resources available for the given date.'),
  historicalData: z.string().describe('Historical data about similar projects and their tasks.'),
});
export type SuggestWorkPossibilitiesInput = z.infer<typeof SuggestWorkPossibilitiesInputSchema>;

const SuggestWorkPossibilitiesOutputSchema = z.object({
  suggestedTasks: z.array(z.string()).describe('An array of suggested construction tasks for the given date.'),
  reasoning: z.string().describe('The AI reasoning behind the suggested tasks.'),
});
export type SuggestWorkPossibilitiesOutput = z.infer<typeof SuggestWorkPossibilitiesOutputSchema>;

export async function suggestWorkPossibilities(input: SuggestWorkPossibilitiesInput): Promise<SuggestWorkPossibilitiesOutput> {
  return suggestWorkPossibilitiesFlow(input);
}

const suggestWorkPossibilitiesPrompt = ai.definePrompt({
  name: 'suggestWorkPossibilitiesPrompt',
  input: {schema: SuggestWorkPossibilitiesInputSchema},
  output: {schema: SuggestWorkPossibilitiesOutputSchema},
  prompt: `You are an AI assistant helping a construction project manager plan work for a specific date.

  Based on the project's current phase, available resources, and historical data from similar projects, suggest potential construction tasks for the given date.
  Explain the reasoning behind the task suggestions.

  Date: {{{date}}}
  Project Phase: {{{projectPhase}}}
  Available Resources: {{{availableResources}}}
  Historical Data: {{{historicalData}}}

  Provide the output in JSON format.
  `,
});

const suggestWorkPossibilitiesFlow = ai.defineFlow(
  {
    name: 'suggestWorkPossibilitiesFlow',
    inputSchema: SuggestWorkPossibilitiesInputSchema,
    outputSchema: SuggestWorkPossibilitiesOutputSchema,
  },
  async input => {
    const {output} = await suggestWorkPossibilitiesPrompt(input);
    return output!;
  }
);

import { Injectable } from '@angular/core';
import { GoogleGenAI, Type } from '@google/genai';
import { UserInput, Slideshow } from '../models';

@Injectable({
  providedIn: 'root',
})
export class GeminiService {
  private ai: GoogleGenAI;
  
  constructor() {
    // WARNING: This is for demonstration purposes. In a real application,
    // the API key should be handled securely and not exposed on the client-side.
    // The environment variable is a placeholder for the build process.
    if (!process.env.API_KEY) {
        console.error("API_KEY environment variable not set.");
    }
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
  }

  async formatNotesIntoSlides(userInput: UserInput): Promise<Slideshow> {
    const model = 'gemini-2.5-flash';
    const systemInstruction = `You are an expert presentation designer and information architect. Your task is to take unstructured user notes and reformat them into a series of clear, concise, and visually appealing slides.

**Core Directives:**
- **Analyze and Structure:** Read the user's notes to understand the main ideas, hierarchy, and flow. Group related information together.
- **Create Slides:** Divide the content into logical slides. Each slide must have a short, impactful title.
- **Summarize and Refine:** The content on each slide should be concise. Use bullet points (using the '*' character) for lists, short paragraphs for explanations, and highlight key terms. Do not create slides with only one or two words.
- **Format Correctly:** If the notes contain code snippets, format them within markdown-style triple backticks (\`\`\`).
- **Maintain Intent:** The final slide deck should accurately reflect the meaning and key information from the original notes.

The output must be a JSON array, where each object represents a single slide.
    `;
    
    const prompt = `
      Please format the following notes into a slide presentation.
      
      Presentation Title: ${userInput.title}
      
      Raw Notes:
      ---
      ${userInput.notes}
      ---
    `;

    const schema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'A short, impactful title for the slide.' },
          content: { type: Type.STRING, description: 'The refined content for the slide, formatted with paragraphs, lists (*), and markdown code blocks (```).' },
        },
        required: ["title", "content"]
      }
    };

    try {
      const response = await this.ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      });
      const jsonText = response.text.trim();
      return JSON.parse(jsonText) as Slideshow;
    } catch (error) {
      console.error('Error generating slides:', error);
      throw new Error('Failed to generate the slides. The AI model may be temporarily unavailable or the request was blocked.');
    }
  }
}

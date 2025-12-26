import { ChangeDetectionStrategy, Component, computed, inject, signal, WritableSignal } from '@angular/core';
import { GeminiService } from './services/gemini.service';
import { Slide, Slideshow, UserInput, FormattedContent } from './models';
import PptxGenJS from 'pptxgenjs';

type AppState = 'initial' | 'generating' | 'displayingSlides' | 'error';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private geminiService = inject(GeminiService);

  state: WritableSignal<AppState> = signal('initial');
  slideshow = signal<Slideshow | null>(null);
  errorMessage = signal<string | null>(null);
  copiedSlideIndex = signal<number | null>(null);
  
  isLoading = computed(() => this.state() === 'generating');

  userInput = signal<UserInput>({
    title: 'Python Data Structures',
    notes: 'Lists are ordered, mutable collections. You can add items with .append() or .insert(). Dictionaries are key-value pairs, unordered. Use keys to access values. Good for lookups. Sets are unordered collections of unique elements. Good for removing duplicates.'
  });
  
  async generateSlides(): Promise<void> {
    this.state.set('generating');
    this.slideshow.set(null);
    this.errorMessage.set(null);
    this.copiedSlideIndex.set(null);

    try {
      const slides = await this.geminiService.formatNotesIntoSlides(this.userInput());
      this.slideshow.set(slides);
      this.state.set('displayingSlides');
    } catch (error: any) {
      this.errorMessage.set(error.message || 'An unknown error occurred.');
      this.state.set('error');
    }
  }

  startOver(): void {
    this.state.set('initial');
    this.slideshow.set(null);
    this.errorMessage.set(null);
  }

  formatContent(content: string): FormattedContent[] {
    const formatted: FormattedContent[] = [];
    const lines = content.split('\n');
    let inCodeBlock = false;
    let codeAccumulator = '';

    for (const line of lines) {
      if (line.trim().startsWith('```')) {
        if (inCodeBlock) {
          formatted.push({ type: 'code', text: codeAccumulator.trim() });
          codeAccumulator = '';
        }
        inCodeBlock = !inCodeBlock;
        continue;
      }

      if (inCodeBlock) {
        codeAccumulator += line + '\n';
      } else {
        const trimmedLine = line.trim();
        if (trimmedLine.length === 0) continue;

        if (trimmedLine.startsWith('*')) {
          formatted.push({ type: 'listitem', text: trimmedLine.substring(1).trim() });
        } else {
          formatted.push({ type: 'paragraph', text: trimmedLine });
        }
      }
    }
    if (codeAccumulator) {
      formatted.push({ type: 'code', text: codeAccumulator.trim() });
    }
    return formatted;
  }
  
  updateTitle(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.userInput.update(u => ({...u, title: value}));
  }
  
  updateNotes(event: Event) {
    const value = (event.target as HTMLTextAreaElement).value;
    this.userInput.update(u => ({...u, notes: value}));
  }

  exportToPptx(): void {
    const slides = this.slideshow();
    if (!slides) return;

    const pptx = new PptxGenJS();
    
    pptx.layout = 'LAYOUT_WIDE';
    
    // Define a master slide for code blocks
    pptx.defineSlideMaster({
      title: 'CODE_SLIDE',
      background: { color: '1F2937' }, // slate-800
      objects: [
        {
          'rect': { x: 0, y: 0, w: '100%', h: '100%', fill: { color: '1F2937' } },
        },
        {
          'placeholder': {
            options: { name: 'title', type: 'title', x: 0.5, y: 0.25, w: 12.33, h: 1.0, fontSize: 32, color: '06B6D4', align: 'left' },
            text: 'Slide Title',
          }
        },
        {
          'placeholder': {
            options: { name: 'body', type: 'body', x: 0.5, y: 1.5, w: 12.33, h: 5.25, fontSize: 18, color: 'E2E8F0' },
            text: 'Slide Content',
          }
        },
      ],
    });

    for (const slideData of slides) {
      const slide = pptx.addSlide({ masterName: 'CODE_SLIDE' });
      slide.addText(slideData.title, { placeholder: 'title' });
      
      const formattedContent = this.formatContent(slideData.content);
      let textObjects: PptxGenJS.TextProps[] = [];

      for(const item of formattedContent) {
        switch(item.type) {
          case 'paragraph':
            textObjects.push({ text: item.text, options: { breakLine: true } });
            break;
          case 'listitem':
            textObjects.push({ text: item.text, options: { bullet: true, breakLine: true } });
            break;
          case 'code':
            textObjects.push({ 
                text: item.text, 
                options: { 
                  fontFace: 'Courier New', 
                  fill: { color: '0F172A' }, // slate-900
                  color: 'F0F9FF', // light blue
                  breakLine: true,
                  margin: 10,
                }
            });
            break;
        }
      }
      slide.addText(textObjects, { placeholder: 'body' });
    }

    pptx.writeFile({ fileName: `${this.userInput().title.replace(/ /g, '_')}.pptx` });
  }

  copySlideContent(slide: Slide, index: number): void {
    const content = `Title: ${slide.title}\n\n${slide.content}`;
    navigator.clipboard.writeText(content).then(() => {
      this.copiedSlideIndex.set(index);
      setTimeout(() => {
        if(this.copiedSlideIndex() === index) {
            this.copiedSlideIndex.set(null);
        }
      }, 2000);
    });
  }
}

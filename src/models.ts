export interface Slide {
  title: string;
  content: string;
}

export interface Slideshow extends Array<Slide> {}

export interface UserInput {
  title: string;
  notes: string;
}

export interface FormattedContent {
  type: 'paragraph' | 'listitem' | 'code';
  text: string;
}

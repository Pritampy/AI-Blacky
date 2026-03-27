import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import PptxGenJS from 'pptxgenjs';

export interface SlideContent {
  title: string;
  bullets?: string[];
  imageUrl?: string;
}

export interface PresentationOptions {
  title: string;
  author?: string;
  theme?: 'modern' | 'corporate' | 'creative' | 'dark' | 'gradient';
  slides: SlideContent[];
}

interface ThemeColors {
  bg: string;
  title: string;
  body: string;
  accent: string;
  bullet: string;
}

const THEMES: Record<string, ThemeColors> = {
  modern: {
    bg: 'FFFFFF',
    title: '1A1A2E',
    body: '333333',
    accent: '00B4D8',
    bullet: '0077B6'
  },
  corporate: {
    bg: 'FFFFFF',
    title: '002B5B',
    body: '333333',
    accent: '2C7873',
    bullet: '16425D'
  },
  creative: {
    bg: 'FFF8F0',
    title: 'E94560',
    body: '1A1A2E',
    accent: 'FF6B6B',
    bullet: 'E94560'
  },
  dark: {
    bg: '1A1A2E',
    title: 'FFFFFF',
    body: 'CCCCCC',
    accent: '00D9FF',
    bullet: '00D9FF'
  },
  gradient: {
    bg: 'FFFFFF',
    title: '667EEA',
    body: '333333',
    accent: '764BA2',
    bullet: '667EEA'
  }
};

const DEFAULT_THEME = 'modern';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 0, b: 0 };
}

export async function createPresentation(options: PresentationOptions): Promise<string> {
  const theme = THEMES[options.theme || DEFAULT_THEME];
  const colors = theme || THEMES[DEFAULT_THEME];
  
  const pres = new PptxGenJS();
  
  pres.author = options.author || 'Ubuntu AI Agent';
  pres.title = options.title;
  pres.subject = 'AI Generated Presentation';
  
  // Master slide layout
  pres.layout = 'LAYOUT_16x9';
  
  // Title Slide
  const titleSlide = pres.addSlide();
  titleSlide.background = { color: colors.bg };
  
  titleSlide.addText(options.title, {
    x: 0.5, y: 2.5, w: 9, h: 1.5,
    fontSize: 44,
    fontFace: 'Arial',
    color: colors.title,
    bold: true,
    align: 'center'
  });
  
  titleSlide.addText(options.author || 'Created by Ubuntu AI Agent', {
    x: 0.5, y: 4.5, w: 9, h: 0.5,
    fontSize: 18,
    fontFace: 'Arial',
    color: colors.accent,
    align: 'center'
  });
  
  // Add decorative shape
  titleSlide.addShape(pres.ShapeType.rect, {
    x: 3.5, y: 5.5, w: 3, h: 0.08,
    fill: { color: colors.accent }
  });
  
  // Content Slides
  for (const slideContent of options.slides) {
    const slide = pres.addSlide();
    slide.background = { color: colors.bg };
    
    // Title bar
    slide.addShape(pres.ShapeType.rect, {
      x: 0, y: 0, w: 10, h: 0.8,
      fill: { color: colors.accent }
    });
    
    // Slide title
    slide.addText(slideContent.title, {
      x: 0.5, y: 0.15, w: 9, h: 0.5,
      fontSize: 24,
      fontFace: 'Arial',
      color: 'FFFFFF',
      bold: true
    });
    
    // Content area
    if (slideContent.bullets && slideContent.bullets.length > 0) {
      slide.addText(slideContent.bullets.map((bullet, i) => {
        return { text: bullet, options: { bullet: { type: 'bullet', color: colors.bullet } } };
      }), {
        x: 0.5, y: 1.3, w: 9, h: 4.5,
        fontSize: 18,
        fontFace: 'Arial',
        color: colors.body,
        lineSpacing: 35
      });
    }
    
    // Page number
    slide.addText('Slide ' + (options.slides.indexOf(slideContent) + 2), {
      x: 8.5, y: 5.2, w: 1, h: 0.3,
      fontSize: 10,
      fontFace: 'Arial',
      color: colors.bullet,
      align: 'right'
    });
  }
  
  // Save to Downloads folder  
  const fileName = `presentation_${Date.now()}.pptx`;
  const outputPath = path.join(os.homedir(), 'Downloads', fileName);
  
  // Use writeFile method instead
  const buffer = await pres.write({ outputType: 'nodebuffer' });
  fs.writeFileSync(outputPath, buffer as Buffer);
  
  return outputPath;
}

export function getAvailableThemes(): string[] {
  return Object.keys(THEMES);
}

export function getThemePreview(themeName: string): ThemeColors | null {
  return THEMES[themeName] || null;
}

export default { createPresentation, getAvailableThemes, getThemePreview };

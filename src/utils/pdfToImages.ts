import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_WIDTH = 1600;
const JPEG_QUALITY = 0.82;

export interface PdfSplitProgress {
  currentFile: string;
  processedPages: number;
  totalEstimatedPages: number;
}

async function canvasToJpegFile(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Failed to encode JPEG for ${filename}`));
          return;
        }
        resolve(new File([blob], filename, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      JPEG_QUALITY
    );
  });
}

async function downscaleImageFile(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      try {
        const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
        const targetWidth = Math.round(img.width * scale);
        const targetHeight = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not initialize 2D canvas context');
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const baseName = file.name.replace(/\.[^.]+$/, '');
        const compressed = await canvasToJpegFile(canvas, `${baseName}.jpg`);
        resolve(compressed);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not load image ${file.name}`));
    };

    img.src = objectUrl;
  });
}

async function renderPdfToJpegs(
  file: File,
  onPageDone: (pageNum: number, totalPages: number) => void
): Promise<File[]> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const baseName = file.name.replace(/\.[^.]+$/, '');
  const output: File[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1 });
    const scale =
      unscaledViewport.width > MAX_WIDTH
        ? MAX_WIDTH / unscaledViewport.width
        : Math.min(2, MAX_WIDTH / unscaledViewport.width);

    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
    const jpegFile = await canvasToJpegFile(
      canvas,
      `${baseName}_page_${String(pageNum).padStart(3, '0')}.jpg`
    );
    output.push(jpegFile);
    onPageDone(pageNum, pdf.numPages);
  }

  return output;
}

/**
 * Converts dropped PDFs and images into compressed JPEGs (max 1600px width)
 * on the client so NestJS memory stays minimal.
 */
export async function prepareFilesForOcr(
  files: File[],
  onProgress?: (progress: PdfSplitProgress) => void
): Promise<File[]> {
  const result: File[] = [];
  let processedPages = 0;

  for (const file of files) {
    const isPdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      const pageFiles = await renderPdfToJpegs(file, (pageNum, totalPages) => {
        processedPages += 1;
        onProgress?.({
          currentFile: `${file.name} (Page ${pageNum}/${totalPages})`,
          processedPages,
          totalEstimatedPages: Math.max(processedPages, files.length)
        });
      });
      result.push(...pageFiles);
    } else if (file.type.startsWith('image/')) {
      const compressed = await downscaleImageFile(file);
      processedPages += 1;
      onProgress?.({
        currentFile: file.name,
        processedPages,
        totalEstimatedPages: Math.max(processedPages, files.length)
      });
      result.push(compressed);
    }
  }

  return result;
}

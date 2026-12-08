import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Film,
  Loader2,
  Music,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { NoteAttachment } from '../types';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';

interface DocumentPreviewModalProps {
  attachment: NoteAttachment | null;
  onClose: () => void;
}

type PreviewKind =
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'csv'
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'office-external'
  | 'unsupported';

interface SheetView {
  name: string;
  rows: string[][];
}

const TEXT_EXTS = new Set([
  'txt',
  'md',
  'json',
  'log',
  'xml',
  'yaml',
  'yml',
  'ini',
  'sql',
  'py',
  'js',
  'ts',
  'tsx',
  'jsx',
  'css',
  'java',
  'cpp',
  'c',
  'h',
]);
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
const VIDEO_EXTS = new Set(['mp4', 'webm']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg']);
const OFFICE_EXTERNAL_EXTS = new Set(['doc', 'xls', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'rtf']);

function getExtension(name: string, url: string): string {
  const fromName = name.split('.').pop()?.toLowerCase() || '';
  if (name.includes('.') && fromName && fromName.length <= 12) return fromName;
  const cleanUrl = url.split('?')[0];
  const fromUrl = cleanUrl.split('.').pop()?.toLowerCase() || '';
  return cleanUrl.includes('.') && fromUrl.length <= 12 ? fromUrl : '';
}

function getPreviewKind(ext: string, mimeType?: string): PreviewKind {
  if (ext === 'pdf' || mimeType === 'application/pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'xlsx') return 'xlsx';
  if (ext === 'csv') return 'csv';
  if (TEXT_EXTS.has(ext) || mimeType?.startsWith('text/')) return 'text';
  if (IMAGE_EXTS.has(ext) || mimeType?.startsWith('image/')) return 'image';
  if (VIDEO_EXTS.has(ext) || mimeType?.startsWith('video/')) return 'video';
  if (AUDIO_EXTS.has(ext) || mimeType?.startsWith('audio/')) return 'audio';
  if (OFFICE_EXTERNAL_EXTS.has(ext)) return 'office-external';
  return 'unsupported';
}

function formatSize(size?: number): string {
  if (!size || size < 1024) return `${size || 0} Б`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`;
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
}

function parseCsvRows(text: string): string[][] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const firstNonEmpty = lines.find((l) => l.trim().length > 0) || '';
  const delimiter =
    (firstNonEmpty.match(/;/g)?.length || 0) > (firstNonEmpty.match(/,/g)?.length || 0) ? ';' : ',';

  const rows: string[][] = [];
  for (const line of lines) {
    if (!line.length && rows.length > 0) continue;
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current);
    rows.push(cells);
  }
  return rows.slice(0, 1000);
}

function formatCellValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toLocaleDateString('uk-UA');
  return String(val);
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({ attachment, onClose }) => {
  const ext = useMemo(
    () => (attachment ? getExtension(attachment.name, attachment.url) : ''),
    [attachment]
  );
  const kind = useMemo(
    () => (attachment ? getPreviewKind(ext, attachment.mimeType) : 'unsupported'),
    [attachment, ext]
  );

  const inlineUrl = useMemo(() => {
    if (!attachment) return '';
    const sep = attachment.url.includes('?') ? '&' : '?';
    return `${attachment.url}${sep}name=${encodeURIComponent(attachment.name)}`;
  }, [attachment]);

  const downloadHref = useMemo(() => {
    if (!attachment) return '';
    const sep = attachment.url.includes('?') ? '&' : '?';
    return `${attachment.url}${sep}download=1&name=${encodeURIComponent(attachment.name)}`;
  }, [attachment]);

  const canUseExternalViewer = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const host = window.location.hostname;
    return window.location.protocol === 'https:' && host !== 'localhost' && host !== '127.0.0.1';
  }, []);

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const docxContainerRef = useRef<HTMLDivElement>(null);
  const pdfContainerRef = useRef<HTMLDivElement>(null);

  useSwipeToDismiss({
    isOpen: Boolean(attachment),
    onClose,
    panelRef,
    backdropRef,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [sheets, setSheets] = useState<SheetView[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [externalProvider, setExternalProvider] = useState<'office' | 'google'>('office');
  const [externalLoading, setExternalLoading] = useState(false);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [pdfRenderedPages, setPdfRenderedPages] = useState(0);
  const [pdfZoom, setPdfZoom] = useState(1);

  // Lock body scroll & close on Escape
  useEffect(() => {
    if (!attachment) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [attachment, onClose]);

  // Reset provider & zoom when switching attachment
  useEffect(() => {
    setExternalProvider(ext === 'rtf' || ext === 'odt' || ext === 'ods' || ext === 'odp' ? 'google' : 'office');
    setPdfZoom(1);
    setPdfPageCount(0);
    setPdfRenderedPages(0);
  }, [attachment, ext]);

  // Track loading state for external Office/Google iframe viewer
  useEffect(() => {
    if (!attachment || kind !== 'office-external' || !canUseExternalViewer) {
      setExternalLoading(false);
      return;
    }
    setExternalLoading(true);
    const fallbackTimer = window.setTimeout(() => setExternalLoading(false), 6000);
    return () => window.clearTimeout(fallbackTimer);
  }, [attachment, kind, canUseExternalViewer, externalProvider]);

  // Render PDF natively onto high-DPI canvases via pdfjs-dist (fixes mobile white-screen iframe bug)
  useEffect(() => {
    if (!attachment || kind !== 'pdf') return;
    let cancelled = false;
    let destroyPdf: (() => void) | null = null;

    setError(null);
    setLoading(true);
    setPdfPageCount(0);
    setPdfRenderedPages(0);

    (async () => {
      try {
        const res = await fetch(inlineUrl, { credentials: 'include' });
        if (!res.ok) {
          throw new Error(`Не вдалося завантажити PDF (${res.status})`);
        }
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const [pdfjsLib, workerMod] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ]);
        if (cancelled) return;

        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const pdfDoc = await loadingTask.promise;
        destroyPdf = () => {
          void pdfDoc.destroy();
        };
        if (cancelled) {
          destroyPdf();
          return;
        }

        const container = pdfContainerRef.current;
        if (!container) return;
        container.innerHTML = '';

        const totalPages = pdfDoc.numPages;
        setPdfPageCount(totalPages);

        const containerWidth = Math.max(container.clientWidth - 20, 260);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const fitScale = Math.min(containerWidth / baseViewport.width, 2.2);
          const cssScale = Math.max(fitScale * pdfZoom, 0.4);
          const cssViewport = page.getViewport({ scale: cssScale });
          const renderViewport = page.getViewport({ scale: cssScale * dpr });

          const pageWrap = document.createElement('div');
          pageWrap.className =
            'mx-auto bg-white rounded-xl shadow-md border border-slate-200/80 dark:border-slate-700/80 overflow-hidden shrink-0';
          pageWrap.style.width = `${Math.floor(cssViewport.width)}px`;

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(renderViewport.width);
          canvas.height = Math.floor(renderViewport.height);
          canvas.style.width = `${Math.floor(cssViewport.width)}px`;
          canvas.style.height = `${Math.floor(cssViewport.height)}px`;
          canvas.style.display = 'block';

          pageWrap.appendChild(canvas);
          container.appendChild(pageWrap);

          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;
          }

          if (pageNum === 1 && !cancelled) {
            setLoading(false);
          }
          if (!cancelled) {
            setPdfRenderedPages(pageNum);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Не вдалося відобразити PDF у переглядачі');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      destroyPdf?.();
    };
  }, [attachment, inlineUrl, kind, pdfZoom]);

  // Load & render client-parsed documents (DOCX, XLSX, CSV, TXT)
  useEffect(() => {
    if (!attachment) return;
    if (kind === 'pdf') return;
    setError(null);
    setTextContent(null);
    setSheets([]);
    setActiveSheetIdx(0);

    if (kind !== 'docx' && kind !== 'xlsx' && kind !== 'csv' && kind !== 'text') {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        const res = await fetch(inlineUrl, { credentials: 'include' });
        if (!res.ok) {
          throw new Error(`Не вдалося завантажити документ (${res.status})`);
        }

        if (kind === 'text') {
          const raw = await res.text();
          if (cancelled) return;
          if (ext === 'json') {
            try {
              setTextContent(JSON.stringify(JSON.parse(raw), null, 2));
            } catch {
              setTextContent(raw);
            }
          } else {
            setTextContent(raw);
          }
          return;
        }

        if (kind === 'csv') {
          const raw = await res.text();
          if (cancelled) return;
          const rows = parseCsvRows(raw);
          setSheets([{ name: 'CSV', rows }]);
          return;
        }

        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        if (kind === 'xlsx') {
          const { default: readXlsxFile } = await import('read-excel-file/browser');
          const parsedSheets = await readXlsxFile(buffer);
          if (cancelled) return;
          const formatted: SheetView[] = parsedSheets.map((s) => ({
            name: s.sheet || 'Аркуш',
            rows: s.data.slice(0, 1000).map((r) => r.map(formatCellValue)),
          }));
          setSheets(formatted);
          return;
        }

        if (kind === 'docx') {
          const { renderAsync } = await import('docx-preview');
          if (cancelled || !docxContainerRef.current) return;
          docxContainerRef.current.innerHTML = '';
          const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
          await renderAsync(buffer, docxContainerRef.current, undefined, {
            inWrapper: true,
            ignoreWidth: isMobile,
            ignoreHeight: isMobile,
            breakPages: true,
            useBase64URL: true,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Не вдалося відкрити файл для перегляду');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [attachment, ext, inlineUrl, kind]);

  if (!attachment) return null;

  const absoluteUrl =
    typeof window !== 'undefined' ? new URL(inlineUrl, window.location.origin).toString() : inlineUrl;

  const externalIframeSrc =
    externalProvider === 'office'
      ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`
      : `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(absoluteUrl)}`;

  const activeSheet = sheets[activeSheetIdx] || sheets[0];

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-[130] bg-slate-950/85 sm:backdrop-blur-md flex flex-col pt-3 sm:p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className="w-full max-w-6xl mx-auto flex-1 min-h-0 rounded-t-[28px] sm:rounded-3xl bg-white dark:bg-slate-900 border-t sm:border border-slate-200/80 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden overscroll-y-contain transform-gpu will-change-transform animate-sheet-slide-up sm:animate-mac-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Handle */}
        <div
          data-drag-handle="true"
          className="sm:hidden pt-3 pb-1 px-6 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none shrink-0 bg-slate-50/80 dark:bg-slate-900"
        >
          <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 pointer-events-none" />
        </div>

        {/* Top Bar */}
        <div
          data-sheet-header="true"
          className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 shrink-0 bg-slate-50/80 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-2xl bg-brand-green/10 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
                {kind === 'xlsx' || kind === 'csv' ? (
                  <FileSpreadsheet className="w-5 h-5" />
                ) : kind === 'video' ? (
                  <Film className="w-5 h-5" />
                ) : kind === 'audio' ? (
                  <Music className="w-5 h-5" />
                ) : (
                  <FileText className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {attachment.name}
                  </h3>
                  {ext && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-[10px] font-extrabold uppercase text-slate-700 dark:text-slate-300 shrink-0">
                      {ext}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {formatSize(attachment.size)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 transition-colors shrink-0"
              title="Закрити (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {kind === 'text' && textContent !== null && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(textContent);
                  setCopiedText(true);
                  setTimeout(() => setCopiedText(false), 1800);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  copiedText
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-brand-green'
                }`}
              >
                {copiedText ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedText ? 'Скопійовано' : 'Копіювати'}</span>
              </button>
            )}

            {kind === 'office-external' && canUseExternalViewer && (
              <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setExternalProvider('office')}
                  className={`px-2.5 py-2 transition-colors ${
                    externalProvider === 'office'
                      ? 'bg-brand-green text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Office
                </button>
                <button
                  type="button"
                  onClick={() => setExternalProvider('google')}
                  className={`px-2.5 py-2 transition-colors ${
                    externalProvider === 'google'
                      ? 'bg-brand-green text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Google
                </button>
              </div>
            )}

            {(kind === 'pdf' || kind === 'image' || kind === 'video' || kind === 'audio' || kind === 'text') && (
              <a
                href={inlineUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-brand-green flex items-center gap-1.5 transition-colors"
                title="Відкрити у новій вкладці"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Нова вкладка</span>
              </a>
            )}

            <a
              href={downloadHref}
              download={attachment.name}
              className="px-3.5 py-2 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Завантажити</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:flex p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 transition-colors"
              title="Закрити (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 relative bg-slate-100 dark:bg-slate-950/70 flex flex-col overflow-hidden">
          {loading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
              <Loader2 className="w-8 h-8 animate-spin text-brand-green dark:text-emerald-400" />
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Відкриваємо документ...
              </span>
            </div>
          )}

          {error && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <p className="text-sm font-bold text-rose-600 dark:text-rose-400">{error}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href={inlineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Відкрити в браузері</span>
                </a>
                <a
                  href={downloadHref}
                  download={attachment.name}
                  className="px-4 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Завантажити файл</span>
                </a>
              </div>
            </div>
          )}

          {!error && kind === 'pdf' && (
            <div className="flex-1 min-h-0 flex flex-col">
              {pdfPageCount > 0 && (
                <div className="px-3 sm:px-5 py-2 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 flex items-center justify-between gap-2 text-xs shrink-0">
                  <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                    {pdfRenderedPages < pdfPageCount
                      ? `Завантаження сторінок: ${pdfRenderedPages} / ${pdfPageCount}`
                      : `Сторінок: ${pdfPageCount}`}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPdfZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-green"
                      title="Зменшити"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfZoom(1)}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums"
                      title="Скинути масштаб"
                    >
                      {Math.round(pdfZoom * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfZoom((z) => Math.min(2.2, +(z + 0.2).toFixed(1)))}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-green"
                      title="Збільшити"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div
                ref={pdfContainerRef}
                className="flex-1 min-h-0 overflow-auto p-2.5 sm:p-4 space-y-3 bg-slate-200/70 dark:bg-slate-950"
              />
            </div>
          )}

          {!error && kind === 'docx' && (
            <div
              ref={docxContainerRef}
              className="flex-1 min-h-0 overflow-auto p-2.5 sm:p-6 [&_.docx-wrapper]:!bg-transparent [&_.docx-wrapper]:!p-0 [&_section.docx]:!mx-auto [&_section.docx]:!shadow-xl [&_section.docx]:!rounded-lg max-sm:[&_section.docx]:!w-full max-sm:[&_section.docx]:!min-w-0 max-sm:[&_section.docx]:!p-4 max-sm:[&_table]:!max-w-full max-sm:[&_img]:!max-w-full max-sm:[&_img]:!h-auto"
            />
          )}

          {!error && (kind === 'xlsx' || kind === 'csv') && !loading && (
            <div className="flex-1 min-h-0 flex flex-col">
              {sheets.length > 1 && (
                <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5 overflow-x-auto shrink-0">
                  {sheets.map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                        activeSheetIdx === idx
                          ? 'bg-brand-green text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex-1 overflow-auto p-3 sm:p-4">
                {activeSheet && activeSheet.rows.length > 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-auto shadow-sm">
                    <table className="min-w-full border-collapse text-xs">
                      <tbody>
                        {activeSheet.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={
                              rIdx === 0
                                ? 'bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white'
                                : 'border-t border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }
                          >
                            <td className="px-2.5 py-2 text-[10px] font-mono text-slate-400 border-r border-slate-200/70 dark:border-slate-800 select-none text-right w-10">
                              {rIdx + 1}
                            </td>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3 py-2 border-r border-slate-100 dark:border-slate-800/60 text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words max-w-[280px]"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-xs text-slate-500">Таблиця порожня</div>
                )}
              </div>
            </div>
          )}

          {!error && kind === 'text' && textContent !== null && (
            <div className="flex-1 overflow-auto p-3 sm:p-5">
              <pre className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-[13px] font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed shadow-sm">
                {textContent}
              </pre>
            </div>
          )}

          {!error && kind === 'image' && (
            <div className="flex-1 flex items-center justify-center p-4 overflow-auto">
              <img
                src={inlineUrl}
                alt={attachment.name}
                className="max-h-full max-w-full rounded-2xl object-contain shadow-xl"
              />
            </div>
          )}

          {!error && kind === 'video' && (
            <div className="flex-1 flex items-center justify-center p-4">
              <video src={inlineUrl} controls className="max-h-full max-w-full rounded-2xl shadow-xl bg-black" />
            </div>
          )}

          {!error && kind === 'audio' && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4">
              <div className="w-16 h-16 rounded-3xl bg-brand-green/15 text-brand-green dark:text-emerald-400 flex items-center justify-center">
                <Music className="w-8 h-8" />
              </div>
              <audio src={inlineUrl} controls className="w-full max-w-md" />
            </div>
          )}

          {!error && kind === 'office-external' && (
            canUseExternalViewer ? (
              <div className="flex-1 min-h-0 p-2 sm:p-3 flex flex-col gap-2 relative">
                {externalLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-white/85 dark:bg-slate-900/85 backdrop-blur-sm">
                    <Loader2 className="w-8 h-8 animate-spin text-brand-green dark:text-emerald-400" />
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Завантаження онлайн-перегляду...
                    </span>
                  </div>
                )}
                <iframe
                  key={externalIframeSrc}
                  src={externalIframeSrc}
                  title={attachment.name}
                  onLoad={() => setExternalLoading(false)}
                  className="w-full flex-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white"
                />
                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  Якщо перегляд не відкрився на телефоні, перемкніть Office / Google або натисніть «Завантажити».
                </p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Перегляд {ext.toUpperCase()} через онлайн-переглядач доступний лише на публічному HTTPS-домені.
                </p>
                <a
                  href={downloadHref}
                  download={attachment.name}
                  className="px-4 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Завантажити файл</span>
                </a>
              </div>
            )
          )}

          {!error && kind === 'unsupported' && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-200/70 dark:bg-slate-800 text-slate-500 flex items-center justify-center">
                <FileText className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Попередній перегляд недоступний для цього формату
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ви можете завантажити файл і відкрити його на своєму пристрої.
                </p>
              </div>
              <a
                href={downloadHref}
                download={attachment.name}
                className="px-4 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Завантажити ({formatSize(attachment.size)})</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

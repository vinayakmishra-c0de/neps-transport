import React, { useRef } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';

interface ExcelToolbarProps {
  onDownloadSample: () => void;
  onImportFile: (file: File) => void;
  onExport?: () => void;
  exportLabel?: string;
  importLabel?: string;
}

export function ExcelToolbar({
  onDownloadSample,
  onImportFile,
  onExport,
  exportLabel = 'Export Excel',
  importLabel = 'Import Excel',
}: ExcelToolbarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-2 no-print">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onImportFile(file);
            e.target.value = '';
          }
        }}
      />
      <button
        type="button"
        onClick={onDownloadSample}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Download matching column format before importing"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-600" />
        Download Excel Template
      </button>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5 text-zinc-600" />
        {importLabel}
      </button>
      {onExport && (
        <button
          type="button"
          onClick={onExport}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
          {exportLabel}
        </button>
      )}
    </div>
  );
}

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { Student } from '../types';
import {
  downloadRosterExcelTemplate,
  parseStudentRosterFile,
  parseStudentRosterText,
} from '../utils/rosterImportExport';

interface RosterImportModalProps {
  open: boolean;
  courseName: string;
  existingStudents: Student[];
  onClose: () => void;
  onImportStudents: (newStudents: Student[]) => void;
}

export const RosterImportModal: React.FC<RosterImportModalProps> = ({
  open,
  courseName,
  existingStudents,
  onClose,
  onImportStudents,
}) => {
  const [pastedText, setPastedText] = useState('');
  const [fileStudents, setFileStudents] = useState<Student[] | null>(null);
  const [fileMeta, setFileMeta] = useState<{ name: string; skippedDuplicates: number } | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pastedPreview = useMemo(
    () => parseStudentRosterText(pastedText, existingStudents),
    [pastedText, existingStudents]
  );

  const activeStudents = fileStudents ?? pastedPreview.students;
  const skippedDuplicates = fileStudents
    ? fileMeta?.skippedDuplicates ?? 0
    : pastedPreview.skippedDuplicates;

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setLoadingFile(true);
    try {
      const parsed = await parseStudentRosterFile(file, existingStudents);
      if (parsed.students.length === 0) {
        setErrorMsg(
          'No se detectaron estudiantes nuevos en el archivo. Revisa que la primera columna contenga los nombres.'
        );
        setFileStudents(null);
        setFileMeta(null);
      } else {
        setFileStudents(parsed.students);
        setFileMeta({ name: file.name, skippedDuplicates: parsed.skippedDuplicates });
      }
    } catch {
      setErrorMsg('No se pudo leer el archivo. Prueba subiendo un .xlsx o .csv estándar.');
    } finally {
      setLoadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = () => {
    if (activeStudents.length === 0) return;
    onImportStudents(activeStudents);
    setPastedText('');
    setFileStudents(null);
    setFileMeta(null);
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Importar nómina de curso desde Excel o CSV"
      data-testid="roster-import-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111214]/45 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-[28px] bg-white p-6 shadow-[0_24px_64px_rgba(17,18,20,0.22)] space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#111214]">
              Importar nómina masiva · {courseName}
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Sube un archivo Excel (.xlsx) o CSV del colegio, o pega directamente las columnas desde tu planilla.
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar importador"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-2.5 text-[11px] text-[#166534]">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Minimización de datos (Ley 21.719):</strong> evita subir RUTs o diagnósticos médicos en la planilla masiva. Cada estudiante recibirá automáticamente un <strong>Código Personal</strong> para exportar listas públicas sin exponer nombres.
          </p>
        </div>

        {/* Option 1: Upload File + Template */}
        <div className="rounded-2xl border border-dashed border-[#D1D5DB] bg-[#FAFBFD] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
              {loadingFile ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#111214]">
                {fileMeta ? `Archivo cargado: ${fileMeta.name}` : 'Subir archivo Excel (.xlsx) o CSV'}
              </p>
              <p className="text-[11px] text-[#6B7280]">
                Columnas sugeridas: Nombre Completo · Código Interno / N° Lista · Obs. pedagógicas · Asistencia %
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv,.txt"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => void downloadRosterExcelTemplate(courseName)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F4F5F7] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Plantilla Excel
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#111214] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Elegir archivo
            </button>
          </div>
        </div>

        {/* Option 2: Paste directly from Excel / Sheets */}
        <div>
          <label htmlFor="roster-paste-area" className="block text-xs font-semibold text-[#111214]">
            O pega aquí tus filas desde Excel / Google Sheets
          </label>
          <textarea
            id="roster-paste-area"
            rows={4}
            value={pastedText}
            onChange={(e) => {
              setPastedText(e.target.value);
              if (fileStudents) {
                setFileStudents(null);
                setFileMeta(null);
              }
            }}
            placeholder={'Sofía Morales; ALU-01; Apoyo visual DUA\nMartín Soto; ALU-02; Sin observaciones'}
            className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 font-mono text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
          />
        </div>

        {errorMsg && (
          <p role="alert" className="rounded-xl bg-[#FCEEEC] px-3.5 py-2 text-xs font-medium text-[#B84A47]">
            {errorMsg}
          </p>
        )}

        {/* Live Preview */}
        {activeStudents.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#166534]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {activeStudents.length} estudiantes listos para importar
              </span>
              {skippedDuplicates > 0 && (
                <span className="text-[11px] text-[#6B7280]">
                  {skippedDuplicates} duplicado(s) omitidos
                </span>
              )}
            </div>
            <div className="max-h-40 overflow-y-auto rounded-2xl border border-[#ECEEF2] divide-y divide-[#F3F4F6] text-xs">
              {activeStudents.slice(0, 12).map((st) => (
                <div key={st.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium text-[#111214] truncate">{st.name}</span>
                    {st.publicCode && (
                      <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#166534] shrink-0">
                        {st.publicCode}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-[#6B7280] shrink-0">
                    {st.identifier}
                    {st.notes ? ` · ${st.notes.slice(0, 28)}` : ''}
                  </span>
                </div>
              ))}
              {activeStudents.length > 12 && (
                <div className="px-3 py-2 text-[11px] text-[#6B7280]">
                  …y {activeStudents.length - 12} estudiante(s) más.
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECEEF2]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl bg-[#F4F5F7] px-4 py-2 text-xs font-semibold text-[#4B5563] hover:bg-[#E8EAEE]"
          >
            Cancelar
          </button>
          <button
            type="button"
            data-testid="confirm-import-roster-btn"
            disabled={activeStudents.length === 0}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] disabled:opacity-40 whitespace-nowrap"
          >
            Importar {activeStudents.length > 0 ? `${activeStudents.length} estudiantes` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};

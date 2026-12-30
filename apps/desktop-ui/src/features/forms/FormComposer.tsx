import { useDiscardGuard } from '@/components/ConfirmDialog';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Image from '@tiptap/extension-image';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  Heading2, Heading1, List, ListOrdered, Minus, Redo, Undo, ChevronDown, Search, ImagePlus, Upload,
} from 'lucide-react';
import type { FormDto } from '@enterprise-it/shared';
import type { Employee } from '@enterprise-it/shared';
import { ImageDropZone } from './ImageDropZone';

// ─── Subject options ──────────────────────────────────────────────────────────

export const SUBJECT_OPTIONS = [
  { value: 'hardware_request', label: 'Hardware Request' },
  { value: 'software_request', label: 'Software Request' },
  { value: 'leave_request',    label: 'Leave Request'    },
  { value: 'custom',           label: 'Custom…'          },
] as const;

export type SubjectValue = typeof SUBJECT_OPTIONS[number]['value'];

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  employees: Employee[];
  editing: FormDto | null;
  isSaving: boolean;
  onSave: (data: { type: string; title: string; payload: string; employeeId: string | null }) => void;
  onCancel: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function FormComposer({ employees, editing, isSaving, onSave, onCancel }: Props) {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);

  const [subjectType, setSubjectType] = useState<SubjectValue>('hardware_request');
  const [customSubject, setCustomSubject] = useState('');
  const [showSubjectDropdown, setShowSubjectDropdown] = useState(false);

  const [attachments, setAttachments] = useState<string[]>([]);
  const [isEditorDragOver, setIsEditorDragOver] = useState(false);
  const [error, setError] = useState('');

  const imageInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [StarterKit, Underline, Image.configure({ inline: false, allowBase64: true })],
    content: '',
    editorProps: {
      attributes: {
        class: 'prose-editor min-h-[260px] outline-none text-slate-200 text-sm leading-relaxed',
      },
    },
  });

  // Populate from editing form
  const loaded = useRef(false);
  const startBody = useRef('<p></p>');
  useEffect(() => {
    // Once: a later refresh of the employee list must not overwrite what is being typed
    if (!editing || !editor || loaded.current) return;
    loaded.current = true;

    setSubjectType(editing.type as SubjectValue);

    const parsed = tryParse(editing.payload);
    if (editing.type === 'custom' && parsed.customSubject) {
      setCustomSubject(parsed.customSubject as string);
    }
    editor.commands.setContent(parsed.body as string ?? '');
    startBody.current = editor.getHTML();

    if (Array.isArray(parsed.attachments)) {
      setAttachments(parsed.attachments as string[]);
    }

  }, [editing, editor]);

  useEffect(() => {
    if (editing?.employeeId) setSelectedEmployee((chosen) => chosen ?? employees.find((e) => e.id === editing.employeeId) ?? null);
  }, [editing, employees]);

  const { requestClose, discardDialog } = useDiscardGuard(() => {
    const before = editing ? tryParse(editing.payload) : {};
    return (editor?.getHTML() ?? '<p></p>') !== startBody.current
      || attachments.length !== ((before.attachments as string[] | undefined)?.length ?? 0)
      || customSubject !== ((before.customSubject as string | undefined) ?? '')
      || (selectedEmployee?.id ?? null) !== (editing?.employeeId ?? null);
  }, onCancel);

  const filteredEmployees = employees.filter((e) =>
    !employeeSearch ||
    e.name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
    (e.email ?? '').toLowerCase().includes(employeeSearch.toLowerCase()) ||
    (e.department ?? '').toLowerCase().includes(employeeSearch.toLowerCase()),
  );

  const subjectLabel = subjectType === 'custom' && customSubject.trim()
    ? customSubject.trim()
    : SUBJECT_OPTIONS.find((o) => o.value === subjectType)?.label ?? '';

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editor) return;
    const reader = new FileReader();
    reader.onload = () => {
      editor.chain().focus().setImage({ src: reader.result as string }).run();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  // Drag-over the editor area → route dropped files to attachments
  function handleEditorDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsEditorDragOver(true);
  }

  function handleEditorDragLeave(e: React.DragEvent) {
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
      setIsEditorDragOver(false);
  }

  function handleEditorDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsEditorDragOver(false);
    // Let the ImageDropZone handle validation; we just collect files here
    // and pass them to setAttachments via fake events — instead, open the dropzone's handler
    // by updating attachments directly (since validation lives in ImageDropZone)
    // Simple approach: open the file input of ImageDropZone
    // For now, drop-on-editor opens the attachments file picker
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    // Dispatch to the ImageDropZone by simulating a drop (we manage state here)
    void handleEditorDropFiles(files);
  }

  async function handleEditorDropFiles(files: File[]) {
    const ACCEPTED = ['image/jpeg', 'image/jpg', 'image/png'];
    const MAX_MB = 5;
    const MAX_PX = 4096;
    const slots = 5 - attachments.length;
    const toAdd = files.filter((f) => ACCEPTED.includes(f.type)).slice(0, slots);
    const results: string[] = [];

    for (const file of toAdd) {
      if (file.size > MAX_MB * 1024 * 1024) continue;
      const objectUrl = URL.createObjectURL(file);
      const ok = await new Promise<boolean>((resolve) => {
        const img = new globalThis.Image();
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(img.naturalWidth <= MAX_PX && img.naturalHeight <= MAX_PX);
        };
        img.onerror = () => { URL.revokeObjectURL(objectUrl); resolve(false); };
        img.src = objectUrl;
      });
      if (!ok) continue;
      const b64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      results.push(b64);
    }

    if (results.length > 0) setAttachments((prev) => [...prev, ...results]);
  }

  function handleSave() {
    const body = editor?.getHTML() ?? '';
    const title = subjectType === 'custom' ? (customSubject.trim() || 'Custom Form') : subjectLabel;

    if (!selectedEmployee) { setError('Please select an employee in the "To" field.'); return; }
    if (!title) { setError('Subject is required.'); return; }
    if (!body || body === '<p></p>') { setError('Body cannot be empty.'); return; }
    setError('');

    const payload = JSON.stringify({
      body,
      ...(attachments.length > 0 ? { attachments } : {}),
      ...(subjectType === 'custom' ? { customSubject: customSubject.trim() } : {}),
    });

    onSave({ type: subjectType, title, payload, employeeId: selectedEmployee.id });
  }

  const ToolbarBtn = useCallback(
    ({ onClick, active, title, children }: { onClick: () => void; active?: boolean; title: string; children: React.ReactNode }) => (
      <button
        type="button"
        title={title}
        onMouseDown={(e) => { e.preventDefault(); onClick(); }}
        className={`p-1.5 rounded transition-colors text-sm ${
          active
            ? 'bg-blue-600/30 text-blue-400'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
        }`}
      >
        {children}
      </button>
    ),
    [],
  );

  return (
    <div className="flex flex-col h-full">
      {discardDialog}
      {/* Header bar */}
      <div className="flex items-center justify-between mb-5">
        <button onClick={requestClose} className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors">
          ← Back to Forms
        </button>
        <div className="flex items-center gap-2">
          {error && <span className="text-xs text-red-400">{error}</span>}
          <button onClick={requestClose} className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 border border-slate-700 rounded-lg transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-3 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : 'Save Draft'}
          </button>
        </div>
      </div>

      {/* Composer card */}
      <div className="flex flex-col flex-1 overflow-hidden border bg-surface-raised border-slate-700/50 rounded-xl">

        {/* To row */}
        <div className="relative flex items-center gap-3 px-4 py-3 border-b border-slate-700/40">
          <span className="text-xs text-slate-500 w-14 shrink-0">To</span>

          <div className="relative flex-1">
            <div
              className="flex items-center gap-2 cursor-text"
              onClick={() => { setShowEmployeeDropdown(true); setEmployeeSearch(''); }}
            >
              {selectedEmployee ? (
                <span className="text-sm text-slate-200">
                  {selectedEmployee.name}
                  {selectedEmployee.department && <span className="text-slate-500 ml-1.5 text-xs">({selectedEmployee.department})</span>}
                </span>
              ) : (
                <span className="text-sm text-slate-500">Select employee…</span>
              )}
            </div>

            {showEmployeeDropdown && (
              <div className="absolute left-0 z-50 mt-1 overflow-hidden border shadow-2xl top-full w-72 bg-slate-800 border-slate-700 rounded-xl">
                <div className="p-2 border-b border-slate-700">
                  <div className="flex items-center gap-2 px-2 py-1.5 bg-slate-900/50 rounded-lg">
                    <Search size={12} className="text-slate-500 shrink-0" />
                    <input
                      autoFocus
                      value={employeeSearch}
                      onChange={(e) => setEmployeeSearch(e.target.value)}
                      placeholder="Search employees…" aria-label="Search employees"
                      className="flex-1 text-xs bg-transparent outline-none text-slate-200 placeholder-slate-600"
                    />
                  </div>
                </div>
                <div className="py-1 overflow-y-auto max-h-48">
                  <button
                    className="w-full px-3 py-2 text-xs text-left transition-colors text-slate-500 hover:bg-slate-700/50"
                    onClick={() => { setSelectedEmployee(null); setShowEmployeeDropdown(false); }}
                  >
                    — None —
                  </button>
                  {filteredEmployees.length === 0 && (
                    <div className="px-3 py-2 text-xs text-slate-600">No employees match</div>
                  )}
                  {filteredEmployees.map((emp) => (
                    <button
                      key={emp.id}
                      className="w-full px-3 py-2 text-left transition-colors hover:bg-slate-700/50"
                      onClick={() => { setSelectedEmployee(emp); setShowEmployeeDropdown(false); setEmployeeSearch(''); }}
                    >
                      <div className="text-xs font-medium text-slate-200">{emp.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{emp.email ?? 'No email'}{emp.department && ` · ${emp.department}`}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Auto-filled email */}
          {selectedEmployee?.email && (
            <span className="font-mono text-xs text-slate-500 shrink-0">{selectedEmployee.email}</span>
          )}

          {showEmployeeDropdown && (
            <div className="fixed inset-0 z-40" onClick={() => setShowEmployeeDropdown(false)} />
          )}
        </div>

        {/* Subject row */}
        <div className="relative flex items-center gap-3 px-4 py-3 border-b border-slate-700/40">
          <span className="text-xs text-slate-500 w-14 shrink-0">Subject</span>

          <div className="relative">
            <button
              onClick={() => setShowSubjectDropdown((v) => !v)}
              className="flex items-center gap-2 text-sm transition-colors text-slate-200 hover:text-white"
            >
              {SUBJECT_OPTIONS.find((o) => o.value === subjectType)?.label}
              <ChevronDown size={13} className="text-slate-500" />
            </button>

            {showSubjectDropdown && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowSubjectDropdown(false)} />
                <div className="absolute left-0 z-50 py-1 mt-1 overflow-hidden border shadow-2xl top-full w-44 bg-slate-800 border-slate-700 rounded-xl">
                  {SUBJECT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => { setSubjectType(opt.value); setShowSubjectDropdown(false); }}
                      className={`w-full px-3 py-2 text-left text-xs transition-colors ${
                        subjectType === opt.value
                          ? 'text-blue-400 bg-blue-600/10'
                          : 'text-slate-300 hover:bg-slate-700/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {subjectType === 'custom' && (
            <input
              autoFocus
              value={customSubject}
              onChange={(e) => setCustomSubject(e.target.value)}
              placeholder="Enter custom subject…" aria-label="Custom subject"
              className="flex-1 text-sm bg-transparent text-slate-200 placeholder-slate-600 outline-none border-b border-transparent focus:border-blue-500 pb-0.5 transition-colors"
            />
          )}
        </div>

        {/* Rich text toolbar */}
        <div className="flex items-center gap-0.5 px-3 py-2 border-b border-slate-700/40 flex-wrap">
          <ToolbarBtn title="Undo" onClick={() => editor?.chain().focus().undo().run()}>
            <Undo size={14} />
          </ToolbarBtn>
          <ToolbarBtn title="Redo" onClick={() => editor?.chain().focus().redo().run()}>
            <Redo size={14} />
          </ToolbarBtn>

          <div className="w-px h-4 mx-1 bg-slate-700" />

          <ToolbarBtn title="Bold" active={editor?.isActive('bold')} onClick={() => editor?.chain().focus().toggleBold().run()}>
            <Bold size={14} />
          </ToolbarBtn>
          <ToolbarBtn title="Italic" active={editor?.isActive('italic')} onClick={() => editor?.chain().focus().toggleItalic().run()}>
            <Italic size={14} />
          </ToolbarBtn>
          <ToolbarBtn title="Underline" active={editor?.isActive('underline')} onClick={() => editor?.chain().focus().toggleUnderline().run()}>
            <UnderlineIcon size={14} />
          </ToolbarBtn>
          <ToolbarBtn title="Strikethrough" active={editor?.isActive('strike')} onClick={() => editor?.chain().focus().toggleStrike().run()}>
            <Strikethrough size={14} />
          </ToolbarBtn>

          <div className="w-px h-4 mx-1 bg-slate-700" />

          <ToolbarBtn title="Heading 1" active={editor?.isActive('heading', { level: 1 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>
            <Heading1 size={14} />
          </ToolbarBtn>
          <ToolbarBtn title="Heading 2" active={editor?.isActive('heading', { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>
            <Heading2 size={14} />
          </ToolbarBtn>

          <div className="w-px h-4 mx-1 bg-slate-700" />

          <ToolbarBtn title="Bullet list" active={editor?.isActive('bulletList')} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
            <List size={14} />
          </ToolbarBtn>
          <ToolbarBtn title="Ordered list" active={editor?.isActive('orderedList')} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>
            <ListOrdered size={14} />
          </ToolbarBtn>

          <div className="w-px h-4 mx-1 bg-slate-700" />

          <ToolbarBtn title="Divider" onClick={() => editor?.chain().focus().setHorizontalRule().run()}>
            <Minus size={14} />
          </ToolbarBtn>

          <div className="w-px h-4 mx-1 bg-slate-700" />

          <ToolbarBtn title="Insert image inline" onClick={() => imageInputRef.current?.click()}>
            <ImagePlus size={14} />
          </ToolbarBtn>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />
        </div>

        {/* Editor body with drag-over overlay */}
        <div
          className="relative flex-1 px-5 py-4 overflow-y-auto cursor-text"
          onClick={() => editor?.commands.focus()}
          onDragOver={handleEditorDragOver}
          onDragLeave={handleEditorDragLeave}
          onDrop={handleEditorDrop}
        >
          {isEditorDragOver && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded pointer-events-none bg-slate-900/85">
              <Upload size={32} className="mb-3 text-blue-400" />
              <p className="text-sm font-medium text-blue-400">Drag &amp; drop files here</p>
              <p className="mt-1 text-xs text-slate-500">JPG, PNG · max 5 MB · max 4096px</p>
            </div>
          )}
          <EditorContent editor={editor} />
        </div>

        {/* Attachment drop zone */}
        <ImageDropZone images={attachments} onChange={setAttachments} />
      </div>
    </div>
  );
}

function tryParse(s: string): Record<string, unknown> {
  try { return JSON.parse(s) as Record<string, unknown>; } catch { return {}; }
}

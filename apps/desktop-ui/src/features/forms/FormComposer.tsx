import { useState, useEffect, useCallback, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Image from '@tiptap/extension-image';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  Heading2, Heading1, List, ListOrdered, Minus, Redo, Undo,
  Search, ImagePlus, Upload, ArrowLeft,
} from 'lucide-react';
import type { FormDto } from '@enterprise-it/shared';
import type { Employee } from '@enterprise-it/shared';
import { ImageDropZone } from './ImageDropZone';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Field, FieldError } from '@/components/ui/field';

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

type FieldErrors = { to?: string; subject?: string; body?: string };

// ─── Component ────────────────────────────────────────────────────────────────

export function FormComposer({ employees, editing, isSaving, onSave, onCancel }: Props) {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);

  const [subjectType, setSubjectType] = useState<SubjectValue>('hardware_request');
  const [customSubject, setCustomSubject] = useState('');

  const [attachments, setAttachments] = useState<string[]>([]);
  const [isEditorDragOver, setIsEditorDragOver] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const imageInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [StarterKit, Underline, Image.configure({ inline: false, allowBase64: true })],
    content: '',
    editorProps: {
      attributes: {
        class: 'prose-editor min-h-[260px] outline-none text-foreground text-sm leading-relaxed',
      },
    },
  });

  useEffect(() => {
    if (!editing || !editor) return;
    setSubjectType(editing.type as SubjectValue);
    const parsed = tryParse(editing.payload);
    if (editing.type === 'custom' && parsed.customSubject) setCustomSubject(parsed.customSubject as string);
    editor.commands.setContent(parsed.body as string ?? '');
    if (Array.isArray(parsed.attachments)) setAttachments(parsed.attachments as string[]);
    if (editing.employeeId) {
      const emp = employees.find((e) => e.id === editing.employeeId);
      if (emp) setSelectedEmployee(emp);
    }
  }, [editing, editor, employees]);

  const filteredEmployees = employees.filter((e) =>
    !employeeSearch ||
    e.name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
    (e.departmentName ?? '').toLowerCase().includes(employeeSearch.toLowerCase()),
  );

  const subjectLabel = subjectType === 'custom' && customSubject.trim()
    ? customSubject.trim()
    : SUBJECT_OPTIONS.find((o) => o.value === subjectType)?.label ?? '';

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editor) return;
    const reader = new FileReader();
    reader.onload = () => { editor.chain().focus().setImage({ src: reader.result as string }).run(); };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleEditorDragOver(e: React.DragEvent) {
    e.preventDefault(); e.stopPropagation(); setIsEditorDragOver(true);
  }
  function handleEditorDragLeave(e: React.DragEvent) {
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsEditorDragOver(false);
  }
  function handleEditorDrop(e: React.DragEvent) {
    e.preventDefault(); e.stopPropagation(); setIsEditorDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) void handleEditorDropFiles(files);
  }

  async function handleEditorDropFiles(files: File[]) {
    const ACCEPTED = ['image/jpeg', 'image/jpg', 'image/png'];
    const slots = 5 - attachments.length;
    const toAdd = files.filter((f) => ACCEPTED.includes(f.type)).slice(0, slots);
    const results: string[] = [];
    for (const file of toAdd) {
      if (file.size > 5 * 1024 * 1024) continue;
      const objectUrl = URL.createObjectURL(file);
      const ok = await new Promise<boolean>((resolve) => {
        const img = new globalThis.Image();
        img.onload = () => { URL.revokeObjectURL(objectUrl); resolve(img.naturalWidth <= 4096 && img.naturalHeight <= 4096); };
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
    const title = subjectType === 'custom' ? customSubject.trim() : subjectLabel;

    const next: FieldErrors = {};
    if (!selectedEmployee)           next.to      = 'Please select an employee.';
    if (!title)                       next.subject = 'Subject is required.';
    if (!body || body === '<p></p>') next.body    = 'Body cannot be empty.';

    if (Object.keys(next).length > 0) { setErrors(next); return; }
    setErrors({});

    const payload = JSON.stringify({
      body,
      ...(attachments.length > 0 ? { attachments } : {}),
      ...(subjectType === 'custom' ? { customSubject: customSubject.trim() } : {}),
    });
    onSave({ type: subjectType, title, payload, employeeId: selectedEmployee!.id });
  }

  const ToolbarBtn = useCallback(
    ({ onClick, active, title, children }: { onClick: () => void; active?: boolean; title: string; children: React.ReactNode }) => (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title={title}
        onMouseDown={(e) => { e.preventDefault(); onClick(); }}
        className={`h-7 w-7 ${active ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'}`}
      >
        {children}
      </Button>
    ),
    [],
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div className="flex items-center justify-between mb-5">
        <Button variant="ghost" size="sm" onClick={onCancel} className="gap-1.5 text-xs text-muted-foreground">
          <ArrowLeft size={13} /> Back to Forms
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onCancel} className="text-xs">Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={isSaving} className="text-xs">
            {isSaving ? 'Saving…' : 'Save Draft'}
          </Button>
        </div>
      </div>

      {/* Composer card */}
      <div className="flex flex-col flex-1 overflow-hidden border border-border bg-card rounded-xl">

        {/* To row */}
        <div className="px-4 py-3 border-b border-border">
          <Field data-invalid={errors.to ? true : undefined}>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-14 shrink-0">To</span>
              <div className="relative flex-1">
                <div
                  role="combobox"
                  aria-invalid={!!errors.to}
                  aria-expanded={showEmployeeDropdown}
                  className="flex items-center gap-2 cursor-text"
                  onClick={() => { setShowEmployeeDropdown(true); setEmployeeSearch(''); }}
                >
                  {selectedEmployee ? (
                    <span className="text-sm text-foreground">
                      {selectedEmployee.name}
                      {selectedEmployee.departmentName && (
                        <span className="text-muted-foreground ml-1.5 text-xs">({selectedEmployee.departmentName})</span>
                      )}
                    </span>
                  ) : (
                    <span className={`text-sm ${errors.to ? 'text-destructive' : 'text-muted-foreground'}`}>
                      Select employee…
                    </span>
                  )}
                </div>

                {showEmployeeDropdown && (
                  <div className="absolute left-0 z-50 mt-1 overflow-hidden border shadow-2xl top-full w-72 bg-popover border-border rounded-xl">
                    <div className="p-2 border-b border-border">
                      <div className="flex items-center gap-2 px-2 py-1.5 bg-muted rounded-lg">
                        <Search size={12} className="text-muted-foreground shrink-0" />
                        <input
                          autoFocus
                          value={employeeSearch}
                          onChange={(e) => setEmployeeSearch(e.target.value)}
                          placeholder="Search employees…"
                          className="flex-1 text-xs bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
                        />
                      </div>
                    </div>
                    <div className="py-1 overflow-y-auto max-h-48">
                      <button
                        className="w-full px-3 py-2 text-xs text-left transition-colors text-muted-foreground hover:bg-accent"
                        onClick={() => { setSelectedEmployee(null); setShowEmployeeDropdown(false); }}
                      >
                        — None —
                      </button>
                      {filteredEmployees.length === 0 && (
                        <div className="px-3 py-2 text-xs text-muted-foreground">No employees match</div>
                      )}
                      {filteredEmployees.map((emp) => (
                        <button
                          key={emp.id}
                          className="w-full px-3 py-2 text-left transition-colors hover:bg-accent"
                          onClick={() => { setSelectedEmployee(emp); setShowEmployeeDropdown(false); setEmployeeSearch(''); }}
                        >
                          <div className="text-xs font-medium text-foreground">{emp.name}</div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {emp.phone ?? 'No phone'}{emp.departmentName && ` · ${emp.departmentName}`}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {selectedEmployee?.phone && (
                <span className="font-mono text-xs text-muted-foreground shrink-0">{selectedEmployee.phone}</span>
              )}
            </div>
            <FieldError className="mt-1 ml-[4.25rem]">{errors.to}</FieldError>
          </Field>

          {showEmployeeDropdown && (
            <div className="fixed inset-0 z-40" onClick={() => setShowEmployeeDropdown(false)} />
          )}
        </div>

        {/* Subject row */}
        <div className="px-4 py-3 border-b border-border">
          <Field data-invalid={errors.subject ? true : undefined}>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-14 shrink-0">Subject</span>
              <Select
                value={subjectType}
                onValueChange={(v) => { setSubjectType(v as SubjectValue); setErrors((prev) => ({ ...prev, subject: undefined })); }}
              >
                <SelectTrigger
                  aria-invalid={!!errors.subject}
                  className="w-44 h-7 text-sm border-none shadow-none bg-transparent focus:ring-0 px-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {subjectType === 'custom' && (
                <Input
                  autoFocus
                  aria-invalid={!!errors.subject}
                  value={customSubject}
                  onChange={(e) => { setCustomSubject(e.target.value); setErrors((prev) => ({ ...prev, subject: undefined })); }}
                  placeholder="Enter custom subject…"
                  className="flex-1 h-7 text-sm border-none shadow-none bg-transparent focus-visible:ring-0 px-0 rounded-none border-b border-border focus-visible:border-primary"
                />
              )}
            </div>
            <FieldError className="mt-1 ml-[4.25rem]">{errors.subject}</FieldError>
          </Field>
        </div>

        {/* Rich text toolbar */}
        <div className="flex items-center gap-0.5 px-3 py-2 border-b border-border flex-wrap">
          <ToolbarBtn title="Undo" onClick={() => editor?.chain().focus().undo().run()}><Undo size={14} /></ToolbarBtn>
          <ToolbarBtn title="Redo" onClick={() => editor?.chain().focus().redo().run()}><Redo size={14} /></ToolbarBtn>
          <div className="w-px h-4 mx-1 bg-border" />
          <ToolbarBtn title="Bold" active={editor?.isActive('bold')} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold size={14} /></ToolbarBtn>
          <ToolbarBtn title="Italic" active={editor?.isActive('italic')} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic size={14} /></ToolbarBtn>
          <ToolbarBtn title="Underline" active={editor?.isActive('underline')} onClick={() => editor?.chain().focus().toggleUnderline().run()}><UnderlineIcon size={14} /></ToolbarBtn>
          <ToolbarBtn title="Strikethrough" active={editor?.isActive('strike')} onClick={() => editor?.chain().focus().toggleStrike().run()}><Strikethrough size={14} /></ToolbarBtn>
          <div className="w-px h-4 mx-1 bg-border" />
          <ToolbarBtn title="Heading 1" active={editor?.isActive('heading', { level: 1 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}><Heading1 size={14} /></ToolbarBtn>
          <ToolbarBtn title="Heading 2" active={editor?.isActive('heading', { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={14} /></ToolbarBtn>
          <div className="w-px h-4 mx-1 bg-border" />
          <ToolbarBtn title="Bullet list" active={editor?.isActive('bulletList')} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List size={14} /></ToolbarBtn>
          <ToolbarBtn title="Ordered list" active={editor?.isActive('orderedList')} onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered size={14} /></ToolbarBtn>
          <div className="w-px h-4 mx-1 bg-border" />
          <ToolbarBtn title="Divider" onClick={() => editor?.chain().focus().setHorizontalRule().run()}><Minus size={14} /></ToolbarBtn>
          <div className="w-px h-4 mx-1 bg-border" />
          <ToolbarBtn title="Insert image inline" onClick={() => imageInputRef.current?.click()}><ImagePlus size={14} /></ToolbarBtn>
          <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
        </div>

        {/* Editor body */}
        <Field
          data-invalid={errors.body ? true : undefined}
          className="relative flex-1 flex-col overflow-y-auto"
        >
          <div
            className="flex-1 px-5 py-4 cursor-text"
            onClick={() => editor?.commands.focus()}
            onDragOver={handleEditorDragOver}
            onDragLeave={handleEditorDragLeave}
            onDrop={handleEditorDrop}
          >
            {isEditorDragOver && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded pointer-events-none bg-background/85">
                <Upload size={32} className="mb-3 text-primary" />
                <p className="text-sm font-medium text-primary">Drag &amp; drop files here</p>
                <p className="mt-1 text-xs text-muted-foreground">JPG, PNG · max 5 MB · max 4096px</p>
              </div>
            )}
            <EditorContent editor={editor} />
          </div>
          <FieldError className="px-5 pb-2">{errors.body}</FieldError>
        </Field>

        {/* Attachment drop zone */}
        <ImageDropZone images={attachments} onChange={setAttachments} />
      </div>
    </div>
  );
}

function tryParse(s: string): Record<string, unknown> {
  try { return JSON.parse(s) as Record<string, unknown>; } catch { return {}; }
}

'use client';

import { getAtPath, type LeafField } from '@plp/sections/schema';
import { Field, Input, Select, Switch, Textarea } from '@plp/ui';
import { parseWholeNumber } from '../content-fields';
import { useEditorStoreApi } from '../editor-context';
import { CommittedInput } from './CommittedInput';
import { CtaControl } from './CtaControl';
import { type ControlProps, sampleNote } from './field-shared';
import styles from './fields.module.css';
import { ImageControl } from './ImageControl';

function TextControl({ section, field, path }: ControlProps<Extract<LeafField, { kind: 'text' }>>) {
  const store = useEditorStoreApi();
  const raw = getAtPath(section.content, path);
  const value = typeof raw === 'string' ? raw : '';
  // A field required with a sibling (a rating's source) asks for a value once the sibling has one.
  const sibling =
    field.requiredWith === undefined
      ? undefined
      : getAtPath(section.content, [...path.split('.').slice(0, -1), field.requiredWith].join('.'));
  const required =
    field.required === true || (typeof sibling === 'string' && sibling.trim() !== '');
  const missing = required && value.trim() === '';
  const commonProps = {
    value,
    maxLength: field.maxLength,
    placeholder: field.placeholder,
    onChange: (event: { target: { value: string } }) => {
      store.getState().updateContent(section.id, path, event.target.value, { merge: true });
    },
    onBlur: () => {
      store.getState().closeHistoryStep();
    },
  };
  return (
    <div data-field-path={path}>
      <Field
        label={field.label}
        labelNote={sampleNote(section, path)}
        help={field.help}
        required={required}
        warning={missing ? 'Cần nhập trước khi xuất bản.' : undefined}
        counter={{ length: value.length, max: field.maxLength }}
      >
        {field.multiline ? <Textarea {...commonProps} rows={3} /> : <Input {...commonProps} />}
      </Field>
    </div>
  );
}

function SelectControl({
  section,
  field,
  path,
}: ControlProps<Extract<LeafField, { kind: 'select' }>>) {
  const store = useEditorStoreApi();
  const raw = getAtPath(section.content, path);
  // An optional choice that is absent means its first option (the navbar's chips, ADR-039).
  const value = typeof raw === 'string' ? raw : (field.options[0]?.value ?? '');
  return (
    <div data-field-path={path}>
      <Field label={field.label} help={field.help}>
        <Select
          value={value}
          onChange={(event) => {
            store.getState().updateContent(section.id, path, event.target.value);
          }}
        >
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

function BooleanControl({
  section,
  field,
  path,
}: ControlProps<Extract<LeafField, { kind: 'boolean' }>>) {
  const store = useEditorStoreApi();
  return (
    <div data-field-path={path} className={styles.switchRow}>
      <Switch
        label={field.label}
        description={field.help}
        checked={getAtPath(section.content, path) === true}
        onCheckedChange={(checked) => {
          store.getState().updateContent(section.id, path, checked);
        }}
      />
    </div>
  );
}

/** A calendar day from the browser's date picker; clearing it leaves the date empty. */
function DateControl({ section, field, path }: ControlProps<Extract<LeafField, { kind: 'date' }>>) {
  const store = useEditorStoreApi();
  const raw = getAtPath(section.content, path);
  const value = typeof raw === 'string' ? raw : '';
  return (
    <div data-field-path={path}>
      <Field
        label={field.label}
        help={field.help}
        required={field.required}
        warning={
          field.required === true && value === '' ? 'Cần chọn trước khi xuất bản.' : undefined
        }
      >
        <Input
          type="date"
          value={value}
          onChange={(event) => {
            // The picker only yields a full day or nothing; anything else never reaches the draft.
            const next = event.target.value;
            if (next === '' || /^\d{4}-\d{2}-\d{2}$/.test(next)) {
              store.getState().updateContent(section.id, path, next);
            }
          }}
        />
      </Field>
    </div>
  );
}

function NumberControl({
  section,
  field,
  path,
}: ControlProps<Extract<LeafField, { kind: 'number' }>>) {
  const store = useEditorStoreApi();
  const raw = getAtPath(section.content, path);
  const value = typeof raw === 'number' ? String(raw) : '';
  return (
    <div data-field-path={path}>
      <CommittedInput
        label={field.label}
        help={field.help}
        inputMode="numeric"
        placeholder={field.placeholder}
        value={value}
        warning={
          field.required === true && value === '' ? 'Cần nhập trước khi xuất bản.' : undefined
        }
        validate={(text) =>
          parseWholeNumber(text, field.min, field.max) === 'invalid'
            ? `Nhập số nguyên từ ${field.min} đến ${field.max}.`
            : null
        }
        onCommit={(text) => {
          const next = parseWholeNumber(text, field.min, field.max);
          if (next !== 'invalid') {
            store.getState().updateContent(section.id, path, next);
          }
        }}
      />
    </div>
  );
}

/** The official editor of one leaf field (text, button, image, choice, switch, date or number). */
export function LeafControl({ section, field, path }: ControlProps<LeafField>) {
  switch (field.kind) {
    case 'text':
      return <TextControl section={section} field={field} path={path} />;
    case 'cta':
      return <CtaControl section={section} field={field} path={path} />;
    case 'image':
      return <ImageControl section={section} field={field} path={path} />;
    case 'select':
      return <SelectControl section={section} field={field} path={path} />;
    case 'boolean':
      return <BooleanControl section={section} field={field} path={path} />;
    case 'date':
      return <DateControl section={section} field={field} path={path} />;
    case 'number':
      return <NumberControl section={section} field={field} path={path} />;
  }
}

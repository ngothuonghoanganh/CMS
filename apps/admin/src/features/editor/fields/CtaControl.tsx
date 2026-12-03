'use client';

import {
  type Cta,
  ctaSchema,
  type Link,
  type LinkKind,
  linkKindLabels,
  linkSchema,
  mapsLinkSchema,
  phoneSchema,
} from '@plp/contracts';
import {
  type CtaField,
  getAtPath,
  getSectionDefinition,
  isCtaUsed,
  isLinkComplete,
} from '@plp/sections/schema';
import { Field, Input, Select } from '@plp/ui';
import { useEditor, useEditorServices, useEditorStoreApi } from '../editor-context';
import { CommittedInput } from './CommittedInput';
import { type ControlProps, sampleNote } from './field-shared';
import styles from './fields.module.css';

const allLinkKinds: readonly LinkKind[] = ['none', 'section', 'page', 'url', 'phone', 'zalo'];

const EMPTY_CTA: Cta = { label: '', link: { kind: 'none' } };

function firstIssue(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.success ? null : (result.error?.issues[0]?.message ?? 'Giá trị không hợp lệ');
}

function validateUrl(url: string, rule: CtaField['urlRule']): string | null {
  const schema = rule === 'google_maps' ? mapsLinkSchema : linkSchema;
  return firstIssue(schema.safeParse({ kind: 'url', url }));
}

function validatePhone(phone: string): string | null {
  return firstIssue(phoneSchema.safeParse(phone));
}

/**
 * "Nút chính": the label ("Chữ trên nút") and where it leads ("Khi bấm, đưa tới"). A button that
 * leads to one kind of link only (the quick contact's call button) asks for that value alone.
 */
export function CtaControl({ section, field, path }: ControlProps<CtaField>) {
  const store = useEditorStoreApi();
  const { sitePages, pageId } = useEditorServices();
  const sections = useEditor((state) => state.draft.composition.sections);
  const parsed = ctaSchema.safeParse(getAtPath(section.content, path));
  const cta = parsed.success ? parsed.data : EMPTY_CTA;
  const link = cta.link;
  const otherPages = sitePages.filter((page) => page.id !== pageId);
  const targets = sections.filter((candidate) => candidate.id !== section.id);
  const labelPath = `${path}.label`;
  const linkPath = `${path}.link`;
  const linkKinds: readonly LinkKind[] = field.linkKinds ?? allLinkKinds;
  // The quick contact needs one of its buttons, either one: both labels say so while none is used.
  const buttonGroup = getSectionDefinition(section.type).oneButtonRequired ?? [];
  const noButtonInGroup =
    buttonGroup.includes(path) &&
    !buttonGroup.some((key) => {
      const other = ctaSchema.safeParse(getAtPath(section.content, key));
      return other.success && isCtaUsed(other.data);
    });

  function setLink(next: Link) {
    // A button that names itself ("Chỉ đường") gets its label with its first link.
    if (field.defaultLabel !== undefined && !isCtaUsed(cta) && isLinkComplete(next)) {
      store.getState().updateContent(section.id, path, { label: field.defaultLabel, link: next });
      return;
    }
    store.getState().updateContent(section.id, linkPath, next);
  }

  function linkOfKind(kind: LinkKind): Link | null {
    switch (kind) {
      case 'none':
        return { kind: 'none' };
      case 'section':
        return { kind: 'section', sectionId: link.kind === 'section' ? link.sectionId : '' };
      case 'page': {
        const first = otherPages[0];
        if (link.kind === 'page') {
          return link;
        }
        return first ? { kind: 'page', pageId: first.id } : null;
      }
      case 'url':
        return { kind: 'url', url: link.kind === 'url' ? link.url : '' };
      case 'phone':
      case 'zalo':
        return {
          kind,
          phone: link.kind === 'phone' || link.kind === 'zalo' ? link.phone : '',
        };
    }
  }

  const used = isCtaUsed(cta);
  const labelMissing = field.required === true && !used;
  const linkMissing = (field.required === true || used) && !isLinkComplete(link);
  const brokenSection =
    link.kind === 'section' &&
    link.sectionId !== '' &&
    !targets.some((target) => target.id === link.sectionId);

  return (
    <fieldset data-field-path={path} className={styles.group}>
      <legend className={styles.groupLegend}>{field.label}</legend>
      <div data-field-path={labelPath}>
        <Field
          label="Chữ trên nút"
          labelNote={sampleNote(section, labelPath)}
          required={field.required}
          warning={
            labelMissing
              ? 'Cần nhập trước khi xuất bản.'
              : noButtonInGroup
                ? 'Cần ít nhất một nút trước khi xuất bản.'
                : undefined
          }
          counter={{ length: cta.label.length, max: field.labelMaxLength }}
        >
          <Input
            value={cta.label}
            maxLength={field.labelMaxLength}
            onChange={(event) => {
              store
                .getState()
                .updateContent(section.id, labelPath, event.target.value, { merge: true });
            }}
            onBlur={() => {
              store.getState().closeHistoryStep();
            }}
          />
        </Field>
      </div>
      <div data-field-path={linkPath} className={styles.stack}>
        {linkKinds.length > 1 ? (
          <Field
            label="Khi bấm, đưa tới"
            warning={
              brokenSection
                ? 'Section đích đã bị xóa. Chọn section khác.'
                : linkMissing && link.kind === 'none'
                  ? 'Chọn nơi nút đưa tới trước khi xuất bản.'
                  : undefined
            }
          >
            <Select
              value={link.kind}
              onChange={(event) => {
                const kind = linkKinds.find((candidate) => candidate === event.target.value);
                const next = kind ? linkOfKind(kind) : null;
                if (next) {
                  setLink(next);
                }
              }}
            >
              {linkKinds.map((kind) => (
                <option
                  key={kind}
                  value={kind}
                  disabled={kind === 'page' && otherPages.length === 0}
                >
                  {kind === 'page' && otherPages.length === 0
                    ? `${linkKindLabels.page} (site chưa có trang khác)`
                    : linkKindLabels[kind]}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        {link.kind === 'section' ? (
          <Field
            label="Section đích"
            warning={link.sectionId === '' ? 'Chọn section mà nút sẽ cuộn tới.' : undefined}
          >
            <Select
              value={brokenSection ? '' : link.sectionId}
              onChange={(event) => {
                setLink({ kind: 'section', sectionId: event.target.value });
              }}
            >
              <option value="">Chọn section</option>
              {targets.map((target, index) => {
                const definition = getSectionDefinition(target.type);
                return (
                  <option key={target.id} value={target.id}>
                    {`${index + 1}. ${definition.label} · ${definition.summarize(target.content, target.variant)}`}
                  </option>
                );
              })}
            </Select>
          </Field>
        ) : null}
        {link.kind === 'page' ? (
          <Field label="Trang đích">
            <Select
              value={link.pageId}
              onChange={(event) => {
                const page = otherPages.find((candidate) => candidate.id === event.target.value);
                if (page) {
                  setLink({ kind: 'page', pageId: page.id });
                }
              }}
            >
              {otherPages.some((page) => page.id === link.pageId) ? null : (
                <option value={link.pageId}>Trang không còn trong site</option>
              )}
              {otherPages.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.liveRelease ? page.title : `${page.title} (chưa live)`}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        {link.kind === 'url' ? (
          <CommittedInput
            label={field.urlRule === 'google_maps' ? 'Link Google Maps' : 'Đường dẫn'}
            help={field.help}
            type="url"
            inputMode="url"
            mono
            placeholder={field.urlRule === 'google_maps' ? 'https://maps.app.goo.gl/…' : 'https://'}
            value={link.url}
            validate={(url) => validateUrl(url, field.urlRule)}
            onCommit={(url) => {
              setLink({ kind: 'url', url });
            }}
          />
        ) : null}
        {link.kind === 'phone' || link.kind === 'zalo' ? (
          <CommittedInput
            label={link.kind === 'phone' ? 'Số điện thoại' : 'Số Zalo'}
            type="tel"
            inputMode="tel"
            placeholder="0901 234 567"
            value={link.phone}
            validate={validatePhone}
            // With no kind to choose, this number is all the button needs: say when it is missing.
            warning={
              linkKinds.length === 1 && linkMissing ? 'Nhập số trước khi xuất bản.' : undefined
            }
            onCommit={(phone) => {
              setLink({ kind: link.kind, phone });
            }}
          />
        ) : null}
      </div>
    </fieldset>
  );
}

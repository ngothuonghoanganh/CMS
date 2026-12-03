import type { PublicPageData } from '@plp/contracts';
import { LeadFormView, PageView, type RenderContext } from '@plp/sections/react';
import { LeadFormSlot } from './LeadFormSlot';

/** Whether the page's lead form sends: on live pages only, never in previews (ADR-016). */
export type LeadSubmissionMode = 'live' | 'off';

/**
 * Published (or previewed) page data as the shared section components expect it. A live page's
 * form gets a new submission id with every page served: the page is never stored in a shared
 * cache (`Cache-Control: private, no-store`), so no two visitors send the same one.
 */
export function liveRenderContext(
  data: PublicPageData,
  submission: LeadSubmissionMode,
): RenderContext {
  return {
    mode: 'live',
    site: { name: data.site.name, logo: data.site.logo },
    images: data.assets,
    pagePaths: data.pageLinks,
    leadCapture: data.leadCapture,
    // Pages are drawn for every request, so an offer past its deadline ends here (ADR-038).
    now: Date.now(),
    ...(submission === 'live' && data.releaseId !== null
      ? {
          leadSubmission: {
            releaseId: data.releaseId,
            submissionId: crypto.randomUUID(),
            // The static form is drawn here, on the server; only its script loads on the page.
            render: (view) => <LeadFormSlot {...view} fallback={<LeadFormView {...view} />} />,
          },
        }
      : {}),
  };
}

/** The whole public page, drawn by @plp/sections exactly like the admin canvas. */
export function SitePage({
  data,
  submission,
}: {
  data: PublicPageData;
  submission: LeadSubmissionMode;
}) {
  return (
    <PageView
      composition={data.page.composition}
      themePresetId={data.site.themePresetId}
      ctx={liveRenderContext(data, submission)}
    />
  );
}

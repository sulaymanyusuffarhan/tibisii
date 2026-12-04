import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { logAudit } from '@/lib/audit';
import { hasPermission } from '@/lib/permissions';

const assetUrl = z.string().trim().max(1000).refine((value) => {
  if (!value) return true;
  if (value.startsWith('/')) return !value.startsWith('//') && !value.includes('\\') && !value.split('/').includes('..');
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}, 'Use an internal asset path or secure HTTPS URL.');
const slideSchema = z.object({
  imageUrl: assetUrl,
  titleSw: z.string().max(240), titleEn: z.string().max(240),
  subtitleSw: z.string().max(240), subtitleEn: z.string().max(240),
  bodySw: z.string().max(5000), bodyEn: z.string().max(5000),
  altSw: z.string().max(500), altEn: z.string().max(500),
  ctaLabelSw: z.string().max(120), ctaLabelEn: z.string().max(120),
  ctaUrl: z.string().max(500).refine((value) => !value || (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !value.split('/').includes('..')) || (() => { try { return new URL(value).protocol === 'https:'; } catch { return false; } })(), 'Use an internal path or secure HTTPS link.'),
}).strict();
const internalPath = z.string().max(500).refine((value) => !value || (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !value.split('/').includes('..')), 'Use an internal site path.');
const configSchema = z.object({
  slides: z.array(slideSchema).min(1).max(8).optional(),
  introEyebrowSw: z.string().max(120).optional(), introEyebrowEn: z.string().max(120).optional(),
  quoteSw: z.string().max(1000).optional(), quoteEn: z.string().max(1000).optional(),
}).strict();
const sectionSchema = z.object({
  key: z.enum(['hero', 'introduction', 'services', 'events', 'publications']),
  titleSw: z.string().max(240), titleEn: z.string().max(240),
  subtitleSw: z.string().max(500), subtitleEn: z.string().max(500),
  bodySw: z.string().max(5000), bodyEn: z.string().max(5000),
  ctaLabelSw: z.string().max(120), ctaLabelEn: z.string().max(120), ctaUrl: internalPath,
  imageUrl: assetUrl, imageAltSw: z.string().max(500), imageAltEn: z.string().max(500),
  isVisible: z.boolean(), config: configSchema,
}).strict();
const requestSchema = z.object({ sections: z.array(sectionSchema).length(5) }).strict().superRefine(({ sections }, context) => {
  const keys = sections.map((section) => section.key);
  if (new Set(keys).size !== 5) context.addIssue({ code: z.ZodIssueCode.custom, message: 'Include each homepage section exactly once.' });
  for (const [sectionIndex, section] of sections.entries()) {
    if (section.key !== 'hero' && section.imageUrl && !section.imageAltSw && !section.imageAltEn) context.addIssue({ code: z.ZodIssueCode.custom, path: ['sections', sectionIndex, 'imageAltSw'], message: 'Add image alt text in at least one language.' });
    if (section.key === 'hero') {
      if (!section.config.slides?.length && section.imageUrl && !section.imageAltSw && !section.imageAltEn) context.addIssue({ code: z.ZodIssueCode.custom, path: ['sections', sectionIndex, 'imageAltSw'], message: 'Add image alt text in at least one language.' });
      for (const [slideIndex, slide] of (section.config.slides || []).entries()) {
        if (!slide.imageUrl) context.addIssue({ code: z.ZodIssueCode.custom, path: ['sections', sectionIndex, 'config', 'slides', slideIndex, 'imageUrl'], message: 'Each carousel slide needs an image.' });
        if (slide.imageUrl && !slide.altSw && !slide.altEn) context.addIssue({ code: z.ZodIssueCode.custom, path: ['sections', sectionIndex, 'config', 'slides', slideIndex, 'altSw'], message: 'Add image alt text in at least one language.' });
      }
    }
  }
});

const keys = ['hero', 'introduction', 'services', 'events', 'publications'] as const;

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, 'pages.manage');
  if ('response' in auth) return auth.response;
  const db = await getDb();
  const result = await db.query(`SELECT id,section_key,section_type,title_sw,title_en,subtitle_sw,subtitle_en,body_sw,body_en,
    cta_label_sw,cta_label_en,cta_url,image_url,image_alt_sw,image_alt_en,config_json,sort_order,is_visible
    FROM homepage_sections WHERE section_key = ANY($1::text[]) ORDER BY sort_order,id`, [keys]);
  return NextResponse.json({ sections: result.rows }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, 'pages.manage');
  if ('response' in auth) return auth.response;
  if (!hasPermission(auth.user.permissions, auth.user.roleSlug, 'pages.publish')) return NextResponse.json({ error: 'Homepage updates require the Pages & Site Design publish permission because they take effect immediately.' }, { status: 403 });
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check the homepage fields and carousel slides.', issues: parsed.error.issues }, { status: 400 });

  const { sections } = parsed.data;
  const mediaPaths = new Set<string>();
  for (const section of sections) {
    if (section.key !== 'hero' && section.imageUrl.startsWith('/api/media/')) mediaPaths.add(section.imageUrl);
    if (section.key === 'hero' && !section.config.slides?.length && section.imageUrl.startsWith('/api/media/')) mediaPaths.add(section.imageUrl);
    for (const slide of section.config.slides || []) if (slide.imageUrl.startsWith('/api/media/')) mediaPaths.add(slide.imageUrl);
  }
  if (mediaPaths.size) {
    const db = await getDb();
    const assets = await db.query<{ public_url: string }>(`SELECT public_url FROM media_assets
      WHERE public_url = ANY($1::text[]) AND media_type='image' AND is_public=TRUE AND is_deleted=FALSE`, [[...mediaPaths]]);
    const approved = new Set(assets.rows.map((asset) => asset.public_url));
    const privatePath = [...mediaPaths].find((value) => !approved.has(value));
    if (privatePath) return NextResponse.json({ error: 'Homepage images must be approved public images in the media library.' }, { status: 400 });
  }

  const db = await getDb();
  try {
    await db.transaction(async (tx) => {
      for (const section of sections) {
        const config = section.config;
        const slides = config.slides;
        const firstSlide = section.key === 'hero' ? slides?.[0] : undefined;
        const titleSw = firstSlide?.titleSw ?? section.titleSw;
        const titleEn = firstSlide?.titleEn ?? section.titleEn;
        const subtitleSw = firstSlide?.subtitleSw ?? section.subtitleSw;
        const subtitleEn = firstSlide?.subtitleEn ?? section.subtitleEn;
        const bodySw = firstSlide?.bodySw ?? section.bodySw;
        const bodyEn = firstSlide?.bodyEn ?? section.bodyEn;
        const ctaLabelSw = firstSlide?.ctaLabelSw ?? section.ctaLabelSw;
        const ctaLabelEn = firstSlide?.ctaLabelEn ?? section.ctaLabelEn;
        const ctaUrl = firstSlide?.ctaUrl ?? section.ctaUrl;
        const imageUrl = firstSlide?.imageUrl ?? section.imageUrl;
        const imageAltSw = firstSlide?.altSw ?? section.imageAltSw;
        const imageAltEn = firstSlide?.altEn ?? section.imageAltEn;
        const updated = await tx.query(`UPDATE homepage_sections SET title_sw=$1,title_en=$2,subtitle_sw=$3,subtitle_en=$4,
          body_sw=$5,body_en=$6,cta_label_sw=$7,cta_label_en=$8,cta_url=$9,image_url=$10,image_alt_sw=$11,image_alt_en=$12,
          config_json=$13::jsonb,is_visible=$14,updated_by=$15,updated_at=NOW()
          WHERE id=(SELECT id FROM homepage_sections WHERE section_key=$16 ORDER BY sort_order,id LIMIT 1) RETURNING id`,
        [titleSw,titleEn,subtitleSw,subtitleEn,bodySw,bodyEn,ctaLabelSw,ctaLabelEn,ctaUrl,imageUrl,imageAltSw,imageAltEn,
          JSON.stringify(config),section.isVisible,auth.user.id,section.key]);
        if (!updated.rows.length) throw new Error(`The ${section.key} homepage section is not initialized. Run the database seed command first.`);
      }
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Homepage update failed.' }, { status: 400 });
  }
  await logAudit({ userId: auth.user.id, userEmail: auth.user.email, userRole: auth.user.roleSlug, action: 'homepage.updated', entityType: 'homepage', summary: 'Updated homepage sections and carousel configuration.' });
  return NextResponse.json({ ok: true });
}

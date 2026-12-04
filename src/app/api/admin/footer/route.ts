import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiAuth } from '@/lib/auth';
import { getSiteSettings, updateSiteSettingGroup } from '@/lib/settings';
import { hasPermission } from '@/lib/permissions';
import { logAudit } from '@/lib/audit';

const footerSchema = z.object({
  about_blurb_sw: z.string().trim().min(1).max(1200),
  about_blurb_en: z.string().trim().min(1).max(1200),
  contact_heading_sw: z.string().trim().min(1).max(120),
  contact_heading_en: z.string().trim().min(1).max(120),
  contact_pending_sw: z.string().trim().min(1).max(600),
  contact_pending_en: z.string().trim().min(1).max(600),
}).strict();

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, 'pages.manage');
  if ('response' in auth) return auth.response;
  const { footer } = await getSiteSettings();
  return NextResponse.json({ footer: {
    about_blurb_sw: footer.about_blurb_sw,
    about_blurb_en: footer.about_blurb_en,
    contact_heading_sw: footer.contact_heading_sw,
    contact_heading_en: footer.contact_heading_en,
    contact_pending_sw: footer.contact_pending_sw,
    contact_pending_en: footer.contact_pending_en,
  } }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, 'pages.manage');
  if ('response' in auth) return auth.response;
  if (!hasPermission(auth.user.permissions, auth.user.roleSlug, 'pages.publish')) {
    return NextResponse.json({ error: 'Footer changes require the Pages & Site Design publish permission because they take effect immediately.' }, { status: 403 });
  }
  const parsed = footerSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check the footer text fields.', issues: parsed.error.issues }, { status: 400 });

  const current = await getSiteSettings();
  const nextFooter = { ...current.footer, ...parsed.data };
  await updateSiteSettingGroup('footer', nextFooter, auth.user.id);
  await logAudit({
    userId: auth.user.id,
    userEmail: auth.user.email,
    userRole: auth.user.roleSlug,
    action: 'footer.updated',
    entityType: 'site_setting',
    entityId: 'footer',
    summary: 'Updated public footer copy and contact-pending text.',
  });
  return NextResponse.json({ ok: true });
}

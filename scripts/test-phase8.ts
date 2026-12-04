import assert from 'node:assert/strict';
import fs from 'node:fs';

function main(){
 const css=fs.readFileSync('src/app/globals.css','utf8');
 const widths=[480,520,600,780,900,1000,1100];for(const width of widths)assert.match(css,new RegExp(`@media\\s*\\(max-width:${width}px\\)`),`responsive rules exist for ${width}px and narrower viewports`);
 assert.match(css,/@media\s*\(prefers-reduced-motion:\s*reduce\)/,'reduced-motion preference is handled');
 assert.match(css,/focus-visible/,'keyboard focus treatment is defined');
 assert.match(css,/\.public-container\{[^}]*calc\(100%\s*-\s*64px\)/,'public layout uses a viewport-relative container');
 assert.match(css,/\.media-grid\{[^}]*grid-template-columns/,'media library has a responsive grid layout');
 assert.match(css,/\.admin-frame|\.admin-sidebar/,'administration shell styles exist');
 const publicShell=fs.readFileSync('src/components/public/PublicHeader.tsx','utf8');assert.match(publicShell,/aria-label=/,'primary navigation has an accessible label');assert.match(publicShell,/mobile-nav/,'mobile navigation is present');
 const forms=fs.readFileSync('src/components/public/FormSubmissionPanel.tsx','utf8');assert.match(forms,/<label[^>]*>[^<]*[\s\S]*?name="fullName"/,'required form fields are wrapped by labels');assert.match(forms,/name="consent"[^>]*required/,'consent is an explicit required checkbox');assert.match(forms,/role="alert"/,'form errors are announced to assistive technology');
 const media=fs.readFileSync('src/components/admin/MediaLibrary.tsx','utf8');assert.match(media,/<input type="file" name="file"/,'media upload file is included in the multipart FormData payload');
 const homepageEditor=fs.readFileSync('src/components/admin/HomepageEditor.tsx','utf8');assert.match(homepageEditor,/Add carousel slide/,'CMS homepage editor supports adding carousel slides');assert.match(homepageEditor,/Homepage editor/,'CMS homepage editor is implemented');
 const homepageApi=fs.readFileSync('src/app/api/admin/homepage/route.ts','utf8');assert.match(homepageApi,/requireApiAuth\(req, 'pages\.manage'\)/,'homepage editor API requires authorized page management');assert.match(homepageApi,/pages\.publish/,'live homepage saves require publication permission');assert.match(homepageApi,/is_public=TRUE/,'homepage image selection is limited to publicly approved media');
 const carousel=fs.readFileSync('src/components/public/HomeHeroCarousel.tsx','utf8');assert.match(carousel,/prefers-reduced-motion/,'hero carousel respects reduced-motion settings');assert.match(carousel,/aria-label/,'hero carousel controls have accessible labels');
 const footerEditor=fs.readFileSync('src/components/admin/FooterEditor.tsx','utf8');assert.match(footerEditor,/Footer editor/,'CMS footer editor is implemented');assert.match(footerEditor,/contact_pending_sw/,'footer editor exposes the localized pending-contact message');
 const footerApi=fs.readFileSync('src/app/api/admin/footer/route.ts','utf8');assert.match(footerApi,/requireApiAuth\(req, 'pages\.manage'\)/,'footer editor API requires page-management permission');assert.match(footerApi,/pages\.publish/,'live footer saves require publication permission');
 console.log('Phase 8 static regression checks passed: responsive/accessibility baseline, upload input, homepage editor and carousel, protected footer editor settings, and reduced-motion handling. These source checks complement, but do not replace, visual browser testing at real viewport sizes.');
}
try{main()}catch(error){console.error('Phase 8 responsive/security regression checks failed:',error);process.exitCode=1}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { MediaPicker } from './MediaPicker';
import { adminFetch } from '@/lib/admin-client';

type Slide = {
  imageUrl: string; titleSw: string; titleEn: string; subtitleSw: string; subtitleEn: string;
  bodySw: string; bodyEn: string; altSw: string; altEn: string;
  ctaLabelSw: string; ctaLabelEn: string; ctaUrl: string;
};
type Config = { slides?: Slide[]; introEyebrowSw?: string; introEyebrowEn?: string; quoteSw?: string; quoteEn?: string };
type Section = {
  id: string; key: 'hero'|'introduction'|'services'|'events'|'publications'; section_type: string;
  title_sw: string; title_en: string; subtitle_sw: string; subtitle_en: string; body_sw: string; body_en: string;
  cta_label_sw: string; cta_label_en: string; cta_url: string; image_url: string;
  image_alt_sw: string; image_alt_en: string; config_json: Config; sort_order: number; is_visible: boolean;
};
type User = { roleSlug: string; permissions: string[] };
const sectionKeys: Section['key'][] = ['hero','introduction','services','events','publications'];
const emptySlide: Slide = { imageUrl:'',titleSw:'',titleEn:'',subtitleSw:'',subtitleEn:'',bodySw:'',bodyEn:'',altSw:'',altEn:'',ctaLabelSw:'',ctaLabelEn:'',ctaUrl:'/about' };
const configObject = (value: unknown): Config => {
  if (typeof value === 'string') { try { return JSON.parse(value) as Config; } catch { return {}; } }
  return value && typeof value === 'object' ? value as Config : {};
};
function normalize(row: Omit<Section,'key'> & {section_key:string}): Section {
  const key = sectionKeys.find((item) => item === row.section_key) || 'hero';
  const config = configObject(row.config_json);
  const slides = Array.isArray(config.slides) && config.slides.length ? config.slides : key === 'hero' ? [{
    ...emptySlide, imageUrl:row.image_url, titleSw:row.title_sw, titleEn:row.title_en,
    subtitleSw:row.subtitle_sw, subtitleEn:row.subtitle_en, bodySw:row.body_sw, bodyEn:row.body_en,
    altSw:row.image_alt_sw, altEn:row.image_alt_en, ctaLabelSw:row.cta_label_sw, ctaLabelEn:row.cta_label_en, ctaUrl:row.cta_url,
  }] : undefined;
  return { ...row, key, config_json: { ...config, ...(slides ? { slides } : {}) } };
}
const fields: {key:keyof Slide;label:string;lang:'sw'|'en';multi?:boolean}[] = [
  {key:'titleSw',label:'Title · Kiswahili',lang:'sw'}, {key:'titleEn',label:'Title · English',lang:'en'},
  {key:'subtitleSw',label:'Kicker / subtitle · Kiswahili',lang:'sw'}, {key:'subtitleEn',label:'Kicker / subtitle · English',lang:'en'},
  {key:'bodySw',label:'Description · Kiswahili',lang:'sw',multi:true}, {key:'bodyEn',label:'Description · English',lang:'en',multi:true},
  {key:'altSw',label:'Image alt text · Kiswahili',lang:'sw'}, {key:'altEn',label:'Image alt text · English',lang:'en'},
  {key:'ctaLabelSw',label:'Button label · Kiswahili',lang:'sw'}, {key:'ctaLabelEn',label:'Button label · English',lang:'en'},
  {key:'ctaUrl',label:'Button link (internal path or HTTPS URL)',lang:'en'},
];
const titleFor = (key: Section['key']) => ({hero:'Hero carousel',introduction:'Welcome / introduction',services:'Services block',events:'Events block',publications:'Publications block'}[key]);
const allowed = (user: User|null, permission: string) => Boolean(user && (user.roleSlug === 'super_admin' || user.permissions.includes(permission)));

export function HomepageEditor() {
  const [sections,setSections]=useState<Section[]>([]); const [user,setUser]=useState<User|null>(null);
  const [loading,setLoading]=useState(true); const [saving,setSaving]=useState(false); const [error,setError]=useState(''); const [notice,setNotice]=useState('');
  const load=useCallback(async()=>{setLoading(true);setError('');try{
    const [response,sessionResponse]=await Promise.all([fetch('/api/admin/homepage',{cache:'no-store'}),fetch('/api/auth/me',{cache:'no-store'})]);
    const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not load homepage settings.');
    const normalized=(data.sections||[]).map((row:Omit<Section,'key'> & {section_key:string})=>normalize(row));
    setSections(normalized);if(sessionResponse.ok){const session=await sessionResponse.json();setUser(session.user)}
  }catch(e){setError(e instanceof Error?e.message:'Could not load homepage settings.')}finally{setLoading(false)}},[]);
  useEffect(()=>{void load()},[load]);
  function patchSection(key:Section['key'],patch:Partial<Section>){setSections((previous)=>previous.map((section)=>section.key===key?{...section,...patch}:section));}
  function patchConfig(key:Section['key'],patch:Partial<Config>){const section=sections.find((item)=>item.key===key);if(section)patchSection(key,{config_json:{...section.config_json,...patch}});}
  function patchSlide(index:number,patch:Partial<Slide>){const hero=sections.find((item)=>item.key==='hero');if(!hero)return;const slides=[...(hero.config_json.slides||[])];slides[index]={...slides[index],...patch};patchConfig('hero',{slides});}
  async function save(){setSaving(true);setError('');setNotice('');try{
    const response=await adminFetch('/api/admin/homepage',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({sections:sections.map((section)=>({
      key:section.key,titleSw:section.title_sw,titleEn:section.title_en,subtitleSw:section.subtitle_sw,subtitleEn:section.subtitle_en,
      bodySw:section.body_sw,bodyEn:section.body_en,ctaLabelSw:section.cta_label_sw,ctaLabelEn:section.cta_label_en,ctaUrl:section.cta_url,
      imageUrl:section.image_url,imageAltSw:section.image_alt_sw,imageAltEn:section.image_alt_en,isVisible:section.is_visible,config:section.config_json,
    }))})});const result=await response.json();if(!response.ok){const details=Array.isArray(result.issues)?result.issues.map((issue:{message?:string})=>issue.message).filter(Boolean).join(' '):'';throw new Error(details||result.error||'Could not save homepage.')}setNotice('Homepage changes saved. Public pages now use the updated content.');await load();
  }catch(e){setError(e instanceof Error?e.message:'Could not save homepage.')}finally{setSaving(false)}}
  function textField(label:string,value:string,onChange:(value:string)=>void,multiline=false){return <label className="field" key={label}>{label}{multiline?<textarea value={value} rows={3} onChange={(event)=>onChange(event.target.value)}/>:<input value={value} onChange={(event)=>onChange(event.target.value)}/>}</label>}
  if(loading)return <div className="admin-content"><div className="empty-state">Loading homepage settings…</div></div>;
  if(!allowed(user,'pages.manage'))return <div className="admin-content"><div className="form-alert" role="alert">Homepage editing requires the Pages & Site Design permission.</div></div>;
  const canPublish=allowed(user,'pages.publish');
  return <div className="admin-content">
    <div className="page-heading"><div><div className="eyebrow">PAGES & SITE DESIGN</div><h1>Homepage editor</h1><p>Edit the public Home page in Kiswahili and English, manage imagery, and configure the hero carousel.</p></div><button className="button secondary" onClick={()=>void load()} disabled={saving}><RefreshCw size={14}/>Refresh</button></div>
    <div className="notice"><strong>Publishing note.</strong> Saving updates the live homepage immediately. Use only approved, public images; private media items are rejected. Carousel supports up to eight slides. Changes to the welcome eyebrow and quotation are saved with the introduction block.</div>
    {!canPublish&&<div className="form-alert" role="status">You can review homepage content, but saving requires the Pages & Site Design publish permission.</div>}
    {error&&<div className="form-alert" role="alert">{error}</div>}{notice&&<div className="form-alert success" role="status">{notice}</div>}
    {!sectionKeys.every((key)=>sections.some((section)=>section.key===key))&&<div className="form-alert" role="alert">One or more homepage blocks are missing. Run the database seed command, then refresh this page.</div>}
    {sections.map((section)=> <section className="panel homepage-editor-panel" key={section.id}>
      <div className="panel-head homepage-editor-head"><div><h2>{titleFor(section.key)}</h2><p>Public content block · display order {section.sort_order+1}</p></div><label className="check-row"><input type="checkbox" checked={section.is_visible} onChange={(event)=>patchSection(section.key,{is_visible:event.target.checked})}/> Visible on homepage</label></div>
      <div className="panel-body">
        {section.key==='hero' ? <div className="homepage-slides">{(section.config_json.slides||[]).map((slide,index)=><article className="homepage-slide-card" key={`slide-${index}`}>
          <header><strong>Slide {index+1}</strong><div className="row-actions"><button type="button" className="small-action" title="Move up" disabled={index===0} onClick={()=>{const slides=[...(section.config_json.slides||[])];[slides[index-1],slides[index]]=[slides[index],slides[index-1]];patchConfig('hero',{slides})}}><ArrowUp/></button><button type="button" className="small-action" title="Move down" disabled={index===(section.config_json.slides||[]).length-1} onClick={()=>{const slides=[...(section.config_json.slides||[])];[slides[index+1],slides[index]]=[slides[index],slides[index+1]];patchConfig('hero',{slides})}}><ArrowDown/></button><button type="button" className="small-action" title="Remove slide" disabled={(section.config_json.slides||[]).length<=1} onClick={()=>patchConfig('hero',{slides:(section.config_json.slides||[]).filter((_,i)=>i!==index)})}><Trash2/></button></div></header>
          <div className="media-field-group"><label className="field">Hero image URL<input value={slide.imageUrl} onChange={(event)=>patchSlide(index,{imageUrl:event.target.value})} placeholder="Choose an approved image or enter a secure HTTPS URL"/></label><MediaPicker type="image" value={slide.imageUrl} onChange={(value)=>patchSlide(index,{imageUrl:value})} enabled={allowed(user,'media.view')} publicOnly/></div>
          <div className="form-grid">{fields.map((field)=>textField(field.label,slide[field.key]||'',(value)=>patchSlide(index,{[field.key]:value} as Partial<Slide>),field.multi))}</div>
        </article>)}
        <button type="button" className="button secondary" disabled={(section.config_json.slides||[]).length>=8} onClick={()=>patchConfig('hero',{slides:[...(section.config_json.slides||[]),{...emptySlide}]})}><Plus size={14}/>Add carousel slide</button>
        </div> : <>
          {section.key==='introduction'&&<div className="form-grid">{textField('Eyebrow · Kiswahili',section.config_json.introEyebrowSw||'KARIBU TBC',(value)=>patchConfig('introduction',{introEyebrowSw:value}))}{textField('Eyebrow · English',section.config_json.introEyebrowEn||'WELCOME TO TBC',(value)=>patchConfig('introduction',{introEyebrowEn:value}))}</div>}
          <div className="form-grid">{textField('Title · Kiswahili',section.title_sw,(value)=>patchSection(section.key,{title_sw:value}))}{textField('Title · English',section.title_en,(value)=>patchSection(section.key,{title_en:value}))}{textField('Subtitle · Kiswahili',section.subtitle_sw,(value)=>patchSection(section.key,{subtitle_sw:value}))}{textField('Subtitle · English',section.subtitle_en,(value)=>patchSection(section.key,{subtitle_en:value}))}{textField('Text · Kiswahili',section.body_sw,(value)=>patchSection(section.key,{body_sw:value}),true)}{textField('Text · English',section.body_en,(value)=>patchSection(section.key,{body_en:value}),true)}{textField('Link label · Kiswahili',section.cta_label_sw,(value)=>patchSection(section.key,{cta_label_sw:value}))}{textField('Link label · English',section.cta_label_en,(value)=>patchSection(section.key,{cta_label_en:value}))}{textField('Link URL (internal path)',section.cta_url,(value)=>patchSection(section.key,{cta_url:value}))}</div>
          <div className="media-field-group"><label className="field">Image URL<input value={section.image_url} onChange={(event)=>patchSection(section.key,{image_url:event.target.value})} placeholder="Choose an approved image or enter a secure HTTPS URL"/></label><MediaPicker type="image" value={section.image_url} onChange={(value)=>patchSection(section.key,{image_url:value})} enabled={allowed(user,'media.view')} publicOnly/></div>
          <div className="form-grid">{textField('Image alt text · Kiswahili',section.image_alt_sw,(value)=>patchSection(section.key,{image_alt_sw:value}))}{textField('Image alt text · English',section.image_alt_en,(value)=>patchSection(section.key,{image_alt_en:value}))}</div>
          {section.key==='introduction'&&<div className="form-grid">{textField('Quotation · Kiswahili',section.config_json.quoteSw||'Taarifa rasmi kuhusu taasisi, kwa uwazi na kwa manufaa ya umma.',(value)=>patchConfig('introduction',{quoteSw:value}))}{textField('Quotation · English',section.config_json.quoteEn||'Official institutional information, clearly shared in the public interest.',(value)=>patchConfig('introduction',{quoteEn:value}))}</div>}
        </>}
      </div>
    </section>)}
    <div className="form-actions homepage-save"><span>Changes take effect immediately after saving.</span><button className="button" disabled={!canPublish||saving||sections.length!==5} onClick={()=>void save()}>{saving?<RefreshCw className="spin" size={14}/>:<Save size={14}/>} {saving?'Saving…':'Save homepage'}</button></div>
  </div>;
}

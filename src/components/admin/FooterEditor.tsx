'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Save } from 'lucide-react';
import { adminFetch } from '@/lib/admin-client';

type FooterCopy={about_blurb_sw:string;about_blurb_en:string;contact_heading_sw:string;contact_heading_en:string;contact_pending_sw:string;contact_pending_en:string};
type User={roleSlug:string;permissions:string[]};
const permission=(user:User|null,key:string)=>Boolean(user&&(user.roleSlug==='super_admin'||user.permissions.includes(key)));

export function FooterEditor(){
 const [footer,setFooter]=useState<FooterCopy|null>(null);const [user,setUser]=useState<User|null>(null);
 const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const load=useCallback(async()=>{setLoading(true);setError('');try{
  const [response,sessionResponse]=await Promise.all([fetch('/api/admin/footer',{cache:'no-store'}),fetch('/api/auth/me',{cache:'no-store'})]);
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not load footer settings.');
  setFooter(data.footer);if(sessionResponse.ok){const session=await sessionResponse.json();setUser(session.user)}
 }catch(e){setError(e instanceof Error?e.message:'Could not load footer settings.')}finally{setLoading(false)}},[]);
 useEffect(()=>{void load()},[load]);
 function update<K extends keyof FooterCopy>(key:K,value:FooterCopy[K]){setFooter((current)=>current?{...current,[key]:value}:current)}
 async function save(){if(!footer)return;setSaving(true);setError('');setNotice('');try{
  const response=await adminFetch('/api/admin/footer',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(footer)});
  const result=await response.json();if(!response.ok){const details=Array.isArray(result.issues)?result.issues.map((issue:{message?:string})=>issue.message).filter(Boolean).join(' '):'';throw new Error(details||result.error||'Could not save footer copy.')}
  setNotice('Footer copy saved. Changes now appear on the public website.');await load();
 }catch(e){setError(e instanceof Error?e.message:'Could not save footer copy.')}finally{setSaving(false)}}
 function field(key:keyof FooterCopy,label:string,rows?:number){if(!footer)return null;return <label className="field">{label}{rows?<textarea rows={rows} maxLength={key.startsWith('about_')?1200:600} value={footer[key]} onChange={(event)=>update(key,event.target.value)}/>:<input maxLength={120} value={footer[key]} onChange={(event)=>update(key,event.target.value)}/>}<small>{footer[key].length}/{key.startsWith('about_')?1200:key.startsWith('contact_heading_')?120:600}</small></label>}
 if(loading)return <div className="admin-content"><div className="empty-state">Loading footer settings…</div></div>;
 if(!permission(user,'pages.manage'))return <div className="admin-content"><div className="form-alert" role="alert">Footer editing requires the Pages & Site Design permission.</div></div>;
 const canPublish=permission(user,'pages.publish');
 return <div className="admin-content">
  <div className="page-heading"><div><div className="eyebrow">PAGES & SITE DESIGN</div><h1>Footer editor</h1><p>Update the bilingual TBC footer introduction and the pending-contact message.</p></div><button className="button secondary" onClick={()=>void load()} disabled={saving}><RefreshCw size={14}/>Refresh</button></div>
  <div className="notice"><strong>Publishing note.</strong> Saving updates the live footer immediately. Contact details remain hidden until the contact record is verified; this editor changes only the message shown while verification is pending.</div>
  {!canPublish&&<div className="form-alert" role="status">You can review footer copy, but saving requires the Pages & Site Design publish permission.</div>}
  {error&&<div className="form-alert" role="alert">{error}</div>}{notice&&<div className="form-alert success" role="status">{notice}</div>}
  {footer&&<>
   <section className="panel homepage-editor-panel"><div className="panel-head"><div><h2>Footer introduction</h2><p>Shown beneath the TBC name and above the main-site link.</p></div></div><div className="panel-body"><div className="form-grid">{field('about_blurb_sw','Footer description · Kiswahili',4)}{field('about_blurb_en','Footer description · English',4)}</div></div></section>
   <section className="panel homepage-editor-panel"><div className="panel-head"><div><h2>Contact block when details are unverified</h2><p>These labels and messages show only while official contact information is pending verification.</p></div></div><div className="panel-body"><div className="form-grid">{field('contact_heading_sw','Heading · Kiswahili')}{field('contact_heading_en','Heading · English')}{field('contact_pending_sw','Pending message · Kiswahili',3)}{field('contact_pending_en','Pending message · English',3)}</div></div></section>
   <div className="form-actions homepage-save"><span>Footer edits are published immediately after saving.</span><button className="button" disabled={!canPublish||saving} onClick={()=>void save()}>{saving?<RefreshCw className="spin" size={14}/>:<Save size={14}/>} {saving?'Saving…':'Save footer'}</button></div>
  </>}
 </div>
}

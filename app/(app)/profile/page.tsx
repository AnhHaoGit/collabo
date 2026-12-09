"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { PageHeader, PageShell } from "@/components/ui";

type Profile = { bio: string; niches: string[]; socialLinks: string[]; audienceSize: number; pastCampaigns: string[]; companyName: string };
type Company = { id: string; name: string; type: "agency" | "brand"; members: { email: string; role: "admin" | "member" }[]; invitations?: { email: string; status: string }[] };
const EMPTY: Profile = { bio: "", niches: [], socialLinks: [], audienceSize: 0, pastCampaigns: [], companyName: "" };
const NICHES = ["Beauty", "Fashion", "Food", "Travel", "Lifestyle", "Gaming", "Sports", "Technology", "Parenting", "Education", "Fitness", "Finance"];
const PLATFORMS = ["Instagram", "Facebook", "TikTok", "YouTube", "X", "Twitch", "Other"];

export default function ProfilePage() {
  const { data: session } = useSession();
  const role = session?.user?.role;
  const [profile, setProfile] = useState(EMPTY);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyName, setCompanyName] = useState("");
  const [companyDescription,setCompanyDescription]=useState("");
  const [invite, setInvite] = useState("");
  const [customNiche, setCustomNiche] = useState("");
  const [platform, setPlatform] = useState("Instagram");
  const [socialUrl, setSocialUrl] = useState("");
  const [message, setMessage] = useState("");
  const [targetFields,setTargetFields]=useState<string[]>([]);
  const [projectTitle,setProjectTitle]=useState("");
  const [projectLink,setProjectLink]=useState("");
  const [projectImage,setProjectImage]=useState("");
  const [projects,setProjects]=useState<{title:string;link:string;image:string}[]>([]);

  useEffect(() => {
    fetch("/api/profile").then(r => r.json()).then(d => { if (d.user?.profile) setProfile({ ...EMPTY, ...d.user.profile }); });
    fetch("/api/companies").then(r => r.json()).then(d => setCompanies(d.companies ?? []));
  }, []);
  async function save(e: FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) });
    setMessage(res.ok ? "Profile saved." : "Could not save profile.");
  }
  async function createCompany() {
    const type = role === "agency" ? "agency" : "brand";
    const res = await fetch("/api/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: companyName, description:companyDescription, type, targetFields, projects }) });
    const data = await res.json();
    if (res.ok) { setCompanies(current => [data.company, ...current]); setCompanyName(""); setMessage(`${type} created. You are the admin.`); }
    else setMessage(data.error ?? "Could not create company.");
  }
  async function inviteMember(company: Company) {
    const res = await fetch("/api/companies", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: company.id, email: invite }) });
    const data = await res.json();
    if (res.ok) { setCompanies(current => current.map(c => c.id === company.id ? data.company : c)); setInvite(""); setMessage("Invitation added as pending."); }
    else setMessage(data.error ?? "Could not add invitation.");
  }
  async function changeRole(company: Company, email: string, newRole: "admin" | "member") {
    const res = await fetch("/api/companies", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: company.id, memberEmail: email, role: newRole }) });
    if (res.ok) setCompanies(current => current.map(c => c.id !== company.id ? c : { ...c, members: c.members.map(m => m.email === email ? { ...m, role: newRole } : m) }));
  }
  async function deleteCompany(company: Company) {
    if (!window.confirm(`Delete ${company.name}? This cannot be undone.`)) return;
    const res = await fetch("/api/companies", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: company.id }) });
    if (res.ok) { setCompanies(current => current.filter(c => c.id !== company.id)); setMessage(`${company.name} deleted.`); }
    else setMessage("Could not delete company.");
  }
  function addNiche(value: string) { const v = value.trim(); if (v && !profile.niches.includes(v)) setProfile(p => ({ ...p, niches: [...p.niches, v] })); setCustomNiche(""); }
  function addSocial() { const url = socialUrl.trim(); if (url) setProfile(p => ({ ...p, socialLinks: [...p.socialLinks, `${platform}: ${url}`] })); setSocialUrl(""); }

  return <PageShell><PageHeader eyebrow="Profile" title="Your profile" description="Edit your account details and manage company access." />
    <form className="card max-w-3xl space-y-4 p-6" onSubmit={save}>
      {role === "kol" ? <>
        <label className="field-label flex-col items-stretch">Bio<textarea className="field mt-2" value={profile.bio} onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))} /></label>
        <div><p className="field-label">Choose niches</p><div className="flex flex-wrap gap-2">{NICHES.map(n => <button key={n} type="button" className={`tag cursor-pointer ${profile.niches.includes(n) ? "border-sage bg-mist text-sage-dark" : ""}`} onClick={() => addNiche(n)}>{profile.niches.includes(n) ? "✓ " : "+ "}{n}</button>)}</div><div className="mt-3 flex gap-2"><input className="field" placeholder="Add another niche" value={customNiche} onChange={e => setCustomNiche(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addNiche(customNiche); } }} /><button type="button" className="btn btn-secondary" onClick={() => addNiche(customNiche)}>Add</button></div><p className="mt-2 text-sm">Selected: {profile.niches.join(", ") || "None"}</p></div>
        <div><p className="field-label">Social links <span className="field-optional">Add one link per platform</span></p><div className="flex flex-wrap gap-2"><select aria-label="Social platform" className="field max-w-40" value={platform} onChange={e => setPlatform(e.target.value)}>{PLATFORMS.map(x => <option key={x}>{x}</option>)}</select><input className="field min-w-48 flex-1" type="url" placeholder="Paste profile URL" value={socialUrl} onChange={e => setSocialUrl(e.target.value)} /><button type="button" className="btn btn-secondary" onClick={addSocial}>Add another link</button></div>{profile.socialLinks.map((link, i) => <p key={`${link}-${i}`} className="mt-2 flex items-center justify-between gap-3 text-sm"><span>{link}</span><button type="button" className="link" onClick={() => setProfile(p => ({ ...p, socialLinks: p.socialLinks.filter((_, n) => n !== i) }))}>Remove</button></p>)}</div>
        <label className="field-label flex-col items-stretch">Audience size<input type="number" min="0" className="field mt-2" value={profile.audienceSize} onChange={e => setProfile(p => ({ ...p, audienceSize: Number(e.target.value) }))} /></label>
        <label className="field-label flex-col items-stretch">Past campaigns, comma separated<input className="field mt-2" value={profile.pastCampaigns.join(", ")} onChange={e => setProfile(p => ({ ...p, pastCampaigns: e.target.value.split(",").map(x => x.trim()).filter(Boolean) }))} /></label>
      </> : <><label className="field-label flex-col items-stretch">Username<input className="field mt-2" readOnly value={session?.user?.username ?? ""} /></label><label className="field-label flex-col items-stretch">Company you work for<input className="field mt-2" value={profile.companyName} onChange={e => setProfile(p => ({ ...p, companyName: e.target.value }))} /></label><div><p className="field-label">Social and messaging links</p><div className="flex flex-wrap gap-2"><select aria-label="Platform" className="field max-w-48" value={platform} onChange={e=>setPlatform(e.target.value)}>{[...PLATFORMS,"WhatsApp","Telegram","Messenger","LinkedIn"].map(x=><option key={x}>{x}</option>)}</select><input className="field min-w-48 flex-1" type="url" placeholder="Paste profile or contact link" value={socialUrl} onChange={e=>setSocialUrl(e.target.value)}/><button type="button" className="btn btn-secondary" onClick={addSocial}>Add link</button></div>{profile.socialLinks.map((link,i)=><p key={`${link}-${i}`} className="mt-2 flex justify-between text-sm"><span>{link}</span><button type="button" className="link" onClick={()=>setProfile(p=>({...p,socialLinks:p.socialLinks.filter((_,j)=>j!==i)}))}>Remove</button></p>)}</div></>}
      <button className="btn btn-primary">Save profile</button>
    </form>
    {role !== "kol" && <section className={`card mt-6 w-full space-y-5 p-6 sm:p-9 ${role === "agency" ? "max-w-5xl" : "max-w-3xl"}`}><div><p className="eyebrow">Company setup</p><h2 className="mt-2 text-xl font-medium">Create {role === "agency" ? "Agency" : "Brand"}</h2><p className="mt-1 text-sm text-ink-soft">Your account will be the first company admin.</p></div><div className="grid gap-4 sm:grid-cols-2"><label className="field-label flex-col items-stretch">{role === "agency"?"Agency":"Brand"} name<input className="field mt-2" placeholder="Company name" value={companyName} onChange={e => setCompanyName(e.target.value)} /></label><label className="field-label flex-col items-stretch">Website or profile link<input className="field mt-2" placeholder="https://" /></label><label className="field-label flex-col items-stretch sm:col-span-2">Description<textarea className="field mt-2 min-h-32" placeholder="Describe your company, services, and what makes it unique" value={companyDescription} onChange={e=>setCompanyDescription(e.target.value)} /></label></div>
      {role === "agency"&&<div className="w-full space-y-3"><div><p className="field-label">Agency target fields</p><div className="flex flex-wrap gap-2">{["Sports","Games","Beauty","Tech","Fashion","Food","Lifestyle","Finance"].map(f=><button key={f} type="button" className={`tag cursor-pointer ${targetFields.includes(f)?"border-sage bg-mist text-sage-dark":""}`} onClick={()=>setTargetFields(v=>v.includes(f)?v.filter(x=>x!==f):[...v,f])}>{f}</button>)}</div></div><p className="field-label">Previous marketing projects</p><div className="grid gap-2 sm:grid-cols-3"><input className="field" placeholder="Project title" value={projectTitle} onChange={e=>setProjectTitle(e.target.value)}/><input className="field" placeholder="Project link" value={projectLink} onChange={e=>setProjectLink(e.target.value)}/><input className="field" placeholder="Image URL" value={projectImage} onChange={e=>setProjectImage(e.target.value)}/></div><button type="button" className="btn btn-secondary" onClick={()=>{if(projectTitle.trim())setProjects(v=>[{title:projectTitle.trim(),link:projectLink,image:projectImage},...v]);setProjectTitle("");setProjectLink("");setProjectImage("");}}>Add project</button>{projects.map((p,i)=><p key={i} className="text-sm">{p.title}{p.link&&` · ${p.link}`}{p.image&&" · Image added"}</p>)}</div>}
      <button className="btn btn-primary" type="button" onClick={createCompany}>Create</button>
      {companies.filter(c => c.type === role).map(c => <div key={c.id} className="border-t border-line pt-4"><div className="flex items-center justify-between"><h3 className="font-medium">{c.name}</h3>{c.members.find(m=>m.email===session?.user?.email)?.role==="admin"&&<button type="button" className="link text-danger" onClick={()=>deleteCompany(c)}>Delete {c.type=== "agency"?"Agency":"Brand"}</button>}</div><div className="mt-3 flex gap-2"><input className="field" type="email" placeholder="Invite email" value={invite} onChange={e => setInvite(e.target.value)} /><button className="btn btn-secondary" type="button" onClick={() => inviteMember(c)}>Invite</button></div>{c.members.map(m => <div key={m.email} className="mt-2 flex justify-between text-sm">{m.email} · {m.role}{m.role === "member" && <button type="button" className="link" onClick={() => changeRole(c, m.email, "admin")}>Make admin</button>}</div>)}{c.invitations?.map(i => <p key={i.email} className="mt-2 text-sm text-ink-faint">{i.email} · pending invitation</p>)}</div>)}
    </section>}{message && <p role="status" className="mt-4 text-sm">{message}</p>}</PageShell>;
}

"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { PageHeader, PageShell } from "@/components/ui";

const fields = ["Sports", "Games", "Beauty", "Tech", "Fashion", "Food & beverage", "E-commerce", "Lifestyle", "Finance", "Education"];

export function AgencyWorkspace() {
  const { data: session } = useSession();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>(["Sports", "Games"]);
  const [project, setProject] = useState({ title: "", link: "", image: "" });
  const [projects, setProjects] = useState<typeof project[]>([]);
  const [message, setMessage] = useState("");
  function toggle(field: string) {
    setSelected((current) => current.includes(field) ? current.filter((item) => item !== field) : [...current, field]);
  }
  function addProject(event: FormEvent) {
    event.preventDefault();
    if (!project.title.trim()) return;
    setProjects((items) => [project, ...items]);
    setProject({ title: "", link: "", image: "" });
  }
  return <PageShell>
    <PageHeader eyebrow="Agency workspace" title="Build your agency profile" description="Introduce your team, highlight past marketing work, and tell brands which industries you serve." />
    {!creating ? <section className="card p-8 sm:p-12"><p className="eyebrow">Your agency starts here</p><h2 className="mt-3 text-2xl font-medium text-ink">Bring your work into view</h2><p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">Create an agency profile to showcase campaigns, add target industries, and invite your colleagues to collaborate.</p><button className="btn btn-primary mt-6" onClick={() => setCreating(true)}>＋ Create Agency</button></section> : <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); setMessage("Agency profile created. Your account is the agency admin."); }}>
      <section className="card p-6 sm:p-8"><p className="eyebrow">01 · Agency details</p><h2 className="mt-2 text-lg font-medium">Set up your profile</h2><p className="mt-1 text-sm text-ink-soft">Created by {session?.user?.email ?? "your user account"}. You’ll be the first admin and can invite teammates.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="field-label flex-col items-stretch">Agency name *<input className="field mt-2 normal-case tracking-normal" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Northstar Creative" /></label><label className="field-label flex-col items-stretch">Tagline<input className="field mt-2 normal-case tracking-normal" placeholder="What makes your agency different?" /></label><label className="field-label flex-col items-stretch sm:col-span-2">About your agency<textarea className="field mt-2 min-h-24 normal-case tracking-normal" placeholder="Your services, approach, and the results you deliver" /></label><label className="field-label flex-col items-stretch">Website<input className="field mt-2 normal-case tracking-normal" type="url" placeholder="https://" /></label><label className="field-label flex-col items-stretch">Location<input className="field mt-2 normal-case tracking-normal" placeholder="City, country" /></label></div></section>
      <section className="card p-6 sm:p-8"><p className="eyebrow">02 · Target fields</p><h2 className="mt-2 text-lg font-medium">Which industries do you work in?</h2><p className="mt-1 text-sm text-ink-soft">Choose all that apply. Add a custom field later if needed.</p><div className="mt-4 flex flex-wrap gap-2">{fields.map((field) => <button key={field} type="button" onClick={() => toggle(field)} className={`tag cursor-pointer ${selected.includes(field) ? "border-sage bg-mist text-sage-dark" : ""}`}>{selected.includes(field) ? "✓ " : "+ "}{field}</button>)}</div></section>
      <section className="card p-6 sm:p-8"><p className="eyebrow">03 · Selected work</p><h2 className="mt-2 text-lg font-medium">Show your previous marketing projects</h2><p className="mt-1 text-sm text-ink-soft">Add a case study link and an optional image. You can add more projects after creating the profile.</p><div className="mt-4 grid gap-3 sm:grid-cols-3"><input className="field" aria-label="Project title" placeholder="Project or campaign name" value={project.title} onChange={(e) => setProject({ ...project, title: e.target.value })} /><input className="field" aria-label="Project link" type="url" placeholder="Case study link (optional)" value={project.link} onChange={(e) => setProject({ ...project, link: e.target.value })} /><input className="field" aria-label="Project image URL" type="url" placeholder="Image URL (optional)" value={project.image} onChange={(e) => setProject({ ...project, image: e.target.value })} /></div><button type="button" className="btn btn-secondary mt-3" onClick={addProject}>＋ Add project</button>{projects.map((item, i) => <p key={`${item.title}-${i}`} className="mt-3 rounded-xl bg-cream p-3 text-sm">{item.title}{item.link && <> · <a className="link" href={item.link} target="_blank" rel="noreferrer">View project</a></>}{item.image && <> · Image attached</>}</p>)}</section>
      <section className="card flex flex-wrap items-center justify-between gap-4 p-6"><div><h2 className="font-medium">Team access</h2><p className="mt-1 text-sm text-ink-soft">You’ll be an admin. Invite members and promote trusted teammates to admin after setup.</p></div><button className="btn btn-primary" type="submit">Create Agency</button></section>
      {message && <p role="status" className="alert bg-mist text-sage-dark">{message}</p>}
    </form>}
  </PageShell>;
}

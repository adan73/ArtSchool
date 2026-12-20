import { useTranslation } from "../../language";
import defaultImage from "../../assets/painting.jpg";
import { useState, type FormEvent } from "react";
import type useHomeLogic from "./HomeLogic";
import { slideImage, type Settings, type Slide } from "./HomeSettings";
import "./HomeHostPage.css";

type Props = {
  settings: Settings;
  onSave: (settings: Settings) => void;
  catalog: ReturnType<typeof useHomeLogic>["catalog"];
  errors: string[];
};

const sections = {
  banner: "Announcement", slider: "Slideshow", classes: "Classes introduction",
  painting: "Classes image", artists: "Artists", news: "News", event: "Events", shop: "Shop",
};
const destinations = ["/classes", "/students", "/artists", "/news", "/events", "/shop", "/signup", "/login", "/"];
const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter(value => value !== item) : [...list, item];

export default function HomeHostPage({ settings, onSave, catalog, errors }: Props) {
  const t = useTranslation();
  const [draft, setDraft] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const { slides } = draft;
  const chosen = catalog.paintings.find(a => a.id === draft.painting);
  const singles = {
    news: catalog.news,
    event: catalog.events,
  };
  const groups = {
    artists: catalog.artists.map(a => ({ id: a.id, name: a.fullName })),
    products: catalog.products,
  };

  function change(patch: Partial<Settings>) {
    setNotice("");
    setDraft(old => ({ ...old, ...patch }));
  }

  function update(index: number, patch: Partial<Slide>) {
    change({ slides: slides.map((s, i) => i === index ? { ...s, ...patch } : s) });
  }

  function move(index: number, offset: number) {
    const copy = [...slides];
    copy.splice(index + offset, 0, ...copy.splice(index, 1));
    change({ slides: copy });
  }

  function upload(index: number | "classes", file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 5242880) {
      setNotice("Choose a JPEG or PNG up to 5 MB.");
      return;
    }
    const reader = new FileReader();
    setBusy(true);
    reader.onload = () => {
      const image = String(reader.result);
      if (index === "classes") change({ classImage: image, painting: null });
      else update(index, { image });
    };
    reader.onerror = () => setNotice("Could not read this image.");
    reader.onloadend = () => setBusy(false);
    reader.readAsDataURL(file);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("Saving.");
    try {
      const response = await fetch("/api/home", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (response.status === 403) {
        setNotice("Sign in as a host to save changes.");
        return;
      }
      if (!response.ok) throw new Error();
      const saved: Settings = await response.json();
      onSave(saved);
      setDraft(saved);
      setNotice("Homepage saved. Switch to Visitor View to see it.");
    } catch {
      setNotice("Save failed. Check your images and connection, then try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form data-unsaved={draft !== settings} className="home-editor" onSubmit={save}>
      <h1>{t("Edit homepage")}</h1>
      <p>{t("Save before switching views. Unsaved edits will be discarded.")}</p>
      {errors.length > 0 && <p role="alert">{t("Could not load")} {errors.join(", ")}{t(". Refresh to retry.")}</p>}
      <fieldset disabled={busy}>
        <section>
          <h2>{t("Visible sections")}</h2>
          <div className="he-options">
            {Object.entries(sections).map(([key, label]) =>
              <label key={key}><input type="checkbox" checked={!draft.hidden.includes(key)}
                onChange={() => change({ hidden: toggle(draft.hidden, key) })} /> {t(label)}</label>
            )}
          </div>
          <label>{t("Announcement (leave blank to hide)")}
            <input value={draft.announcement} maxLength={220}
              onChange={e => change({ announcement: e.target.value })} />
          </label>
        </section>
        <section>
          <h2>{t("Slideshow")}</h2>
          {slides.map((slide, index) => (
            <article key={index}>
              <div>
                <img src={slideImage(slide.image)} alt={t("Slide ") + (index + 1)} />
                <label>{t("Replace image - JPEG or PNG up to 5 MB")}
                  <input type="file" accept="image/jpeg,image/png" onChange={e => {
                    upload(index, e.target.files?.[0]);
                    e.target.value = "";
                  }} />
                </label>
              </div>
              <div>
                <label>{t("Title")}<input required value={slide.title} onChange={e => update(index, { title: e.target.value })} /></label>
                <label>{t("Description")}<textarea value={slide.description} onChange={e => update(index, { description: e.target.value })} /></label>
                <label>{t("Button text")}<input required value={slide.buttonText} onChange={e => update(index, { buttonText: e.target.value })} /></label>
                <label>{t("Destination")}<select value={slide.link} onChange={e => update(index, { link: e.target.value })}>
                  {destinations.map(path => <option key={path}>{path}</option>)}
                </select></label>
                <div className="he-options">
                  <button type="button" disabled={!index} onClick={() => move(index, -1)}>{t("Move up")}</button>
                  <button type="button" disabled={index === slides.length - 1} onClick={() => move(index, 1)}>{t("Move down")}</button>
                  <button type="button" onClick={() => change({ slides: slides.filter((_, i) => i !== index) })}>{t("Remove")}</button>
                </div>
              </div>
            </article>
          ))}
          <button type="button" disabled={slides.length >= 10} onClick={() => change({
            slides: [...slides, { image: "workshop", title: "", description: "", buttonText: "Learn more", link: "/classes" }],
          })}>{t("+ Add slide (")}{slides.length}/10)</button>
        </section>
        <section>
          <h2>{t("Classes introduction")}</h2>
          <label>{t("Heading")}<input required value={draft.heading} onChange={e => change({ heading: e.target.value })} /></label>
          <label>{t("Description")}<textarea required rows={4} value={draft.description} onChange={e => change({ description: e.target.value })} /></label>
          <label>{t("Classes button")}<input required value={draft.explore} onChange={e => change({ explore: e.target.value })} /></label>
          <label>{t("Sign-up button")}<input required value={draft.signup} onChange={e => change({ signup: e.target.value })} /></label>
        </section>
        <section>
          <h2>{t("Classes image")}</h2>
          <p>{t("This picture stays beside the classes introduction until you change it.")}</p>
          <article>
            <img src={draft.classImage || chosen?.artImage || defaultImage} alt={t("Classes image preview")} />
            <div>
              <label>{t("Upload a photo (JPEG or PNG up to 5 MB)")}
                <input type="file" accept="image/jpeg,image/png" onChange={e => {
                  upload("classes", e.target.files?.[0]);
                  e.target.value = "";
                }} />
              </label>
              <label>{t("Or choose an existing picture")}
                <select value={draft.classImage ? "custom" : draft.painting ?? ""}
                  onChange={e => change({ painting: Number(e.target.value) || null, classImage: null })}>
                  {draft.classImage && <option value="custom" disabled>{t("Uploaded photo")}</option>}
                  <option value="">{t("Default classes image")}</option>
                  {draft.painting && !chosen && <option value={draft.painting}>{t("Unavailable artwork")}</option>}
                  {catalog.paintings.map(a => <option key={a.id} value={a.id}>{a.artName} - {a.artistName}</option>)}
                </select>
              </label>
              {draft.hidden.includes("painting") && <p>{t("Enable Classes image under Visible sections to show it.")}</p>}
            </div>
          </article>
        </section>
        <section>
          <h2>{t("Featured content")}</h2>
          <p>{t("Choose a specific item to keep it featured. Automatic uses the latest upload.")}</p>
          {(["news", "event"] as const).map(key =>
            <label key={key}>{t(sections[key])}
              <select value={draft[key] ?? ""} onChange={e => change({ [key]: Number(e.target.value) || null })}>
                <option value="">{t("Automatic")}</option>
                {draft[key] && !singles[key].some(item => item.id === draft[key]) &&
                  <option value={draft[key]!}>{t("Unavailable - automatic fallback")}</option>}
                {singles[key].map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
          )}
          {(["artists", "products"] as const).map(key => (
            <div key={key}>
              <h3>{key === "artists" ? t("Artists") : t("Shop products")}</h3>
              <p>{key === "artists" ? t("Leave empty to show all artists.") : t("Choose up to four or leave empty for the latest four.")}</p>
              <div className="he-options">
                {groups[key].map(item => (
                  <label key={item.id}><input type="checkbox" checked={draft[key].includes(item.id)}
                    disabled={key === "products" && draft.products.length >= 4 && !draft.products.includes(item.id)}
                    onChange={() => change({ [key]: toggle(draft[key], item.id) })} /> {item.name}</label>
                ))}
                {draft[key].length > 0 && <button type="button" onClick={() => change({ [key]: [] })}>{t("Use automatic")}</button>}
              </div>
            </div>
          ))}
        </section>
      </fieldset>
      <div className="he-actions">
        <span role="status">{t(notice || (draft !== settings ? "Unsaved changes" : ""))}</span>
        <button type="button" disabled={busy} onClick={() => { setDraft(settings); setNotice(""); }}>{t("Discard edits")}</button>
        <button type="submit" disabled={busy}>{t("Save homepage")}</button>
      </div>
    </form>
  );
}
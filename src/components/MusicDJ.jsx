import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../lib/supabase";

const SPEAKER_URL = "https://jikolabibijjj.com/muziki";
const ytId = (u) => {
  const s = String(u || "").trim();
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : "";
};
// One box for everything: YouTube song, YouTube playlist, Spotify playlist/album/song.
const parseLink = (u) => {
  const s = String(u || "").trim();
  const sp = s.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|track|show|artist)\/([A-Za-z0-9]{10,30})/i);
  if (sp) return { kind: "spotify", id: "spotify:" + sp[1].toLowerCase() + ":" + sp[2], url: "https://open.spotify.com/" + sp[1].toLowerCase() + "/" + sp[2], label: "Spotify" };
  const pl = s.match(/[?&]list=([A-Za-z0-9_-]{10,60})/);
  if (pl && !/^RD/.test(pl[1])) return { kind: "ytlist", id: pl[1], url: "https://www.youtube.com/playlist?list=" + pl[1], label: "YouTube playlist" };
  const v = ytId(s);
  if (v) return { kind: "youtube", id: v, url: "https://www.youtube.com/watch?v=" + v, label: "YouTube" };
  return null;
};
const cleanName = (n) => n.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim().slice(0, 120) || "Wimbo";

// Msimamizi → Muziki: the owner is the DJ. The speaker page (/muziki) plays whatever is chosen here.
export default function MusicDJ({ t }) {
  const [tracks, setTracks] = useState([]);
  const [st, setSt] = useState(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [vol, setVol] = useState(70);
  const [link, setLink] = useState("");
  const [ytTitle, setYtTitle] = useState("");
  const [ups, setUps] = useState([]);     // {name, state}
  const [now, setNow] = useState(Date.now());
  const volT = useRef(null);
  const fileRef = useRef(null);

  const flash = (ok, msg) => { setNote({ ok, msg }); setTimeout(() => setNote(null), 4500); };

  const load = useCallback(async () => {
    if (!supabase) { setErr("Hakuna muunganisho / not connected"); return; }
    const [a, b] = await Promise.all([
      supabase.from("music_tracks").select("*").order("sort").order("added_at"),
      supabase.from("music_state").select("*").eq("id", "main").maybeSingle(),
    ]);
    if (a.error || b.error) { setErr(String((a.error || b.error).message || "error")); return; }
    setErr(""); setTracks(a.data || []);
    if (b.data) { setSt(b.data); }
    setNow(Date.now());
  }, []);

  useEffect(() => { load(); const i = setInterval(load, 4000); return () => clearInterval(i); }, [load]);
  useEffect(() => { if (st && typeof st.volume === "number") setVol(st.volume); }, [st && st.volume]); // eslint-disable-line

  async function patch(p) {
    const { error } = await supabase.from("music_state").update({ ...p, updated_at: new Date().toISOString() }).eq("id", "main");
    if (error) { flash(false, "✗ " + error.message); return false; }
    setSt((s) => ({ ...(s || {}), ...p })); return true;
  }
  async function playNow(id) {
    setBusy(true);
    await patch({ current_id: id, playing: true, seq: ((st && st.seq) || 0) + 1 });
    setBusy(false);
  }
  async function toggle() {
    if (!st) return;
    if (!st.current_id) {
      if (!tracks.length) { flash(false, "Ongeza wimbo kwanza / Add a song first"); return; }
      const first = tracks[Math.floor(Math.random() * tracks.length)].id;
      return playNow(first);
    }
    setBusy(true); await patch({ playing: !st.playing }); setBusy(false);
  }
  async function next() {
    setBusy(true);
    if (curTr && curTr.kind === "ytlist" && st.playing) { await patch({ skip: ((st && st.skip) || 0) + 1 }); setBusy(false); return; }
    const { error } = await supabase.rpc("music_next", { p_from: null });
    if (error) flash(false, "✗ " + error.message);
    await load(); setBusy(false);
  }
  function setVolume(v) {
    setVol(v);
    clearTimeout(volT.current);
    volT.current = setTimeout(() => patch({ volume: v }), 350);
  }
  async function addYoutube() {
    const pl = parseLink(link);
    if (!pl) { flash(false, "Kiungo si sahihi — tumia YouTube au Spotify / not a valid YouTube or Spotify link"); return; }
    setBusy(true);
    let title = ytTitle.trim();
    if (!title) {
      try {
        const o = pl.kind === "spotify" ? "https://open.spotify.com/oembed?url=" : "https://www.youtube.com/oembed?format=json&url=";
        const r = await fetch(o + encodeURIComponent(pl.url));
        if (r.ok) title = (await r.json()).title || "";
      } catch { /* offline: use fallback */ }
    }
    const fallback = pl.kind === "spotify" ? "Spotify" : pl.kind === "ytlist" ? "Playlist ya YouTube" : "Wimbo wa YouTube";
    const { error } = await supabase.from("music_tracks").insert({ title: (title || fallback).slice(0, 140), kind: pl.kind, url: pl.url, yt_id: pl.id, sort: tracks.length + 1 });
    setBusy(false);
    if (error) { flash(false, "✗ " + error.message + (/kind_check/.test(error.message) ? " — endesha SQL ya Muziki 2 / run Music 2 SQL" : "")); return; }
    setLink(""); setYtTitle(""); flash(true, "✓ Imeongezwa / Added: " + pl.label); load();
  }
  async function upload(files) {
    const list = Array.from(files || []);
    if (!list.length) return;
    setBusy(true);
    let okN = 0;
    for (const f of list) {
      const row = { name: f.name, state: "…" };
      setUps((u) => [...u.filter((x) => x.name !== f.name), row]);
      try {
        if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(f.name)) throw new Error("si wimbo / not audio");
        if (f.size > 40 * 1024 * 1024) throw new Error("kubwa mno (>40MB) / too big");
        const ext = (f.name.match(/\.([A-Za-z0-9]{2,5})$/) || [, "mp3"])[1].toLowerCase();
        const path = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
        const up = await supabase.storage.from("music").upload(path, f, { contentType: f.type || "audio/mpeg", upsert: false });
        if (up.error) throw up.error;
        const url = supabase.storage.from("music").getPublicUrl(path).data.publicUrl;
        const ins = await supabase.from("music_tracks").insert({ title: cleanName(f.name), kind: "file", url, path, sort: tracks.length + okN + 1 });
        if (ins.error) { await supabase.storage.from("music").remove([path]); throw ins.error; }
        okN++;
        setUps((u) => u.map((x) => x.name === f.name ? { ...x, state: "✓" } : x));
      } catch (e) {
        setUps((u) => u.map((x) => x.name === f.name ? { ...x, state: "✗ " + String((e && e.message) || e) } : x));
      }
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (okN) flash(true, "✓ Nyimbo " + okN + " zimeongezwa / songs added");
    load();
    setTimeout(() => setUps((u) => u.filter((x) => x.state !== "✓")), 4000);
  }
  async function remove(tr) {
    if (!window.confirm("Futa / Delete: " + tr.title + "?")) return;
    setBusy(true);
    if (st && st.current_id === tr.id) await patch({ current_id: null, playing: false, seq: (st.seq || 0) + 1 });
    if (tr.path) await supabase.storage.from("music").remove([tr.path]);
    const { error } = await supabase.from("music_tracks").delete().eq("id", tr.id);
    setBusy(false);
    if (error) flash(false, "✗ " + error.message); else load();
  }

  const online = st && st.player_seen && now - new Date(st.player_seen).getTime() < 15000;
  const curTr = st && tracks.find((x) => x.id === st.current_id);
  const card = { background: t.cardBg, border: t.cardBorder, borderRadius: 16, padding: "14px", marginBottom: 12, boxShadow: t.cardShadow };
  const h = { fontFamily: "sans-serif", fontSize: 11, fontWeight: 800, letterSpacing: 1.2, color: t.gold, margin: "0 0 10px" };
  const big = (bg, fg) => ({ flex: 1, minHeight: 56, borderRadius: 14, border: "none", background: bg, color: fg, fontFamily: "sans-serif", fontSize: 17, fontWeight: 900, cursor: "pointer" });
  const inp = { width: "100%", minHeight: 44, borderRadius: 10, border: "1px solid " + t.border, background: t.inputBg, color: t.inputColor, padding: "0 12px", fontSize: 15, fontFamily: "sans-serif", boxSizing: "border-box" };
  const sm = { fontFamily: "sans-serif", fontSize: 12, color: t.dim2, lineHeight: 1.5, margin: "6px 0 0" };

  if (err) return (
    <div style={{ padding: 14 }}><div style={card}>
      <p style={h}>🎶 MUZIKI / MUSIC</p>
      <p style={{ ...sm, color: t.rd, fontWeight: 700 }}>✗ {err}</p>
      <p style={sm}>Endesha SQL ya Muziki kwenye Supabase mara moja. / Run the Music SQL once in Supabase.</p>
      <button onClick={load} style={{ ...big(t.gold2, "#1a1200"), flex: "none", padding: "0 20px", marginTop: 10 }}>↻ Jaribu tena / Retry</button>
    </div></div>
  );

  return (
    <div style={{ padding: "12px 12px 90px" }}>
      {note && <div role="status" style={{ position: "fixed", top: 58, left: 12, right: 12, maxWidth: 520, margin: "0 auto", zIndex: 300, padding: "10px 14px", borderRadius: 12, background: note.ok ? "#0F766E" : "#B42318", color: "#fff", fontFamily: "sans-serif", fontSize: 13, fontWeight: 700 }}>{note.msg}</div>}

      <div style={card}>
        <p style={h}>🎧 DJ — SPIKA YA MGAHAWANI / RESTAURANT SPEAKER</p>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, fontFamily: "sans-serif", fontSize: 13, fontWeight: 700, color: online ? t.gr : t.rd }}>
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: online ? t.gr : t.rd }} />
          {online ? "Spika iko hewani / Speaker is online" : "Spika haijafunguliwa / Speaker page is not open"}
        </div>
        <div style={{ fontFamily: "Georgia,serif", fontSize: 20, fontWeight: 800, color: t.text, minHeight: 28, wordBreak: "break-word" }}>
          {curTr ? (st.playing ? "▶ " : "⏸ ") + curTr.title : "Hakuna wimbo / Nothing selected"}
        </div>
        <div style={{ display: "flex", gap: 8, margin: "12px 0" }}>
          <button disabled={busy || !st} onClick={toggle} style={big(t.gold2, "#1a1200")} aria-label={st && st.playing ? "Simamisha / Pause" : "Cheza / Play"}>{st && st.playing ? "⏸ Simamisha" : "▶ Cheza"}</button>
          <button disabled={busy || !st || !tracks.length} onClick={next} style={big(t.bg3, t.text)} aria-label="Wimbo unaofuata / Next song">⏭ Ifuatayo</button>
        </div>
        <label style={{ display: "block", fontFamily: "sans-serif", fontSize: 12, fontWeight: 800, color: t.dim, marginBottom: 4 }} htmlFor="mz-vol">🔊 Sauti / Volume: {vol}%</label>
        <input id="mz-vol" type="range" min="0" max="100" step="5" value={vol} onChange={(e) => setVolume(Number(e.target.value))} style={{ width: "100%", height: 36 }} />
        <button onClick={() => patch({ shuffle: !(st && st.shuffle) })} aria-pressed={!!(st && st.shuffle)} style={{ marginTop: 8, minHeight: 44, borderRadius: 22, border: "1px solid " + t.border, background: st && st.shuffle ? t.gold2 : t.bg3, color: st && st.shuffle ? "#1a1200" : t.text, fontFamily: "sans-serif", fontWeight: 800, fontSize: 13, padding: "0 16px", cursor: "pointer" }}>
          🔀 Changanya / Shuffle: {st && st.shuffle ? "WASHA / ON" : "ZIMA / OFF"}
        </button>
        <button onClick={() => patch({ public_on: !(st && st.public_on) })} aria-pressed={!!(st && st.public_on)} style={{ marginTop: 8, marginLeft: 8, minHeight: 44, borderRadius: 22, border: "1px solid " + t.border, background: st && st.public_on ? t.gold2 : t.bg3, color: st && st.public_on ? "#1a1200" : t.text, fontFamily: "sans-serif", fontWeight: 800, fontSize: 13, padding: "0 16px", cursor: "pointer" }}>
          🌐 Kwenye tovuti / On website: {st && st.public_on ? "WASHA / ON" : "ZIMA / OFF"}
        </button>
        {st && st.public_on && curTr && curTr.kind === "spotify" && <p style={{ ...sm, color: t.rd, fontWeight: 800 }}>⚠️ Wimbo wa sasa ni Spotify — wageni wa tovuti hawasikii, na kitufe cha 🎶 kimefichwa. Chagua playlist ya YouTube au faili ili tovuti isikike. / The current item is Spotify: website visitors hear nothing and the 🎶 button is hidden. Pick a YouTube playlist or a file so the website plays.</p>}
        <p style={sm}>🌐 Ukiwasha, wageni wa jikolabibijjj.com wanaona kitufe cha "🎶 Muziki" na wakigusa wanasikia muziki ule ule unaochezwa (nyimbo za faili na YouTube; Spotify haichezi kwenye tovuti). / When on, visitors to the website see a "🎶 Music" button and hear the same station (uploaded and YouTube songs; Spotify does not play on the website).</p>
        <p style={sm}>Kwenye simu/tableti ya mgahawani fungua <b>{SPEAKER_URL.replace("https://", "")}</b>, bonyeza "Gusa kuanza" mara moja, iunganishe na spika na umeme. / On the restaurant phone or tablet open that page, tap Start once, connect it to the speaker and power.</p>
        <a href={SPEAKER_URL} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 6, fontFamily: "sans-serif", fontSize: 13, fontWeight: 800, color: t.bl, minHeight: 32, lineHeight: "32px" }}>↗ Fungua ukurasa wa spika / Open speaker page</a>
      </div>

      <div style={card}>
        <p style={h}>➕ ONGEZA MUZIKI / ADD MUSIC</p>
        <label htmlFor="mz-yt" style={{ fontFamily: "sans-serif", fontSize: 12, fontWeight: 800, color: t.dim }}>🔗 Weka kiungo cha YouTube (wimbo au playlist) au Spotify / Paste a YouTube (song or playlist) or Spotify link</label>
        <input id="mz-yt" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtube.com/playlist?list=… au open.spotify.com/…" inputMode="url" style={{ ...inp, marginTop: 4 }} />
        <input aria-label="Jina la wimbo (si lazima) / Song name (optional)" value={ytTitle} onChange={(e) => setYtTitle(e.target.value)} placeholder="Jina la wimbo (si lazima) / Name (optional)" style={{ ...inp, marginTop: 8 }} />
        <button disabled={busy || !link.trim()} onClick={addYoutube} style={{ ...big(t.bl, "#fff"), width: "100%", flex: "none", marginTop: 8, minHeight: 48, fontSize: 15, opacity: busy || !link.trim() ? 0.5 : 1 }}>➕ Ongeza / Add</button>
        <p style={sm}>💡 Njia rahisi: weka playlist yako ya YouTube — nyimbo zote zinachezwa moja baada ya nyingine. / Easiest: paste your YouTube playlist — every song in it plays in turn.</p>
        <p style={sm}>🟢 Spotify: spika (simu/tableti) lazima iwe imeingia kwenye Spotify Premium kwenye Chrome, la sivyo inacheza sekunde 30 tu. Sauti na ⏭ ya Spotify hudhibitiwa kwenye spika. / Spotify: the speaker device must be logged in to Spotify Premium in Chrome, otherwise only 30-second previews play. Spotify volume and skip are controlled on the speaker device.</p>
        <div style={{ height: 1, background: t.border, margin: "12px 0" }} />
        <p style={{ ...sm, margin: "0 0 6px", fontWeight: 800 }}>Au pakia mp3 / Or upload mp3 files</p>
        <input ref={fileRef} id="mz-file" aria-label="Chagua nyimbo / Choose songs" tabIndex={-1} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" multiple onChange={(e) => upload(e.target.files)} style={{ display: "none" }} />
        <button type="button" disabled={busy} onClick={() => fileRef.current && fileRef.current.click()} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 52, borderRadius: 12, border: "none", background: t.gold2, color: "#1a1200", fontFamily: "sans-serif", fontWeight: 900, fontSize: 15, cursor: busy ? "wait" : "pointer", opacity: busy ? 0.6 : 1 }}>⬆️ Pakia nyimbo (mp3…) / Upload songs</button>
        {ups.map((u) => <div key={u.name} style={{ fontFamily: "sans-serif", fontSize: 12, marginTop: 6, color: /✗/.test(u.state) ? t.rd : t.dim, wordBreak: "break-word" }}>{u.state === "…" ? "⏳" : ""} {u.name} {u.state !== "…" ? u.state : "inapakiwa… / uploading…"}</div>)}
        <p style={sm}>Pakia muziki ulio nao haki nao tu (ulionunua au wa bure kisheria). Kila wimbo hadi 40MB. / Only upload music you own or are licensed to play. Up to 40MB each.</p>
      </div>

      <div style={card}>
        <p style={h}>📀 NYIMBO ZOTE / ALL SONGS ({tracks.length})</p>
        {!tracks.length && <p style={sm}>Bado hakuna nyimbo. Pakia au weka kiungo hapo juu. / No songs yet. Upload or add a link above.</p>}
        {tracks.map((tr) => {
          const isCur = st && st.current_id === tr.id;
          return (
            <div key={tr.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: "1px solid " + t.border }}>
              <div style={{ flex: 1, minWidth: 0, fontFamily: "sans-serif" }}>
                <div style={{ fontSize: 14, fontWeight: isCur ? 900 : 600, color: isCur ? t.gold : t.text, wordBreak: "break-word" }}>{isCur ? (st.playing ? "▶ " : "⏸ ") : ""}{tr.title}</div>
                <div style={{ fontSize: 11, color: t.dim2 }}>{tr.kind === "youtube" ? "YouTube" : tr.kind === "ytlist" ? "📃 Playlist ya YouTube / YouTube playlist" : tr.kind === "spotify" ? "🟢 Spotify" : "📁 Faili / File"}</div>
              </div>
              <button disabled={busy} onClick={() => playNow(tr.id)} aria-label={"Cheza sasa / Play now: " + tr.title} style={{ minWidth: 64, minHeight: 44, borderRadius: 10, border: "none", background: t.gold2, color: "#1a1200", fontFamily: "sans-serif", fontWeight: 900, fontSize: 13, cursor: "pointer" }}>▶ Cheza</button>
              <button disabled={busy} onClick={() => remove(tr)} aria-label={"Futa / Delete: " + tr.title} style={{ width: 44, minHeight: 44, borderRadius: 10, border: "1px solid " + t.border, background: "transparent", color: t.rd, fontSize: 18, cursor: "pointer" }}>🗑</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

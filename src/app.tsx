import Insights, { summary } from "./insights";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Aperture,
  Plus,
  Search,
  X,
  ArrowUpRight,
  Inbox,
  Clock3,
  CheckCircle2,
  Flag,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Globe2,
  User,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import {
  type Item,
  teams,
  colors,
  priority,
  predict,
  trend,
  seed,
} from "./model";
import "./style.css";

const remote = location.pathname === "/desk/";
const key = "ticket-lens-v2";
function initial(): Item[] {
  if (remote) return [];
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(value) &&
      value.every(
        (x) =>
          x &&
          Number.isInteger(x.id) &&
          typeof x.text === "string" &&
          teams.includes(x.team) &&
          [0, 1, 2].includes(x.priority) &&
          [0, 1, 2].includes(x.status) &&
          Number.isFinite(x.created),
      )
      ? value
      : seed(Date.now());
  } catch {
    return seed(Date.now());
  }
}
function App() {
  const [en, lang] = useState(false),
    [view, nav] = useState(0),
    [list, set] = useState(initial),
    [page, pg] = useState(0),
    [query, q] = useState(""),
    [stat, st] = useState(-1),
    [team, tm] = useState(""),
    [days, period] = useState(14);
  const [edit, show] = useState<Item | null>(null),
    [busy, wait] = useState(false),
    [error, err] = useState(""),
    [token, auth] = useState(""),
    [readOnly, ro] = useState(false);
  const [account, login] = useState<{ name: string; role: string } | null>(
    null,
  );
  const [secret, enter] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const t = (de: string, eng: string) => (en ? eng : de);
  const labels = en
    ? ["Network", "Access", "Software", "Hardware", "Review"]
    : ["Netzwerk", "Zugang", "Software", "Hardware", "Prüfung"];
  const states = en
    ? ["Open", "In progress", "Resolved"]
    : ["Offen", "In Arbeit", "Gelöst"];
  const pri = en ? ["Low", "Normal", "High"] : ["Niedrig", "Normal", "Hoch"];
  const titles = en
    ? ["Overview", "Tickets", "Analytics", "Developer"]
    : ["Übersicht", "Tickets", "Analyse", "Entwickler"];
  const name = (s: string) => labels[teams.indexOf(s)];
  const date = (n: number) =>
    new Date(n).toLocaleDateString(en ? "en-GB" : "de-DE", {
      day: "2-digit",
      month: "short",
    });
  const now = Date.now();
  const change = (v: number, s = -1, g = "") => {
    nav(v);
    pg(0);
    st(s);
    tm(g);
    q("");
  };
  function store(rows: Item[]) {
    if (!remote) localStorage.setItem(key, JSON.stringify(rows));
    set(rows);
  }
  async function load(value = token) {
    try {
      const options = { headers: { Authorization: "Bearer " + value } };
      const check = await fetch("/session", options);
      if (check.status === 401) {
        set([]);
        auth("");
        login(null);
        err(value ? t("Zugangsschlüssel ungültig", "Invalid account key") : "");
        return;
      }
      if (!check.ok) throw Error();
      const user = await check.json();
      if (value && user.name === "Guest" && user.role === "viewer") {
        err(t("Zugangsschlüssel ungültig", "Invalid account key"));
        return;
      }
      const res = await fetch("/tickets", options);
      if (!res.ok) throw Error();
      set(await res.json());
      login(user);
      auth(value);
      enter("");
      err("");
    } catch {
      err("API offline");
    }
  }
  useEffect(() => {
    if (remote) void load();
    else
      try {
        localStorage.setItem(key, JSON.stringify(list));
      } catch {
        err("Storage unavailable");
      }
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "de";
  }, [en]);
  useEffect(() => {
    if (edit) modal.current?.showModal();
    else modal.current?.close();
  }, [!!edit]);
  const canEdit = remote ? account?.role === "editor" : !readOnly;
  const open = (row?: Item) => {
    err("");
    show(
      row ?? {
        id: 0,
        version: 0,
        text: "",
        team: "Review",
        status: 0,
        priority: 0,
        created: now,
      },
    );
  };
  const patch = (obj: Partial<Item>) => edit && show({ ...edit, ...obj });
  const result = predict(edit?.text || "");
  function input(text: string) {
    patch({
      text,
      priority: priority(text),
      team: predict(text).team || "Review",
    });
  }
  async function save() {
    if (!edit || busy || !canEdit) return;
    wait(true);
    err("");
    try {
      const { text, team, priority, status, id, version } = edit;
      if (remote) {
        const res = await fetch(id ? "/tickets/" + id : "/tickets", {
          method: id ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({
            text: text.trim(),
            team,
            priority,
            status,
            version,
          }),
        });
        if (!res.ok) {
          if (res.status === 409) await load();
          err(
            res.status === 409
              ? t(
                  "Geändert. Schließen und neu öffnen.",
                  "Conflict. Close and reopen.",
                )
              : t(
                  "Speichern fehlgeschlagen. Schlüssel und Eingaben prüfen.",
                  "Save failed. Check key and fields.",
                ),
          );
          return;
        }
        await load();
      } else {
        const row = {
          ...edit,
          text: text.trim(),
          id: id || Math.max(1200, ...list.map((x) => x.id)) + 1,
          version: version + 1,
        };
        store(id ? list.map((x) => (x.id === id ? row : x)) : [row, ...list]);
      }
      show(null);
      if (!id) change(1);
    } catch {
      err(t("Speichern fehlgeschlagen", "Save failed"));
    } finally {
      wait(false);
    }
  }
  const filter = (x: Item) =>
    stat === -1 ||
    x.status === stat ||
    (stat === 3 && x.priority === 2 && x.status !== 2);
  const rows = list.filter(
    (x) =>
      filter(x) &&
      (!team || x.team === team) &&
      ("#" + x.id + " " + x.text)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const per = 8,
    pages = Math.max(1, Math.ceil(rows.length / per)),
    idx = Math.min(page, pages - 1);
  const series = trend(list, days, now),
    max = Math.max(
      2,
      Math.ceil(Math.max(...series.map((x) => x.count)) / 2) * 2,
    );
  const path = series
    .map(
      ({ count }, i) =>
        (i ? "L" : "M") +
        (i * 600) / (days - 1) +
        " " +
        (145 - (135 * count) / max),
    )
    .join(" ");
  let cursor = 0;
  const gradient = teams
    .map((g, i) => {
      const a = cursor;
      cursor +=
        (list.filter((x) => x.team === g).length * 100) / (list.length || 1);
      return colors[i] + " " + a + "% " + cursor + "%";
    })
    .join(",");
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong>
            <Aperture size={29} />
            Ticket Lens
          </strong>
          <nav>
            {titles.map((n, i) => (
              <button
                key={n}
                className={view === i ? "on" : ""}
                onClick={() => change(i)}
              >
                {n}
              </button>
            ))}
          </nav>
          <button className="locale" onClick={() => lang(!en)}>
            <Globe2 size={16} />
            {en ? "DE" : "EN"}
          </button>
          <span className="mode">
            {remote ? "API · PostgreSQL" : t("Lokale Demo", "Local demo")}
          </span>
        </div>
      </header>
      <main className="wrap">
        {remote && (
          <section className="account">
            <ShieldCheck size={18} />
            {account && (
              <strong>
                {account.name} ·{" "}
                {account.role === "editor"
                  ? t("Bearbeiten", "Editor")
                  : t("Lesen", "Viewer")}
              </strong>
            )}
            {token ? (
              <button
                disabled={busy}
                onClick={() => {
                  auth("");
                  login(null);
                  set([]);
                  change(0);
                  err("");
                }}
              >
                {t("Abmelden", "Sign out")}
              </button>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  wait(true);
                  try {
                    await load(secret);
                  } finally {
                    wait(false);
                  }
                }}
              >
                <input
                  aria-label="Account key"
                  placeholder={t("Zugangsschlüssel", "Account key")}
                  autoComplete="off"
                  type="password"
                  value={secret}
                  onChange={(e) => enter(e.target.value)}
                />
                <button disabled={busy || !secret}>
                  {t("Anmelden", "Sign in")}
                </button>
              </form>
            )}
          </section>
        )}
        <div className="row intro">
          <div>
            <small>IT SERVICE DESK</small>
            <h1>{titles[view]}</h1>
          </div>
          {view < 2 && canEdit && (
            <button className="primary" onClick={() => open()}>
              <Plus size={19} />
              {t("Neues Ticket", "New ticket")}
            </button>
          )}
        </div>
        {!edit && error && <p role="alert">{error}</p>}
        {view === 2 ? (
          <Insights
            items={list}
            en={en}
            names={labels}
            select={(g) => change(1, -1, g)}
          />
        ) : view === 3 ? (
          <section className="about">
            <User />
            <h2>Mustafa Abdulkader</h2>
            <p>
              {t(
                "Informatikstudent an der TH Köln und Mitgründer des KI-Klubs am Campus Gummersbach.",
                "Computer science student at TH Köln and co-founder of the AI club at Campus Gummersbach.",
              )}
            </p>
            <h3>
              {t(
                "Wann sollte Software nachfragen?",
                "When should software ask for help?",
              )}
            </h3>
            <p>
              {t(
                "Bei „VPN und Drucker“ kommen zwei Teams infrage. Ticket Lens vergleicht die Anfrage mit 64 Beispielen und lässt die Entscheidung offen, wenn die Treffer zu ähnlich oder zu schwach sind. Probiere es mit einem neuen Ticket aus.",
                "“VPN und Drucker” points to two teams. Ticket Lens compares German requests with 64 examples and defers weak or close matches. Try creating a ticket.",
              )}
            </p>
            <a href="https://github.com/mustidon/ticket-lens">
              GitHub <ArrowUpRight />
            </a>{" "}
            <a href="https://www.linkedin.com/in/mustafa-abdulkader-ab9206176/">
              LinkedIn <ArrowUpRight />
            </a>
          </section>
        ) : (
          <>
            {view === 0 && (
              <>
                <div className="metrics">
                  {[...states, t("Hohe Priorität", "High priority")].map(
                    (n, i) => {
                      const Icon = [Inbox, Clock3, CheckCircle2, Flag][i];
                      return (
                        <button
                          key={n}
                          className={"metric m" + i}
                          onClick={() => change(1, i)}
                        >
                          <i>
                            <Icon size={21} />
                          </i>
                          <div>
                            {n}
                            <b>
                              {
                                list.filter((x) =>
                                  i === 3
                                    ? x.priority === 2 && x.status !== 2
                                    : x.status === i,
                                ).length
                              }
                            </b>
                          </div>
                          <ArrowUpRight size={16} />
                        </button>
                      );
                    },
                  )}
                </div>
                <div className="charts">
                  <section>
                    <div className="row">
                      <h2>{t("Ticketeingang", "Incoming tickets")}</h2>
                      <select
                        aria-label="Period"
                        value={days}
                        onChange={(e) => period(+e.target.value)}
                      >
                        {[7, 14].map((n) => (
                          <option key={n} value={n}>
                            {n} {t("Tage", "days")}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="plot">
                      <svg
                        viewBox="0 0 600 150"
                        preserveAspectRatio="none"
                        role="img"
                        aria-label={t("Eingänge pro Tag", "Daily arrivals")}
                      >
                        <defs>
                          <linearGradient id="fade" x2="0" y2="1">
                            <stop stopColor="#15b99d" stopOpacity=".26" />
                            <stop
                              offset="1"
                              stopColor="#15b99d"
                              stopOpacity=".02"
                            />
                          </linearGradient>
                        </defs>
                        {[10, 77.5, 145].map((y) => (
                          <path
                            key={y}
                            d={"M0 " + y + "h600"}
                            stroke="#dce4ec"
                            strokeDasharray="4 4"
                          />
                        ))}
                        <path d={path + "L600 145H0Z"} fill="url(#fade)" />
                        <path
                          d={path}
                          fill="none"
                          stroke="#068676"
                          strokeWidth="3"
                          strokeLinejoin="round"
                        />
                        {series.map((v, i) => (
                          <circle
                            key={i}
                            cx={(i * 600) / (days - 1)}
                            cy={145 - (135 * v.count) / max}
                            r="4"
                            fill="white"
                            stroke="#068676"
                            strokeWidth="2"
                          >
                            <title>
                              {date(v.date)}: {v.count}
                            </title>
                          </circle>
                        ))}
                      </svg>
                      <div className="axis">
                        {[max, max / 2, 0].map((x) => (
                          <span key={x}>{x}</span>
                        ))}
                      </div>
                      <div className="row">
                        {series
                          .filter((_, i) =>
                            [
                              0,
                              Math.floor(days / 3),
                              Math.floor((days * 2) / 3),
                              days - 1,
                            ].includes(i),
                          )
                          .map((x) => (
                            <span key={x.date}>{date(x.date)}</span>
                          ))}
                      </div>
                    </div>
                  </section>
                  <section>
                    <h2>{t("Tickets nach Team", "Tickets by team")}</h2>
                    <div className="split">
                      <div
                        className="ring"
                        style={{
                          background: list.length
                            ? "conic-gradient(" + gradient + ")"
                            : "#e8edf2",
                        }}
                      >
                        <div>
                          <b>{list.length}</b>
                          {t("Gesamt", "Total")}
                        </div>
                      </div>
                      <div className="legend">
                        {teams.map((g, i) => (
                          <button key={g} onClick={() => change(1, -1, g)}>
                            <em style={{ background: colors[i] }} />
                            {labels[i]}
                            <strong>
                              {list.filter((x) => x.team === g).length}
                            </strong>
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                </div>
              </>
            )}
            <section className="table">
              <div className="row tools">
                <h2>
                  {view
                    ? t("Alle Tickets", "All tickets")
                    : t("Neueste Tickets", "Latest tickets")}
                </h2>
                {view === 0 ? (
                  <button onClick={() => change(1)}>
                    {t("Alle anzeigen", "View all")}
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <>
                    <label className="search">
                      <Search size={16} />
                      <input
                        aria-label="Search"
                        placeholder={t("ID oder Text", "ID or text")}
                        value={query}
                        onChange={(e) => {
                          q(e.target.value);
                          pg(0);
                        }}
                      />
                    </label>
                    <select
                      aria-label="Team"
                      value={team}
                      onChange={(e) => {
                        tm(e.target.value);
                        pg(0);
                      }}
                    >
                      <option value="">{t("Alle Teams", "All teams")}</option>
                      {teams.map((g) => (
                        <option key={g} value={g}>
                          {name(g)}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Status"
                      value={stat}
                      onChange={(e) => {
                        st(+e.target.value);
                        pg(0);
                      }}
                    >
                      <option value={-1}>
                        {t("Alle Status", "All states")}
                      </option>
                      {[
                        ...states,
                        t("Hoch · ungelöst", "High · unresolved"),
                      ].map((x, i) => (
                        <option key={x} value={i}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
              <div className="line head">
                <span>ID</span>
                <span>{t("Anfrage", "Request")}</span>
                <span>Team</span>
                <span>{t("Priorität", "Priority")}</span>
                <span>Status</span>
                <span>{t("Erstellt", "Created")}</span>
              </div>
              {rows.slice(idx * per, idx * per + (view ? per : 5)).map((x) => (
                <button key={x.id} className="line" onClick={() => open(x)}>
                  <code>#{x.id}</code>
                  <strong>{x.text}</strong>
                  <span>
                    <em style={{ background: colors[teams.indexOf(x.team)] }} />
                    {name(x.team)}
                  </span>
                  <span className={"p" + x.priority}>{pri[x.priority]}</span>
                  <span className={"badge m" + x.status}>
                    {states[x.status]}
                  </span>
                  <span>{date(x.created)}</span>
                  <ChevronRight size={16} />
                </button>
              ))}
              {!rows.length && (
                <p>{t("Keine passenden Tickets.", "No matching tickets.")}</p>
              )}
              {view === 1 && (
                <div className="pager">
                  <button
                    disabled={!idx}
                    aria-label="Previous"
                    onClick={() => pg(idx - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  {idx + 1} / {pages}
                  <button
                    disabled={idx + 1 >= pages}
                    aria-label="Next"
                    onClick={() => pg(idx + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </section>
          </>
        )}
        <footer>
          {remote ? (
            <span>
              PostgreSQL · {t("Gemeinsame Warteschlange", "Shared queue")}
            </span>
          ) : (
            <>
              <span>
                {t(
                  "Beispieldaten · nur in diesem Browser gespeichert",
                  "Sample data · saved only in this browser",
                )}
              </span>
              <button onClick={() => ro(!readOnly)}>
                {readOnly
                  ? t("Lesemodus", "Viewer")
                  : t("Bearbeitungsmodus", "Editor")}
              </button>
              <button
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Lokale Tickets durch Beispieldaten ersetzen?",
                        "Replace local tickets with samples?",
                      ),
                    )
                  ) {
                    store(seed(Date.now()));
                    change(0);
                  }
                }}
              >
                <RotateCcw size={14} />
                {t("Demo zurücksetzen", "Reset demo")}
              </button>
            </>
          )}
          <a href="https://github.com/mustidon/ticket-lens">GitHub ↗</a>
        </footer>
      </main>
      <dialog
        ref={modal}
        aria-labelledby="dialogtitle"
        onCancel={() => show(null)}
      >
        {edit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="row">
              <h2 id="dialogtitle">
                {edit.id
                  ? "Ticket #" + edit.id
                  : t("Neues Ticket", "New ticket")}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => show(null)}
              >
                <X />
              </button>
            </div>
            <label>
              {t(
                "Anfrage auf Deutsch · nur fiktive Daten",
                "Request in German · fictional data only",
              )}
              <textarea
                readOnly={!!edit.id || !canEdit}
                required
                maxLength={500}
                placeholder="VPN und Drucker"
                value={edit.text}
                onChange={(e) => input(e.target.value)}
              />
            </label>
            {!edit.id && (
              <div className="samples">
                {[
                  "VPN und Drucker",
                  "Konto gesperrt",
                  "Standort: Internet fällt aus",
                ].map((v) => (
                  <button key={v} type="button" onClick={() => input(v)}>
                    {v}
                  </button>
                ))}
              </div>
            )}
            {edit.text.trim() && (
              <aside>
                {edit.text.trim() !== summary(edit.text) && (
                  <blockquote>
                    <strong>
                      {t(
                        "Kurzfassung · Originalsatz",
                        "Summary · original sentence",
                      )}
                    </strong>
                    <br />
                    {summary(edit.text)}
                  </blockquote>
                )}

                <strong>
                  {t("Vorschlag", "Suggestion")}:{" "}
                  {name(result.team || "Review")}
                </strong>
                <p>
                  {(result.reason
                    ? t(
                        result.reason,
                        result.reason.startsWith("Mögliche")
                          ? "Possible all-clear. Please review."
                          : result.ranking[0].score < 0.3
                            ? "No close match."
                            : "Two teams are too close.",
                      )
                    : null) ||
                    (result.model === "character"
                      ? t("Wortbestandteile: ", "Character match: ")
                      : t("Ähnlichster Fall: ", "Closest match: ")) +
                      result.ranking[0].example}
                </p>
                {result.ranking.slice(0, 2).map((x) => (
                  <div key={x.team}>
                    {name(x.team)} <meter min={0} max={1} value={x.score} />{" "}
                    {x.score.toFixed(2)}
                  </div>
                ))}
                <small>
                  {t(
                    "Textähnlichkeit, keine Wahrscheinlichkeit",
                    "Similarity, not probability",
                  )}
                </small>
              </aside>
            )}
            <fieldset disabled={!canEdit || busy}>
              <label>
                Team
                <select
                  value={edit.team}
                  onChange={(e) => patch({ team: e.target.value })}
                >
                  {teams.map((g) => (
                    <option value={g} key={g}>
                      {name(g)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Priorität", "Priority")}
                <select
                  value={edit.priority}
                  onChange={(e) => patch({ priority: +e.target.value })}
                >
                  {pri.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select
                  value={edit.status}
                  onChange={(e) => patch({ status: +e.target.value })}
                >
                  {states.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
            {error && <p role="alert">{error}</p>}
            {canEdit && (
              <button className="primary" disabled={busy || !edit.text.trim()}>
                {t("Speichern", "Save")}
              </button>
            )}
          </form>
        )}
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

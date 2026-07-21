"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "newtab.state.v1";

const defaultState = {
  activeGroup: 0,
  background: null,
  groups: [
    {
      name: "Work",
      links: [
        { name: "Gmail", url: "https://mail.google.com" },
        { name: "Drive", url: "https://drive.google.com" },
        { name: "GitHub", url: "https://github.com" },
      ],
    },
    {
      name: "Dev",
      links: [
        { name: "MDN", url: "https://developer.mozilla.org" },
        { name: "Stack Overflow", url: "https://stackoverflow.com" },
      ],
    },
  ],
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.groups))
      return structuredClone(defaultState);
    return {
      activeGroup:
        typeof parsed.activeGroup === "number" ? parsed.activeGroup : 0,
      background:
        typeof parsed.background === "string" ? parsed.background : null,
      groups: parsed.groups,
    };
  } catch (e) {
    console.warn("Could not load saved new-tab state, using defaults.", e);
    return structuredClone(defaultState);
  }
}

function saveState(state) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeGroup: state.activeGroup,
        background: state.background,
        groups: state.groups,
      }),
    );
  } catch (e) {
    console.warn("Could not save new-tab state (storage may be full).", e);
  }
}

function hostnameOf(url) {
  try {
    return new URL(url).hostname;
  } catch (e) {
    return null;
  }
}

function initials(name) {
  return name.trim().slice(0, 2).toUpperCase();
}

function LinkTile({ link, onRemove }) {
  const host = hostnameOf(link.url);
  const [stage, setStage] = useState(host ? "ico" : "fail");

  const src =
    stage === "ico"
      ? `https://${host}/favicon.ico`
      : stage === "google"
        ? `https://www.google.com/s2/favicons?sz=64&domain=${host}`
        : null;

  return (
    <a
      className="tile"
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <div className="favicon">
        {src ? (
          <img
            src={src}
            alt=""
            onError={() => setStage((s) => (s === "ico" ? "google" : "fail"))}
          />
        ) : (
          initials(link.name)
        )}
      </div>
      <div className="label">{link.name}</div>
      <div
        className="remove"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onRemove();
        }}
      >
        ×
      </div>
    </a>
  );
}

export default function Page() {
  const [state, setState] = useState(defaultState);
  const [hydrated, setHydrated] = useState(false);
  const [clock, setClock] = useState("--:--");
  const [dateStr, setDateStr] = useState("");

  const [modal, setModal] = useState(null); // { type: 'group'|'link', index? }
  const [fieldName, setFieldName] = useState("");
  const [fieldUrl, setFieldUrl] = useState("");

  const [bgOpen, setBgOpen] = useState(false);
  const [bgTab, setBgTab] = useState("upload"); // 'upload' | 'url'
  const [bgUrlField, setBgUrlField] = useState("");

  const importInputRef = useRef(null);
  const bgFileInputRef = useRef(null);

  // Load persisted state on mount (client-only)
  useEffect(() => {
    setState(loadState());
    setHydrated(true);
  }, []);

  // Persist on every change, once hydrated
  useEffect(() => {
    if (hydrated) saveState(state);
  }, [state, hydrated]);

  // Clock
  useEffect(() => {
    function tick() {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, "0");
      const m = String(now.getMinutes()).padStart(2, "0");
      setClock(`${h}:${m}`);
      setDateStr(
        now.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        }),
      );
    }
    tick();
    const id = setInterval(tick, 1000 * 10);
    return () => clearInterval(id);
  }, []);

  const group = state.groups[state.activeGroup];

  function openModal(type, index) {
    setModal({ type, index });
    if (type === "group" && index !== undefined) {
      setFieldName(state.groups[index].name);
    } else {
      setFieldName("");
    }
    setFieldUrl("");
  }

  function closeModal() {
    setModal(null);
    setFieldName("");
    setFieldUrl("");
  }

  function saveModal() {
    const name = fieldName.trim();
    const url = fieldUrl.trim();
    if (!name) {
      closeModal();
      return;
    }
    if (modal.type === "group") {
      setState((s) => {
        const groups = [...s.groups];
        if (modal.index !== undefined) {
          groups[modal.index] = { ...groups[modal.index], name };
          return { ...s, groups };
        }
        groups.push({ name, links: [] });
        return { ...s, groups, activeGroup: groups.length - 1 };
      });
    } else {
      if (!url) {
        closeModal();
        return;
      }
      const fullUrl = /^https?:\/\//i.test(url) ? url : "https://" + url;
      setState((s) => {
        const groups = [...s.groups];
        const g = groups[s.activeGroup];
        groups[s.activeGroup] = {
          ...g,
          links: [...g.links, { name, url: fullUrl }],
        };
        return { ...s, groups };
      });
    }
    closeModal();
  }

  function deleteGroup(i) {
    setState((s) => {
      const groups = s.groups.filter((_, idx) => idx !== i);
      let activeGroup = s.activeGroup;
      if (activeGroup >= groups.length)
        activeGroup = Math.max(0, groups.length - 1);
      return { ...s, groups, activeGroup };
    });
  }

  function removeLink(groupIndex, linkIndex) {
    setState((s) => {
      const groups = [...s.groups];
      const g = groups[groupIndex];
      groups[groupIndex] = {
        ...g,
        links: g.links.filter((_, i) => i !== linkIndex),
      };
      return { ...s, groups };
    });
  }

  function selectGroup(i) {
    setState((s) => ({ ...s, activeGroup: i }));
  }

  function applyBackgroundValue(value) {
    setState((s) => ({ ...s, background: value }));
  }

  function clearBackground() {
    setState((s) => ({ ...s, background: null }));
    setBgOpen(false);
  }

  function handleBgFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      applyBackgroundValue(reader.result);
      setBgOpen(false);
    };
    reader.readAsDataURL(file);
  }

  function handleBgUrlApply() {
    const url = bgUrlField.trim();
    if (url) applyBackgroundValue(url);
    setBgOpen(false);
  }

  function exportJSON() {
    const data = JSON.stringify({ groups: state.groups }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "new-tab-links.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (Array.isArray(parsed.groups)) {
          setState((s) => ({ ...s, groups: parsed.groups, activeGroup: 0 }));
        } else {
          alert("That file is not valid JSON in the expected format.");
        }
      } catch (err) {
        alert("That file is not valid JSON in the expected format.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  const bodyBgStyle = state.background
    ? { backgroundImage: `url("${state.background}")` }
    : {};

  return (
    <div
      className={"newtab-root" + (state.background ? " has-bg" : "")}
      style={bodyBgStyle}
    >
      <div className="toolbar">
        <div
          className="toolbtn"
          title="Change background"
          onClick={() => setBgOpen(true)}
        >
          bg
        </div>
        <div
          className="toolbtn"
          title="Export links as JSON"
          onClick={exportJSON}
        >
          ↓
        </div>
        <div
          className="toolbtn"
          title="Import links from JSON"
          onClick={() => importInputRef.current?.click()}
        >
          ↑
        </div>
        <input
          ref={importInputRef}
          type="file"
          accept="application/json"
          style={{ display: "none" }}
          onChange={handleImportFile}
        />
      </div>

      <div className="clock-wrap">
        <div id="clock">{clock}</div>
        <div id="datestr">{dateStr}</div>
      </div>

      <div className="tabstrip">
        {state.groups.map((g, i) => (
          <div
            key={i}
            className={"grouptab" + (i === state.activeGroup ? " active" : "")}
            onClick={() => selectGroup(i)}
            onDoubleClick={() => openModal("group", i)}
          >
            <span className="name">{g.name}</span>
            <span
              className="close"
              onClick={(e) => {
                e.stopPropagation();
                deleteGroup(i);
              }}
            >
              ×
            </span>
          </div>
        ))}
        <div className="addgroup" onClick={() => openModal("group")}>
          +
        </div>
      </div>

      <div className="board">
        <div className="grid">
          {!group ? (
            <div className="empty">
              No groups yet. Click + above to create one.
            </div>
          ) : (
            <>
              {group.links.map((link, i) => (
                <LinkTile
                  key={i}
                  link={link}
                  onRemove={() => removeLink(state.activeGroup, i)}
                />
              ))}
              <div className="tile add" onClick={() => openModal("link")}>
                <span className="plus">+</span>
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className={"overlay" + (modal ? " show" : "")}
        onClick={(e) => e.target === e.currentTarget && closeModal()}
      >
        <div className="modal">
          <h3>
            {modal?.type === "group"
              ? modal.index !== undefined
                ? "Rename group"
                : "New tab group"
              : "Add link"}
          </h3>
          <input
            type="text"
            placeholder={modal?.type === "group" ? "Group name" : "Name"}
            value={fieldName}
            onChange={(e) => setFieldName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveModal()}
            autoFocus
          />
          {modal?.type !== "group" && (
            <input
              type="text"
              placeholder="https://example.com"
              value={fieldUrl}
              onChange={(e) => setFieldUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveModal()}
            />
          )}
          <div className="row">
            <button className="action cancel" onClick={closeModal}>
              Cancel
            </button>
            <button className="action save" onClick={saveModal}>
              Save
            </button>
          </div>
        </div>
      </div>

      <div
        className={"overlay" + (bgOpen ? " show" : "")}
        onClick={(e) => e.target === e.currentTarget && setBgOpen(false)}
      >
        <div className="modal">
          <h3>Background</h3>
          <div className="tabs">
            <button
              className={bgTab === "upload" ? "active" : ""}
              onClick={() => setBgTab("upload")}
            >
              Upload image
            </button>
            <button
              className={bgTab === "url" ? "active" : ""}
              onClick={() => setBgTab("url")}
            >
              Image URL
            </button>
          </div>
          <div className={"pane" + (bgTab === "upload" ? " show" : "")}>
            <div className="hint">Choose an image file from your device.</div>
            <button
              className="action save"
              style={{ width: "100%" }}
              onClick={() => bgFileInputRef.current?.click()}
            >
              Choose file
            </button>
            <input
              ref={bgFileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleBgFile}
            />
          </div>
          <div className={"pane" + (bgTab === "url" ? " show" : "")}>
            <input
              type="text"
              placeholder="https://example.com/image.jpg"
              value={bgUrlField}
              onChange={(e) => setBgUrlField(e.target.value)}
            />
            <div className="hint">Paste a direct link to an image.</div>
          </div>
          <div className="row">
            <button className="action cancel" onClick={clearBackground}>
              Clear
            </button>
            <button className="action cancel" onClick={() => setBgOpen(false)}>
              Close
            </button>
            <button className="action save" onClick={handleBgUrlApply}>
              Apply URL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

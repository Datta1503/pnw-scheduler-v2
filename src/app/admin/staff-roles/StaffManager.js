"use client";

import { useState, useEffect, useCallback, useRef } from "react";

export default function StaffManager() {
  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState("");
  const [newRole, setNewRole] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [addingTo, setAddingTo] = useState(null);
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [editRoleName, setEditRoleName] = useState("");
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [editMemberName, setEditMemberName] = useState("");
  const [editMemberPhone, setEditMemberPhone] = useState("");
  const [menuKey, setMenuKey] = useState(null);
  const menuRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/staff-members");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load staff");
      setRoles(data.roles);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    function onClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuKey(null);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function flash(message) {
    setNotice(message);
    setTimeout(() => setNotice(""), 2500);
  }

  async function send(url, options, successMessage) {
    setError("");
    setBusy(true);
    try {
      const response = await fetch(url, options);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong");
      await load();
      if (successMessage) flash(successMessage);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function patch(body) {
    return {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    };
  }

  function roleUrl(id) {
    return "/api/admin/staff-roles/" + id;
  }

  function memberUrl(id) {
    return "/api/admin/staff-members/" + id;
  }

  async function handleAddRole(event) {
    event.preventDefault();
    if (!newRole.trim()) return;
    const ok = await send(
      "/api/admin/staff-roles",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newRole }),
      },
      "Role added"
    );
    if (ok) setNewRole("");
  }

  async function handleAddPerson(event, role) {
    event.preventDefault();
    if (!personName.trim()) return;
    const ok = await send(
      "/api/admin/staff-members",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: personName,
          phone: personPhone || null,
          staffRoleId: role.id,
        }),
      },
      personName.trim() + " added"
    );
    if (ok) {
      setPersonName("");
      setPersonPhone("");
    }
  }

  function openAdd(role) {
    setAddingTo(addingTo === role.id ? null : role.id);
    setPersonName("");
    setPersonPhone("");
  }

  async function saveRoleName(role) {
    if (!editRoleName.trim() || editRoleName.trim() === role.name) {
      setEditingRoleId(null);
      return;
    }
    const ok = await send(
      roleUrl(role.id),
      patch({ name: editRoleName }),
      "Role renamed"
    );
    if (ok) setEditingRoleId(null);
  }

  async function toggleRole(role) {
    setMenuKey(null);
    await send(
      roleUrl(role.id),
      patch({ active: !role.active }),
      role.active ? "Role deactivated" : "Role reactivated"
    );
  }

  async function deleteRole(role) {
    setMenuKey(null);
    if (!window.confirm("Delete the " + role.name + " role?")) return;
    await send(roleUrl(role.id), { method: "DELETE" }, "Role deleted");
  }

  function startEditMember(member) {
    setMenuKey(null);
    setEditingMemberId(member.id);
    setEditMemberName(member.name);
    setEditMemberPhone(member.phone || "");
  }

  async function saveMember(member) {
    const ok = await send(
      memberUrl(member.id),
      patch({ name: editMemberName, phone: editMemberPhone || null }),
      "Saved"
    );
    if (ok) setEditingMemberId(null);
  }

  async function toggleMember(member) {
    setMenuKey(null);
    await send(
      memberUrl(member.id),
      patch({ active: !member.active }),
      member.active ? "Deactivated" : "Reactivated"
    );
  }

  async function deleteMember(member) {
    setMenuKey(null);
    if (!window.confirm("Remove " + member.name + "?")) return;
    await send(memberUrl(member.id), { method: "DELETE" }, "Removed");
  }

  const term = search.trim().toLowerCase();
  const visible = term
    ? roles
        .map(function (role) {
          return {
            ...role,
            members: role.members.filter(function (m) {
              return m.name.toLowerCase().includes(term);
            }),
          };
        })
        .filter(function (role) {
          return role.name.toLowerCase().includes(term) || role.members.length;
        })
    : roles;

  const inputClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";
  const menuItemClass =
    "block w-full px-3 py-2.5 text-left text-sm transition hover:bg-neutral-100";

  function ActionMenu(props) {
    const open = menuKey === props.id;
    return (
      <div ref={open ? menuRef : null} className="relative shrink-0">
        <button
          type="button"
          aria-label={props.label}
          onClick={function () {
            setMenuKey(open ? null : props.id);
          }}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-5 w-5 fill-current"
          >
            <path d="M12 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4m0-6a2 2 0 1 1 0 4 2 2 0 0 1 0-4m0-6a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
          </svg>
        </button>
        {open ? (
          <div className="absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
            {props.children}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <form onSubmit={handleAddRole} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={newRole}
          onChange={function (e) {
            setNewRole(e.target.value);
          }}
          placeholder="New role, e.g. Athletic Trainer"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!newRole.trim() || busy}
          className="shrink-0 rounded-lg bg-neutral-900 px-5 py-2 font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
        >
          Add role
        </button>
      </form>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      {notice ? (
        <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {notice}
        </p>
      ) : null}

      <input
        type="search"
        value={search}
        onChange={function (e) {
          setSearch(e.target.value);
        }}
        placeholder="Search roles or people…"
        className={"mt-6 " + inputClass}
      />

      {loading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-500">
          {roles.length === 0 ? "No staff roles yet." : "No matches."}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {visible.map(function (role) {
            return (
              <section
                key={role.id}
                className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  {editingRoleId === role.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={editRoleName}
                      onChange={function (e) {
                        setEditRoleName(e.target.value);
                      }}
                      onKeyDown={function (e) {
                        if (e.key === "Enter") saveRoleName(role);
                        if (e.key === "Escape") setEditingRoleId(null);
                      }}
                      onBlur={function () {
                        saveRoleName(role);
                      }}
                      className="min-w-0 flex-1 rounded-md border border-neutral-900 px-2 py-1 font-semibold text-neutral-900 outline-none"
                    />
                  ) : (
                    <h2
                      className={
                        "min-w-0 truncate font-semibold " +
                        (role.active
                          ? "text-neutral-900"
                          : "text-neutral-400 line-through")
                      }
                    >
                      {role.name}
                      <span className="ml-2 text-sm font-normal text-neutral-500">
                        {role.members.length === 0
                          ? "nobody yet"
                          : role.members.length +
                            (role.members.length === 1
                              ? " person"
                              : " people")}
                      </span>
                    </h2>
                  )}

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={function () {
                        openAdd(role);
                      }}
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100"
                    >
                      {addingTo === role.id ? "Close" : "Add person"}
                    </button>

                    <ActionMenu
                      id={"role-" + role.id}
                      label={"Actions for " + role.name}
                    >
                      <button
                        type="button"
                        onClick={function () {
                          setMenuKey(null);
                          setEditingRoleId(role.id);
                          setEditRoleName(role.name);
                        }}
                        className={menuItemClass + " text-neutral-700"}
                      >
                        Rename role
                      </button>
                      <button
                        type="button"
                        onClick={function () {
                          toggleRole(role);
                        }}
                        className={
                          menuItemClass +
                          (role.active ? " text-amber-700" : " text-blue-600")
                        }
                      >
                        {role.active ? "Deactivate" : "Reactivate"}
                      </button>
                      <button
                        type="button"
                        onClick={function () {
                          deleteRole(role);
                        }}
                        className={menuItemClass + " text-red-600"}
                      >
                        Delete role
                      </button>
                    </ActionMenu>
                  </div>
                </div>

                {addingTo === role.id ? (
                  <form
                    onSubmit={function (e) {
                      handleAddPerson(e, role);
                    }}
                    className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        autoFocus
                        value={personName}
                        onChange={function (e) {
                          setPersonName(e.target.value);
                        }}
                        placeholder="Full name"
                        className={inputClass}
                      />
                      <input
                        type="tel"
                        value={personPhone}
                        onChange={function (e) {
                          setPersonPhone(e.target.value);
                        }}
                        placeholder="219-555-0100"
                        className={inputClass}
                      />
                      <button
                        type="submit"
                        disabled={!personName.trim() || busy}
                        className="shrink-0 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-40"
                      >
                        Add
                      </button>
                    </div>
                  </form>
                ) : null}

                {role.members.length > 0 ? (
                  <ul className="mt-3 divide-y divide-neutral-200">
                    {role.members.map(function (member) {
                      return (
                        <li key={member.id} className="py-2.5">
                          {editingMemberId === member.id ? (
                            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                              <div className="flex flex-col gap-2 sm:flex-row">
                                <input
                                  type="text"
                                  autoFocus
                                  value={editMemberName}
                                  onChange={function (e) {
                                    setEditMemberName(e.target.value);
                                  }}
                                  className={inputClass}
                                />
                                <input
                                  type="tel"
                                  value={editMemberPhone}
                                  onChange={function (e) {
                                    setEditMemberPhone(e.target.value);
                                  }}
                                  placeholder="Phone"
                                  className={inputClass}
                                />
                              </div>
                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={function () {
                                    saveMember(member);
                                  }}
                                  className="rounded-lg bg-neutral-900 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-40"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={function () {
                                    setEditingMemberId(null);
                                  }}
                                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 transition hover:text-neutral-900"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p
                                  className={
                                    "truncate " +
                                    (member.active
                                      ? "text-neutral-900"
                                      : "text-neutral-400 line-through")
                                  }
                                >
                                  {member.name}
                                </p>
                                {member.phone ? (
                                  <a
                                    href={"tel:" + member.phone}
                                    className="text-sm text-neutral-500 underline underline-offset-2 hover:text-neutral-900"
                                  >
                                    {member.phone}
                                  </a>
                                ) : (
                                  <p className="text-sm text-neutral-400">
                                    no phone
                                  </p>
                                )}
                              </div>

                              <ActionMenu
                                id={"member-" + member.id}
                                label={"Actions for " + member.name}
                              >
                                <button
                                  type="button"
                                  onClick={function () {
                                    startEditMember(member);
                                  }}
                                  className={menuItemClass + " text-neutral-700"}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={function () {
                                    toggleMember(member);
                                  }}
                                  className={
                                    menuItemClass +
                                    (member.active
                                      ? " text-amber-700"
                                      : " text-blue-600")
                                  }
                                >
                                  {member.active ? "Deactivate" : "Reactivate"}
                                </button>
                                <button
                                  type="button"
                                  onClick={function () {
                                    deleteMember(member);
                                  }}
                                  className={menuItemClass + " text-red-600"}
                                >
                                  Remove
                                </button>
                              </ActionMenu>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

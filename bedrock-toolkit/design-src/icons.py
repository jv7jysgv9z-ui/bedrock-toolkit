"""Original line icons (24x24, stroke based) for the tool rail, the logo mark and small buttons."""

ICONS = {
    "portal": '<rect x="6" y="3" width="12" height="18" rx="1.5"/><path d="M12 7.5c-2.2 0-3.5 1.6-3.5 3.3 0 1.9 1.6 2.9 3.2 2.9 1.3 0 2.3-.8 2.3-1.9 0-1-.8-1.6-1.7-1.6"/>',
    "commands": '<path d="M5 7l5 5-5 5M12 17h7"/>',
    "anvil": '<path d="M4 8h9a7 7 0 0 0 7-2v3a5 5 0 0 1-5 3h-1v4h3v2H6v-2h3v-4H6a2 2 0 0 1-2-2V8Z"/>',
    "build": '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18"/><path d="M6.5 6.5h3v3h-3z"/>',
    "villagers": '<path d="M8 3h8l4 6-8 12L4 9l4-6Z"/><path d="M4 9h16M8 3l4 6 4-6M12 9v12"/>',
    "brewing": '<path d="M9.5 3h5M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3"/><path d="M7.5 15.5h9"/>',
    "farms": '<path d="M12 21V9"/><path d="M12 9c-3 0-5-2-5-5 3 0 5 2 5 5ZM12 9c3 0 5-2 5-5-3 0-5 2-5 5ZM12 14c-3 0-5-2-5-5 3 0 5 2 5 5ZM12 14c3 0 5-2 5-5-3 0-5 2-5 5ZM12 19c-3 0-5-2-5-5 3 0 5 2 5 5ZM12 19c3 0 5-2 5-5-3 0-5 2-5 5Z"/>',
    "mining": '<path d="M3.5 20.5 13 11"/><path d="M8.5 6.5c3.5-3 9-3 12 0-2.5-.5-5.5 0-8 2.5M8.5 6.5c-3 3-3 8.5 0 12 .5-2.5 0-5.5 2.5-8"/>',
    "combat": '<path d="M19 3l-9.5 9.5M19 3h-4l-7 7M14.5 12.5 11 16M8 13l3 3M4 20l4-4M10 17 7 14"/>',
    "redstone": '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 6h8M18 8v8M6 8v6a4 4 0 0 0 4 4h6"/>',
    "world": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
}

LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>'


def sprite():
    return ('<svg hidden aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'
            + "".join('<symbol id="i-%s" viewBox="0 0 24 24">%s</symbol>' % (k, v) for k, v in ICONS.items())
            + '</svg>')


def use(name):
    return '<svg class="ti" aria-hidden="true"><use href="#i-%s"/></svg>' % name


def inline(name, cls="ti"):
    return '<svg class="%s" viewBox="0 0 24 24" aria-hidden="true">%s</svg>' % (cls, ICONS[name])

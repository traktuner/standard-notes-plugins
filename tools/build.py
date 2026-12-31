"""Build the editor packages and the install page. Run from the repository root: python3 tools/build.py"""
import base64
import hashlib
import json
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = "https://traktuner.github.io/standard-notes-plugins"
# Raise this with every change to an editor: the desktop app downloads a new package only for a higher version.
EDITOR_VERSION = "1.1.1"
NOTICE = (
    "<!--\nCopyright (C) 2026 traktuner. Licensed under the GNU AGPL, version 3 (see LICENSE).\n"
    "Contains @standardnotes/component-relay 2.2.2, Copyright (C) Standard Notes, GNU AGPL version 3.\n"
    "Source: https://github.com/traktuner/standard-notes-plugins and https://github.com/standardnotes/component-relay\n-->\n"
)
EDITORS = [  # folder in src/, name, description
    ("keycard", "Key Card", "Masked secrets with copy buttons and expiry warnings"),
    ("snippets", "Snippet Builder", "Commands and prompts with gaps to fill in"),
    ("timelog", "Time Log", "Work, standby and call-out hours with monthly totals"),
]


def read(path):
    return (ROOT / path).read_text()


def script(path):
    source = read(path)
    assert "</script" not in source.lower(), path
    return f"\n{source}\n"


def policy(scripts):
    """Only these exact scripts run, and they cannot make requests. Theme styles come from the app.
    This limits mistakes. It does not protect against a changed repository."""
    hashes = " ".join(f"'sha256-{base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()}'" for body in scripts)
    return (
        f"default-src 'none'; script-src {hashes}; style-src 'unsafe-inline' https: http://127.0.0.1:* http://localhost:*; "
        "img-src data:; font-src data:; base-uri 'none'; form-action 'none'"
    )


def archive(folder, identifier, name, content_type, area, main, description, version, extra=()):
    package = {"name": identifier, "version": version, "description": description, "main": main,
               "sn": {"name": name, "content_type": content_type, "area": area, "main": main}}
    members = [("package.json", json.dumps(package, indent=2)), (main, (folder / main).read_text()), *extra]
    with zipfile.ZipFile(folder / "theme.zip" if content_type == "SN|Theme" else folder / "plugin.zip", "w") as zipped:
        for member, data in members:
            info = zipfile.ZipInfo(member, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            zipped.writestr(info, data)


def build_editors():
    for slug, name, description in EDITORS:
        identifier = f"at.oncloud.editor.{slug}"
        folder = ROOT / "packages" / identifier
        folder.mkdir(parents=True, exist_ok=True)
        scripts = [script(path) for path in ("src/shared/component-relay.js", "src/shared/bridge.js",
                                             f"src/{slug}/core.js", f"src/{slug}/app.js")]
        page = (
            '<!doctype html>\n<meta charset="utf-8">\n'
            f'<meta http-equiv="Content-Security-Policy" content="{policy(scripts)}">\n'
            '<meta name="referrer" content="strict-origin-when-cross-origin">\n'
            '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
            + NOTICE
            + f"<title>{name}</title>\n<style>\n{read('src/shared/style.css')}</style>\n{read(f'src/{slug}/body.html')}"
            + "".join(f"<script>{body}</script>\n" for body in scripts)
        )
        (folder / "index.html").write_text(page)
        descriptor = {
            "identifier": identifier, "name": name, "content_type": "SN|Component", "area": "editor-editor",
            "version": EDITOR_VERSION, "description": description, "file_type": "txt", "interchangeable": True,
            "url": f"{PAGES}/packages/{identifier}/index.html",
            "download_url": f"{PAGES}/packages/{identifier}/plugin.zip",
            "latest_url": f"{PAGES}/packages/{identifier}/ext.json",
        }
        (folder / "ext.json").write_text(json.dumps(descriptor, indent=2))
        archive(folder, identifier, name, "SN|Component", "editor-editor", "index.html", description, EDITOR_VERSION,
                extra=[("LICENSE", read("LICENSE"))])


def install_link(descriptor):
    raw = json.dumps(descriptor, separators=(",", ":")).encode()
    return "data:application/json;base64," + base64.b64encode(raw).decode()


def build_page():
    editors, themes = "", {}
    for path in sorted((ROOT / "packages").glob("*/ext.json")):
        descriptor = json.loads(path.read_text())
        button = f'<button data-link="{install_link(descriptor)}">Copy install link</button>'
        if descriptor["content_type"] == "SN|Component":
            editors += f'<p><span class="n"><b>{descriptor["name"]}</b><br>{descriptor["description"]}</span>{button}</p>'
            continue
        css = (path.parent / "theme.css").read_text()
        colour = lambda key: css.split(f"--sn-stylekit-{key}: ")[1].split(";")[0]
        swatch = "".join(f'<i style="background:{colour(k)}"></i>' for k in (
            "background-color", "secondary-background-color", "contrast-background-color",
            "foreground-color", "info-color"))
        family, mode = descriptor["name"].rsplit(" ", 1)
        themes.setdefault(family, {})[mode] = f'<p><span class="s">{swatch}</span><span class="n">{mode}</span>{button}</p>'
    cards = "".join(f"<h3>{family}</h3>{modes['Light']}{modes['Dark']}" for family, modes in sorted(themes.items(), key=lambda t: (not t[0].startswith("oncloud"), t[0])))
    (ROOT / "index.html").write_text(
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
        "<title>oncloud plugins for Standard Notes</title>\n"
        "<style>body{font:15px system-ui;max-width:520px;margin:0 auto;padding:16px;background:#17191D;color:#D6D8DE}\n"
        "h1{font-size:20px}h2{font-size:17px;margin:24px 0 6px}h3{font-size:15px;margin:16px 0 4px}"
        "p{display:flex;gap:10px;align-items:center;margin:8px 0}\n"
        ".s i{display:inline-block;width:20px;height:20px;border:1px solid #42454F}.n{flex:1}\n"
        "button{font:inherit;background:#ADA7CF;color:#17191D;border:0;border-radius:6px;padding:8px 12px;cursor:pointer}</style>\n"
        "<h1>oncloud plugins for Standard Notes</h1>\n"
        "<div>Copy a link. In Standard Notes: Preferences, Plugins, Install Custom Plugin.</div>\n"
        f"<h2>Editors</h2>{editors}<h2>Themes</h2>{cards}\n"
        "<script>document.addEventListener('click',async e=>{const b=e.target.closest('button[data-link]');if(!b)return;\n"
        "try{await navigator.clipboard.writeText(b.dataset.link);b.textContent='Copied'}catch{prompt('Copy this link',b.dataset.link)}\n"
        "setTimeout(()=>b.textContent='Copy install link',2000)})</script>\n"
    )


build_editors()
build_page()

"""Generate css/theme-dark.css from css/styles.css.

Every rule in styles.css that sets a colour is repeated under html[data-theme="dark"]
with its colours remapped to a Material Design 3 style dark palette: light surfaces
become dark tonal surfaces, dark text becomes light text, and mid-tone accents
(primary blue, success green, error red) become their light "80" tones so that text
placed on them can switch to a dark "on" colour. Hue is preserved.

Run after editing styles.css:  python tools/generate-dark-theme.py
"""
import colorsys
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'css' / 'styles.css'
TARGET = ROOT / 'css' / 'theme-dark.css'
PREFIX = 'html[data-theme="dark"]'

COLOR_PROPS = re.compile(
    r'^(color|background|background-color|background-image|border(-[a-z-]+)?|outline(-color)?|'
    r'box-shadow|text-decoration-color|caret-color|accent-color|fill|stroke|--[a-z0-9-]+)$')
NAMED = {'white': (255, 255, 255), 'black': (0, 0, 0)}
COLOR_TOKEN = re.compile(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b')


def parse_color(token):
    token = token.strip()
    if token.lower() in NAMED:
        return (*NAMED[token.lower()], None)
    if token.startswith('#'):
        h = token[1:]
        if len(h) in (3, 4):
            h = ''.join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else None
        return r, g, b, a
    parts = [p.strip() for p in token[token.index('(') + 1:-1].replace('/', ',').split(',')]
    r, g, b = (float(p) for p in parts[:3])
    a = float(parts[3]) if len(parts) > 3 else None
    return r, g, b, a


def map_color(token, is_shadow=False):
    r, g, b, a = parse_color(token)
    if is_shadow:
        # Shadows stay dark; deepen them slightly so elevation still reads on dark surfaces.
        return f'rgba(0,0,0,{min(1, (a if a is not None else 1) * 2.2):.2f})'
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if s < 0.05:
        # Give greys the faint blue tint of the DFA navy, as M3 tonal surfaces do.
        h, s = 0.58, 0.12
    if l >= 0.995:
        # Pure white cards sit above the off-white page canvas, so they map to a raised
        # (lighter) surface container rather than the darkest background tone.
        new_l, new_s = 0.15, s * 0.45
    elif l >= 0.5:
        # Light surfaces, tints and borders become dark tonal surfaces (M3 surface 6–45).
        new_l = 0.11 + (1 - l) * 0.85
        new_s = s * 0.45
    else:
        # Dark text and mid-tone accents become light tones (M3 tone 75–95).
        new_l = 0.95 - l * 0.4
        new_s = min(s, 0.65)
    nr, ng, nb = (round(v * 255) for v in colorsys.hls_to_rgb(h, new_l, new_s))
    if a is None:
        return f'#{nr:02x}{ng:02x}{nb:02x}'
    return f'rgba({nr},{ng},{nb},{a:g})'


def strip_comments(css):
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)


def parse_blocks(css):
    """Yield (prelude, body) pairs at the current nesting level."""
    i, n = 0, len(css)
    while i < n:
        start = css.find('{', i)
        if start == -1:
            break
        prelude = css[i:start].strip()
        depth, j = 1, start + 1
        while j < n and depth:
            if css[j] == '{':
                depth += 1
            elif css[j] == '}':
                depth -= 1
            j += 1
        yield prelude, css[start + 1:j - 1]
        i = j


def split_top(text, sep):
    out, depth, cur = [], 0, ''
    for ch in text:
        if ch in '([':
            depth += 1
        elif ch in ')]':
            depth -= 1
        if ch == sep and depth == 0:
            out.append(cur)
            cur = ''
        else:
            cur += ch
    if cur.strip():
        out.append(cur)
    return out


def prefix_selector(selector):
    selector = selector.strip()
    if selector.startswith(':root'):
        return PREFIX + selector[len(':root'):]
    if re.match(r'^html\b', selector):
        return PREFIX + selector[4:]
    return f'{PREFIX} {selector}'


def convert_rule(prelude, body):
    # QR codes must stay dark-on-light to remain scannable, so their rules are not remapped.
    if re.search(r'qr', prelude, re.I):
        return ''
    decls = []
    for decl in split_top(body, ';'):
        if ':' not in decl:
            continue
        prop, value = decl.split(':', 1)
        prop, value = prop.strip(), value.strip()
        if not COLOR_PROPS.match(prop):
            continue
        if prop.startswith('--'):
            # Custom properties are remapped only when they hold a plain colour.
            if not re.fullmatch(r'\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|white|black)\s*(!important)?', value):
                continue
        # Every colour declaration is repeated, even var(--x) or "border:0", because the prefix raises
        # specificity: skipping one would let a remapped, less specific rule override it in dark mode.
        if prop == 'background':
            plain = re.fullmatch(r'\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|white|black|transparent|none|var\([^)]*\))\s*(!important)?\s*', value)
            if plain:
                # A colour-only shorthand becomes background-color, so it cannot reset the image,
                # size or position that other (unprefixed) rules give the same element.
                prop = 'background-color'
                if plain.group(1) == 'none':
                    value = 'transparent' + (' !important' if plain.group(2) else '')
            elif not re.search(r'gradient|url\(', value):
                continue
        shadow = prop == 'box-shadow'
        decls.append(f'{prop}:{COLOR_TOKEN.sub(lambda m: map_color(m.group(0), shadow), value)}')
    if not decls:
        return ''
    selectors = ','.join(prefix_selector(s) for s in split_top(prelude, ','))
    return f'{selectors}{{{";".join(decls)}}}'


def convert(css):
    out = []
    for prelude, body in parse_blocks(css):
        if prelude.startswith('@media') or prelude.startswith('@supports'):
            inner = convert(body)
            if inner:
                out.append(f'{prelude}{{{inner}}}')
        elif prelude.startswith('@'):
            continue  # @font-face, @keyframes and similar carry no themeable colours.
        else:
            rule = convert_rule(prelude, body)
            if rule:
                out.append(rule)
    return '\n'.join(out)


def main():
    css = strip_comments(SOURCE.read_text(encoding='utf-8-sig'))
    header = ('/* Dark theme generated from styles.css by tools/generate-dark-theme.py. Do not edit by hand:\n'
              '   change styles.css or the generator, then run it again. Hand-tuned dark styles live in mobile.css. */\n')
    TARGET.write_text(header + convert(css) + '\n', encoding='utf-8')
    print(f'Wrote {TARGET.relative_to(ROOT)}')


if __name__ == '__main__':
    main()

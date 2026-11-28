"""Verify the pinned private handoff and emit public runtime derivatives only."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
import stat

from PIL import Image

COMMIT = 'c11edc448fc303398c01f16da457660e270aba86'
ZIP_BYTES = 9923699
ZIP_SHA = '7eefdc15e108b585c9b7b21dca96063daba25951afae770daf3f2159998b3296'
DIRECTIONS = ('east', 'north', 'south', 'west')
TYPES = ('bamboo-sprout', 'mosswood-guardian', 'wind-seed')
REJECTED = {('wind-seed', 'east'), ('wind-seed', 'south')}
# Source pixels. Seed measures the leaf/body silhouette, excluding the detached lateral ribbons.
SEED_GEOMETRY = {'north': (512, 800, 553), 'west': (486, 800, 542)}


def digest(data):
    return sha256(data).hexdigest()


def read_verified(path):
    data = path.read_bytes()
    if len(data) != ZIP_BYTES or digest(data) != ZIP_SHA:
        raise ValueError('archive size or SHA-256 mismatch')
    with ZipFile(BytesIO(data)) as z:
        names = z.namelist()
        if len(names) != 19 or len(set(names)) != 19 or z.testzip():
            raise ValueError('archive member count, uniqueness or CRC failed')
        for member in z.infolist():
            name = PurePosixPath(member.filename)
            if name.is_absolute() or '..' in name.parts or '\\' in member.filename or stat.S_ISLNK(member.external_attr >> 16):
                raise ValueError('unsafe member')
        hashes = {name: hash_ for hash_, name in (line.split() for line in z.read('SHA256SUMS').decode().splitlines())}
        if set(hashes) != set(names) - {'SHA256SUMS'} or any(digest(z.read(n)) != h for n, h in hashes.items()):
            raise ValueError('internal hashes failed')
        source = json.loads(z.read('manifest.json'))
        assets = {}
        sources = source['sources']
        if {row['path'] for row in sources} != {f'originals/{kind}-sheet.png' for kind in TYPES} or len(sources) != 3:
            raise ValueError('original-sheet inventory mismatch')
        for row in sources:
            image = Image.open(BytesIO(z.read(row['path'])))
            image.load()
            if list(image.size) != row['size'] or hashes[row['path']] != row['sha256']:
                raise ValueError(f"original-sheet metadata mismatch: {row['path']}")
        for row in source['assets']:
            key = (row['character'], row['direction'])
            name = f'sprites/{key[0]}/{key[1]}.png'
            anchor_type = 'hover visual bottom; not ground' if key[0] == 'wind-seed' else 'estimated foot baseline'
            image = Image.open(BytesIO(z.read(name)))
            image.load()
            if (key in assets or row['path'] != name or row['sha256'] != hashes[name]
                    or row['dimensions'] != [1024, 1024] or image.size != (1024, 1024)
                    or row['anchor_estimate'] != [512, 800] or row['anchor_type'] != anchor_type or image.mode != 'RGBA'
                    or image.getchannel('A').getextrema() != (0, 255)):
                raise ValueError(f'asset metadata mismatch: {name}')
            assets[key] = (row, image)
        if set(assets) != {(kind, direction) for kind in TYPES for direction in DIRECTIONS}:
            raise ValueError('direction inventory mismatch')
    return assets, sources


def extract_frame(kind, direction, image, cell):
    alpha = image.getchannel('A')
    image = image.copy()
    alpha = alpha.point(lambda value: value if value > 2 else 0)
    image.putalpha(alpha)
    left, top, right, bottom = alpha.getbbox()
    if kind == 'wind-seed':
        x, y, body_height = SEED_GEOMETRY[direction]
    else:
        solid = alpha.point(lambda a: 255 if a >= 100 else 0)
        _, body_top, _, foot_y = solid.getbbox()
        contact = solid.crop((0, foot_y - 20, 1024, foot_y)).getbbox()
        x, y, body_height = (contact[0] + contact[2]) / 2, foot_y, foot_y - body_top
    crop = image.crop((left, top, right, bottom))
    ratio = min((cell[0] - 8) / crop.width, (cell[1] - 8) / crop.height)
    size = tuple(round(length * ratio) for length in crop.size)
    resized = crop.resize(size, Image.Resampling.LANCZOS)
    # Use one isotropic source-to-runtime scale, with only rounding at final pixel boundaries.
    anchor = [round(4 + (x - left) * size[0] / crop.width, 3),
              round(4 + (y - top) * size[1] / crop.height, 3)]
    tile = Image.new('RGBA', cell)
    tile.paste(resized, (4, 4))
    return tile, anchor, round(body_height * size[1] / crop.height, 3), [x, y]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    assets, sources = read_verified(args.archive)
    atlas = Image.new('RGBA', (512, 320))
    frames, rejected = {}, {}
    row = 0
    source_hashes = {}
    for (kind, direction), (source, image) in sorted(assets.items()):
        name = f'{kind}-{direction}'
        source_hashes[name] = source['sha256']
        if (kind, direction) in REJECTED:
            rejected[name] = {'reason': 'wind ribbon clipped at source quadrant boundary',
                              'runtimeFrame': 'wind-seed-west', 'flipX': direction == 'east'}
            continue
        if kind == 'mosswood-guardian':
            cell = (128, 128)
            at = (DIRECTIONS.index(direction) * cell[0], 0)
        else:
            cell = (96, 96)
            at = (row % 5 * cell[0], 128 + row // 5 * cell[1])
            row += 1
        tile, anchor, body, source_anchor = extract_frame(kind, direction, image, cell)
        atlas.paste(tile, at)
        encoded = BytesIO()
        tile.save(encoded, 'WEBP', lossless=True, method=6)
        frames[name] = {'rect': [*at, *cell], 'anchor': anchor, 'bodyPixels': body,
                        'sourceDimensions': [1024, 1024], 'sourceAnchorEstimate': source['anchor_estimate'],
                        'sourceContact': source_anchor, 'sourceSha256': source['sha256'],
                        'derivativeTileSha256': digest(encoded.getvalue())}
    output = BytesIO()
    atlas.save(output, 'WEBP', lossless=True, method=6)
    data = output.getvalue()
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'enemy-v001.webp').write_bytes(data)
    manifest = {
        'source': {'commit': COMMIT, 'bytes': ZIP_BYTES, 'sha256': ZIP_SHA, 'files': 19,
                   'originalSha256': {Path(row['path']).stem: row['sha256'] for row in sources},
                   'directionalSha256': source_hashes},
        'atlas': {'file': 'enemy-v001.webp', 'width': 512, 'height': 320, 'rgbaBytes': 512 * 320 * 4,
                  'bytes': len(data), 'sha256': digest(data), 'padding': 4},
        'frames': frames, 'rejected': rejected,
    }
    (args.output / 'enemy-v001.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()

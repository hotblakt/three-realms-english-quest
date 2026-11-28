import json
from pathlib import Path
import unittest

from PIL import Image


class ForestEnemyAtlasTest(unittest.TestCase):
    def test_transparent_padding_and_frames(self):
        assets = Path(__file__).resolve().parents[1] / 'forest-v3-preview' / 'assets'
        manifest = json.loads((assets / 'enemy-v001.json').read_text())
        with Image.open(assets / 'enemy-v001.webp') as image:
            self.assertEqual(image.format, 'WEBP')
            self.assertEqual(image.mode, 'RGBA')
            self.assertEqual(image.size, (512, 320))
            alpha = image.getchannel('A')
            rectangles = []
            for frame in manifest['frames'].values():
                x, y, width, height = frame['rect']
                rect = (x, y, x + width, y + height)
                for old in rectangles:
                    self.assertFalse(rect[0]<old[2] and rect[2]>old[0] and rect[1]<old[3] and rect[3]>old[1])
                rectangles.append(rect)
                left, top, right, bottom = alpha.crop(rect).getbbox()
                self.assertGreaterEqual(min(left, top, width - right, height - bottom), 4)

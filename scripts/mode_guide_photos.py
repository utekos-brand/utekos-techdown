"""Embed the original Liten study photographs in the local model review."""
import base64
import io
import json
from pathlib import Path

from PIL import Image, ImageOps


def photo_script(root: Path) -> str:
    reviews = root / 'docs/reviews'
    groups = {
        '2026-11-27-liten-parkas': '25795 26363 27052 27165 27494 27787 27861 28393 29335 29486 29536',
        '2026-11-26-maalereferanse': '66480 67618 67251 67697',
    }
    images = {}
    for folder, numbers in groups.items():
        for number in numbers.split():
            path, = (reviews / folder).glob(f'*-{number}.jpg')
            with Image.open(path) as source:
                image = ImageOps.exif_transpose(source).convert('RGB')
                image.thumbnail((850, 960))
                encoded = io.BytesIO()
                image.save(encoded, format='JPEG', quality=83, optimize=True)
            images[number] = 'data:image/jpeg;base64,' + base64.b64encode(encoded.getvalue()).decode()
    return '<script>window.MODE_GUIDE_PHOTOS=' + json.dumps(images) + '</script>'
